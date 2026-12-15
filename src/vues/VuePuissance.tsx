/**
 * PUISSANCE — la puissance des membres de l'alliance, lue dans la collection `puissance`.
 *
 * Contrat : `lwscout-api/firebase/SCHEMA.md` §4 quinquies. Un document par alliance
 * (docId = slug, le même que `vs` et `dons`), publié par l'APK depuis la réponse
 * `dragon.assign.player.info` que le jeu envoie seul à la reconnexion — aucune requête forgée.
 *
 * ── CE QUE L'ÉCRAN MONTRE ───────────────────────────────────────────────────────────
 *
 * Puissance héros, armée, totale, niveau, et l'évolution de la puissance héros sur 7 jours.
 * L'évolution compare au relevé ANTÉRIEUR le plus proche d'il y a 7 jours, et l'écran
 * écrit lequel : « +3,1 M » sans sa date de référence ne se vérifie pas. Pas d'historique ⇒
 * « — », jamais un zéro qui se lirait « n'a pas progressé ».
 *
 * ⚠️ `power` est SUPPOSÉ être la puissance totale (il ne vaut pas héros + armée) : la
 * colonne s'appelle « Totale » comme le demande le cahier, et l'infobulle le rappelle.
 */

import { useMemo } from 'react'
import { duree, nombre, puissance } from '../data/format'
import { useHorloge, usePuissances } from '../data/hooks'
import type { PuissanceAlliance } from '../data'
import {
  PUISSANCE_DESC,
  alliancesDesDocs,
  allianceSuivieRetenue,
  cleAllianceDoc,
  cleTriPuissance,
  dateDuReleve,
  dateReference,
  ecartJours,
  lignesPuissance,
  type ColPuissance,
} from '../data/membres'
import { useAllianceVs } from '../reglages/allianceVs'
import { BoutonCopier, TeteTableau } from '../ui/BoutonCopier'
import { EnteteVue, Flux, Vide } from '../ui/Briques'
import { SelecteurAllianceSuivie } from '../ui/SelecteurAllianceSuivie'
import { trie, useTri } from '../ui/tableau'

const DATE_HEURE = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

/** `'2026-12-08'` → « 08/12 ». */
const jourCourt = (iso: string): string => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

/** Une évolution signée, en court : « +3,1 M », « −850,0 k », « 0 ». */
function evolutionDit(e: number | null): string {
  if (e === null) return '—'
  if (e === 0) return '0'
  return (e > 0 ? '+' : '−') + puissance(Math.abs(e))
}

export function VuePuissance() {
  const maintenant = useHorloge(30_000)
  const flux = usePuissances()
  const { choisie: memorisee, memorise } = useAllianceVs()

  const alliances = useMemo(() => alliancesDesDocs(flux.donnees), [flux.donnees])
  const alliance = allianceSuivieRetenue(alliances, memorisee)
  const doc = alliance ? flux.donnees.find((d) => cleAllianceDoc(d) === alliance.cle) : undefined

  return (
    <>
      <EnteteVue
        titre="Puissance"
        quoi="La puissance des membres : héros, armée, totale, niveau, et la progression de la puissance héros sur 7 jours. Lecture seule — le site n’écrit rien."
      />
      <Flux
        etat={flux}
        quoi="Chargement de la puissance des membres..."
        titreVide="Pas encore de données publiées"
        quoiVide={
          'La collection `puissance` répond, et elle est vide : aucune alliance n’y a encore ' +
          'été publiée.\nL’APK la publie après une reconnexion du jeu (synchro « Puissance » ' +
          'cochée). Rien n’est cassé côté site.'
        }
        titreRefus="Pas encore de données publiées"
        quoiRefus={
          'La lecture de `puissance` est refusée par les règles Firestore (permission-denied) : ' +
          'les règles de cette collection ne sont pas encore déployées, donc rien n’a pu y ' +
          'être publié.\nRien n’est cassé côté site — repasse en Démo dans les Réglages ' +
          'pour voir l’écran rempli.'
        }
      >
        {() => (
          <>
            <SelecteurAllianceSuivie
              alliances={alliances}
              retenue={alliance}
              surChoix={memorise}
              collection="puissance"
            />
            {doc ? (
              <Releve key={doc.id} doc={doc} maintenant={maintenant} />
            ) : (
              <Vide titre="Pas encore de données publiées" quoi="Aucun relevé de puissance disponible." />
            )}
          </>
        )}
      </Flux>
    </>
  )
}

