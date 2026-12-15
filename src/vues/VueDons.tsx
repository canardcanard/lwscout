/**
 * DONS — la semaine de dons de l'alliance, lue dans la collection `dons`.
 *
 * Contrat : `lwscout-api/firebase/SCHEMA.md` §4 quinquies. Un document par alliance et par
 * semaine, publié par l'APK qui capte au passage la liste des membres (`al.rank`) quand le
 * joueur ouvre Alliance > Strength Ranking — aucune requête forgée.
 *
 * ── CE QUE L'ÉCRAN MONTRE ───────────────────────────────────────────────────────────
 *
 * Un tableau des membres : Daily, Weekly, dernier don, rang. Les calculs vivent dans
 * `data/membres.ts` ; ici on peint. Deux choses se DISENT au lieu de se deviner :
 *
 *   • **de quel jour est le Daily.** Sur la semaine courante, c'est le jour de jeu en cours ;
 *     sur une semaine passée (ou si le jour courant n'est pas encore relevé), c'est le
 *     dernier jour présent dans le document — et l'en-tête de colonne le nomme ;
 *   • **les règles pas encore déployées.** Un `permission-denied` n'est pas une panne : il se
 *     lit « pas encore de données publiées ».
 *
 * Lecture seule : le site n'écrit jamais dans `dons`.
 */

import { useEffect, useMemo, useState } from 'react'
import { duree, nombre } from '../data/format'
import { useHorloge, useSemainesDons } from '../data/hooks'
import type { SemaineDons } from '../data'
import {
  CLES_JOURS_DONS,
  DONS_DESC,
  JOURS_DONS_COURTS,
  alliancesDesDocs,
  allianceSuivieRetenue,
  cleTriDons,
  jourDaily,
  libelleRang,
  lignesDons,
  nomJourDons,
  semainesDonsDe,
  sommeDe,
  type ColDons,
} from '../data/membres'
import { libelleSemaine } from '../data/vs'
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

/** Un horodatage de relevé (secondes) en clair, avec son âge. */
function releveDit(releveAtS: number | null, maintenant: number): string {
  if (!releveAtS) return 'heure du relevé absente'
  const ms = releveAtS * 1000
  return `relevé ${DATE_HEURE.format(new Date(ms))}, il y a ${duree(maintenant - ms)}`
}

export function VueDons() {
  const maintenant = useHorloge(30_000)
  const flux = useSemainesDons()
  const { choisie: memorisee, memorise } = useAllianceVs()

  const alliances = useMemo(() => alliancesDesDocs(flux.donnees), [flux.donnees])
  const alliance = allianceSuivieRetenue(alliances, memorisee)
  const semaines = useMemo(
    () => (alliance ? semainesDonsDe(flux.donnees, alliance.cle) : []),
    [flux.donnees, alliance],
  )

  // La semaine choisie est un docId, pas un rang (même raison que le Suivi VS).
  const [choisie, setChoisie] = useState<string | null>(null)
  const semaine = semaines.find((s) => s.id === choisie) ?? semaines[0]
  useEffect(() => {
    if (choisie && !semaines.some((s) => s.id === choisie)) setChoisie(null)
  }, [choisie, semaines])

  return (
    <>
      <EnteteVue
        titre="Dons"
        quoi="Les dons de la semaine, membre par membre : le Daily du jour, le Weekly, le dernier don et le rang. Lecture seule — le site n’écrit rien."
      />
      <Flux
        etat={flux}
        quoi="Chargement des semaines de dons..."
        titreVide="Pas encore de données publiées"
        quoiVide={
          'La collection `dons` répond, et elle est vide : aucune semaine n’y a encore été ' +
          'publiée.\nL’APK publie la semaine quand le joueur ouvre Alliance > Strength ' +
          'Ranking (synchro « Dons » cochée). Rien n’est cassé côté site.'
        }
        titreRefus="Pas encore de données publiées"
        quoiRefus={
          'La lecture de `dons` est refusée par les règles Firestore (permission-denied) : ' +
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
              collection="dons"
            />
            {semaine ? (
              <Semaine
                key={semaine.id}
                semaine={semaine}
                semaines={semaines}
                surChoix={setChoisie}
                maintenant={maintenant}
              />
            ) : (
              <Vide titre="Pas encore de données publiées" quoi="Aucune semaine de dons disponible." />
            )}
          </>
        )}
      </Flux>
    </>
  )
}