function Releve({ doc, maintenant }: { doc: PuissanceAlliance; maintenant: number }) {
  const tri = useTri<ColPuissance>('heroPower', PUISSANCE_DESC)
  const ref = dateReference(doc, maintenant)
  const courant = dateDuReleve(doc, maintenant)

  const lignes = useMemo(
    () => trie(lignesPuissance(doc, maintenant), (l) => cleTriPuissance(l, tri.colonne), tri.sens),
    [doc, maintenant, tri.colonne, tri.sens],
  )

  const Th = ({
    c,
    children,
    num,
    titre,
  }: {
    c: ColPuissance
    children: string
    num?: boolean
    titre?: string
  }) => (
    <th
      className={`triable${num ? ' num' : ''}`}
      onClick={() => tri.bascule(c)}
      title={titre}
      aria-sort={tri.colonne === c ? (tri.sens === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      {children}
      <span className="fleche">{tri.fleche(c)}</span>
    </th>
  )

  const totalHeros = lignes.reduce((t, l) => t + (l.heroPower ?? 0), 0)
  const totalEvolution = lignes.reduce((t, l) => t + (l.evolution ?? 0), 0)
  const avecEvolution = lignes.filter((l) => l.evolution !== null).length

  return (
    <>
      <div className="rangee" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <span style={{ fontWeight: 600 }}>
          Relevé du{' '}
          {doc.releveAt ? DATE_HEURE.format(new Date(doc.releveAt * 1000)) : jourCourt(courant)}
        </span>
        <span className="tertiaire" style={{ fontSize: 11.5 }}>
          {doc.releveAt
            ? `il y a ${duree(maintenant - doc.releveAt * 1000)}`
            : 'heure du relevé absente'}
          {doc.source && ` · ${doc.source}`}
        </span>
      </div>

      <p className="tertiaire" style={{ fontSize: 12, margin: '0 0 12px' }}>
        {ref
          ? `Évolution 7 j : puissance héros comparée au relevé du ${jourCourt(ref)} ` +
            `(${ecartJours(ref, courant)} jour(s) avant ce relevé — le plus proche d’il y a 7 jours).`
          : 'Évolution 7 j : aucun relevé antérieur dans l’historique, la colonne reste vide.'}
      </p>

      <div className="carte" style={{ marginBottom: 12 }}>
        <div className="entete-releve">
          <h2>Héros</h2>
          <span className="somme-jour">{nombre(totalHeros)}</span>
        </div>
        <div className="secondaire" style={{ fontSize: 11.5 }}>
          Puissance héros cumulée de l’alliance · {nombre(lignes.length)} membre(s)
          {ref &&
            ` · évolution cumulée ${evolutionDit(totalEvolution)} sur ${nombre(avecEvolution)} membre(s) suivis`}
        </div>
      </div>

      {lignes.length === 0 ? (
        <Vide ton="ambre" titre="Aucun membre dans ce document" quoi="Le document existe mais ne porte aucun membre." />
      ) : (
        <>
          <TeteTableau compte={`${nombre(lignes.length)} membre(s)`}>
            <BoutonCopier
              quoi="membre"
              entetes={['uid', 'nom', 'hero_power', 'army_power', 'power', 'niveau', 'evolution_7j']}
              lignes={lignes.map((l) => [l.uid, l.nom, l.heroPower, l.armyPower, l.power, l.lv, l.evolution])}
            />
          </TeteTableau>
          <div className="cadre-tableau">
            <table className="donnees">
              <thead>
                <tr>
                  <Th c="nom">Nom</Th>
                  <Th c="heroPower" num>
                    Puissance héros
                  </Th>
                  <Th c="armyPower" num>
                    Armée
                  </Th>
                  <Th c="power" num titre="Champ `power` — SUPPOSÉ puissance totale (≠ héros + armée)">
                    Totale
                  </Th>
                  <Th c="lv" num>
                    Niveau
                  </Th>
                  <Th c="evolution" num>
                    Évolution 7 j
                  </Th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((l) => (
                  <tr key={l.uid}>
                    <td>
                      <span className="nom">{l.nom}</span>
                    </td>
                    <td className="num" title={l.heroPower === null ? '' : nombre(l.heroPower)}>
                      {puissance(l.heroPower)}
                    </td>
                    <td className="num" title={l.armyPower === null ? '' : nombre(l.armyPower)}>
                      {puissance(l.armyPower)}
                    </td>
                    <td className="num" title={l.power === null ? '' : nombre(l.power)}>
                      {puissance(l.power)}
                    </td>
                    <td className="num">{l.lv ?? '—'}</td>
                    <td
                      className="num"
                      style={{
                        color:
                          l.evolution === null
                            ? 'var(--dim)'
                            : l.evolution > 0
                              ? 'var(--acc)'
                              : l.evolution < 0
                                ? 'var(--err)'
                                : undefined,
                      }}
                      title={l.evolution === null ? 'pas d’historique' : nombre(l.evolution)}
                    >
                      {evolutionDit(l.evolution)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="journal">
        {`puissance/${doc.id}`} · {Object.keys(doc.jours).length} jour(s) d’historique
        {doc.publiePar && ` · publié par ${doc.publiePar}`}
        {doc.publieAt && ` · le ${DATE_HEURE.format(new Date(doc.publieAt))}`}
        {'\n'}
        {'· lecture seule : le site ne publie rien ici — le relevé est écrit par l’APK, sans ' +
          'aucune requête forgée vers le jeu'}
      </div>
    </>
  )
}