function Semaine({
  semaine,
  semaines,
  surChoix,
  maintenant,
}: {
  semaine: SemaineDons
  semaines: SemaineDons[]
  surChoix: (id: string) => void
  maintenant: number
}) {
  const tri = useTri<ColDons>('weekly', DONS_DESC)
  const [detail, setDetail] = useState(false)
  const { cle: cleDaily, aujourdhui } = jourDaily(semaine, maintenant)

  const lignes = useMemo(
    () => trie(lignesDons(semaine, maintenant), (l) => cleTriDons(l, tri.colonne), tri.sens),
    [semaine, maintenant, tri.colonne, tri.sens],
  )

  const libelleDaily = cleDaily
    ? aujourdhui
      ? 'Daily du jour'
      : `Daily (${JOURS_DONS_COURTS[Number(cleDaily) - 1]})`
    : 'Daily'

  const Th = ({ c, children, num }: { c: ColDons; children: string; num?: boolean }) => (
    <th
      className={`triable${num ? ' num' : ''}`}
      onClick={() => tri.bascule(c)}
      aria-sort={tri.colonne === c ? (tri.sens === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      {children}
      <span className="fleche">{tri.fleche(c)}</span>
    </th>
  )

  const donateurs = lignes.filter((l) => l.weekly > 0).length

  return (
    <>
      <div className="rangee" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        {semaines.length <= 1 ? (
          <span style={{ fontWeight: 600 }}>{libelleSemaine(semaine.semaineIso)}</span>
        ) : (
          <label className="champ" style={{ margin: 0 }}>
            <span className="tertiaire" style={{ fontSize: 11.5, marginRight: 8 }}>
              Semaine
            </span>
            <select value={semaine.id} onChange={(e) => surChoix(e.target.value)} aria-label="Semaine de dons">
              {semaines.map((s) => (
                <option key={s.id} value={s.id}>
                  {libelleSemaine(s.semaineIso)}
                </option>
              ))}
            </select>
          </label>
        )}
        <span className="tertiaire" style={{ fontSize: 11.5 }}>
          {releveDit(semaine.releveAt, maintenant)}
          {semaine.source && ` · ${semaine.source}`}
        </span>
      </div>

      {/* LE JOUR DU DAILY SE DIT : une colonne « Daily » sans jour se lirait « aujourd'hui ». */}
      <p className="tertiaire" style={{ fontSize: 12, margin: '0 0 12px' }}>
        {cleDaily === null
          ? 'Aucun jour relevé dans ce document : la colonne Daily est vide.'
          : aujourdhui
            ? `Daily : points de ${nomJourDons(cleDaily)}, le jour de jeu en cours (bascule supposée à 03:00).`
            : `Daily : points de ${nomJourDons(cleDaily)}, dernier jour présent dans ce document — ` +
              'ce n’est pas le jour de jeu en cours.'}
      </p>

      <div className="carte" style={{ marginBottom: 12 }}>
        <div className="entete-releve">
          <h2>Weekly</h2>
          <span className="somme-jour">{nombre(sommeDe(lignes.map((l) => l.weekly)))}</span>
        </div>
        <div className="secondaire" style={{ fontSize: 11.5 }}>
          Weekly cumulé de l’alliance · {nombre(donateurs)} membre(s) sur {nombre(lignes.length)} ont donné cette semaine
          {cleDaily && ` · ${libelleDaily} : ${nombre(sommeDe(lignes.map((l) => l.daily)))}`}
        </div>
      </div>

      {lignes.length === 0 ? (
        <Vide ton="ambre" titre="Aucun membre dans ce document" quoi="Le document existe mais ne porte aucun membre." />
      ) : (
        <>
          <TeteTableau compte={`${nombre(lignes.length)} membre(s)`}>
            <label className="case-forcer">
              <input type="checkbox" checked={detail} onChange={(e) => setDetail(e.target.checked)} />
              détail des 7 jours
            </label>
            <BoutonCopier
              quoi="membre"
              entetes={['uid', 'nom', 'daily', 'weekly', 'dernier_don_iso', 'rang', ...JOURS_DONS_COURTS]}
              lignes={lignes.map((l) => [
                l.uid,
                l.nom,
                l.daily,
                l.weekly,
                l.dernierDon ? new Date(l.dernierDon).toISOString() : null,
                l.rang || null,
                ...l.jours,
              ])}
            />
          </TeteTableau>
          <div className="cadre-tableau">
            <table className="donnees">
              <thead>
                <tr>
                  <Th c="nom">Nom</Th>
                  <Th c="daily" num>
                    {libelleDaily}
                  </Th>
                  <Th c="weekly" num>
                    Weekly
                  </Th>
                  <Th c="dernierDon">Dernier don</Th>
                  <Th c="rang">Rang</Th>
                  {detail &&
                    CLES_JOURS_DONS.map((c, i) => (
                      <th key={c} className="num">
                        {JOURS_DONS_COURTS[i]}
                      </th>
                    ))}
                </tr>
              </thead>
              <tbody>
                {lignes.map((l) => (
                  <tr key={l.uid}>
                    <td>
                      <span className="nom">{l.nom}</span>
                    </td>
                    <td className="num">{l.daily === null ? '—' : nombre(l.daily)}</td>
                    <td className="num">{nombre(l.weekly)}</td>
                    <td className="secondaire">
                      {l.dernierDon ? DATE_HEURE.format(new Date(l.dernierDon)) : '—'}
                    </td>
                    <td className="secondaire">{libelleRang(l.rang)}</td>
                    {detail &&
                      l.jours.map((v, i) => (
                        <td key={i} className={`num${v ? '' : ' tertiaire'}`}>
                          {v === null ? '—' : nombre(v)}
                        </td>
                      ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="journal">
        {`dons/${semaine.id}`} · {libelleSemaine(semaine.semaineIso)}
        {'\n'}
        {CLES_JOURS_DONS.filter((c) => semaine.jours[c]).length} jour(s) relevé(s) sur 7
        {semaine.publiePar && ` · publié par ${semaine.publiePar}`}
        {semaine.publieAt && ` · le ${DATE_HEURE.format(new Date(semaine.publieAt))}`}
        {'\n'}
        {'· lecture seule : le site ne publie rien ici — la semaine est écrite par l’APK, sans ' +
          'aucune requête forgée vers le jeu'}
      </div>
    </>
  )
}
