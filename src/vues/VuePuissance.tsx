/**
 * PUISSANCE — la puissance des membres, semaine par semaine, lue dans `puissance`.
 *
 * Contrat : `lwscout-api/firebase/SCHEMA.md` §4 quinquies. Un document par alliance et par
 * semaine : le DERNIER relevé de la semaine.
 *
 * L'ÉVOLUTION compare la puissance héros de la semaine affichée à celle de la DERNIÈRE
 * semaine de la ligue précédente. La semaine de référence est écrite à l'écran ; sans
 * relevé cette semaine-là, « — » et jamais un zéro qui se lirait « n'a pas progressé ».
 *
 * Deux onglets : « THP » (les relevés) et « T1 » (gabarit à exporter, fichier rempli à
 * réimporter ; l'import est enregistré dans la collection `t1` pour la ligue entière, et la
 * page Train en fait le report). Montée dans la page Train, seule la partie THP est peinte.
 *
 * ⚠️ `power` est SUPPOSÉ être la puissance totale (il ne vaut pas héros + armée) :
 * l'infobulle de la colonne « Totale » le rappelle.
 */

import { useMemo, useState } from 'react'
import { duree, nombre, puissance } from '../data/format'
import { formatDate, t } from '../i18n'
import { useHorloge, usePuissances, useSemainesVs } from '../data/hooks'
import { libelleLigue, ligueDe, referenceDe, semaineOuverte } from '../data/ligue'
import { cleAlliance } from '../data/vs'
import type { PuissanceAlliance } from '../data'
import {
  PUISSANCE_DESC,
  alliancesDesDocs,
  allianceSuivieRetenue,
  cleTriPuissance,
  jourDeJeu,
  lignesPuissance,
  puissancesDe,
  sommeDe,
  totalDe,
  type ColPuissance,
} from '../data/membres'
import { useAllianceVs } from '../reglages/allianceVs'
import { useAllianceAutorisee } from '../acces/Acces'
import { useSemaineChoisie } from '../reglages/semaineLigue'
import { BoutonCopier, TeteTableau } from '../ui/BoutonCopier'
import { EnteteVue, Flux, Vide } from '../ui/Briques'
import { PanneauT1 } from '../ui/PanneauT1'
import { Segments } from '../ui/Segments'
import { SelecteurAllianceSuivie } from '../ui/SelecteurAllianceSuivie'
import { SelecteurLigue, SemaineSansReleve } from '../ui/SelecteurLigue'
import { trie, useTri } from '../ui/tableau'
import { ListeMobile } from '../ui/ListeMobile'
import type { Integration } from '../ui/SelecteurLigue'

const DATE_HEURE = {
  format: (d: Date) =>
    formatDate(d, { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }),
}

/** Une évolution signée, en court : « +3,1 M », « −850,0 k », « 0 ». */
function evolutionDit(e: number | null): string {
  if (e === null) return '—'
  if (e === 0) return '0'
  return (e > 0 ? '+' : '−') + puissance(Math.abs(e))
}

const teinte = (e: number | null) =>
  e === null ? 'var(--dim)' : e > 0 ? 'var(--acc)' : e < 0 ? 'var(--err)' : undefined

/**
 * `integree` : la page est montée DANS la page Train, qui porte déjà l'en-tête, l'alliance
 * et la ligue. On n'y peint alors que les semaines et le tableau.
 */
// L'onglet survit à un passage sur une autre page, le temps de la visite.
let ongletMemoire: 'thp' | 't1' = 'thp'

export function VuePuissance({ integree }: { integree?: Integration } = {}) {
  const maintenant = useHorloge(30_000)
  const flux = usePuissances()
  const vs = useSemainesVs()
  const [onglet, setOnglet] = useState(ongletMemoire)
  const choisisOnglet = (o: 'thp' | 't1') => {
    ongletMemoire = o
    setOnglet(o)
  }
  const { choisie: memoire, memorise } = useAllianceVs()
  const memorisee = integree?.allianceCle ?? memoire
  const semaineChoisie = useSemaineChoisie()

  const autorisee = useAllianceAutorisee()
  const alliances = useMemo(
    () => alliancesDesDocs(flux.donnees).filter((a) => autorisee(a.cle)),
    [flux.donnees, autorisee],
  )
  const alliance = allianceSuivieRetenue(alliances, memorisee)
  const cle = alliance?.cle
  const parSemaine = useMemo(
    () =>
      cle === undefined ? new Map<string, PuissanceAlliance>() : puissancesDe(flux.donnees, cle),
    [flux.donnees, cle],
  )

  const courante = jourDeJeu(maintenant).semaineIso
  const publiees = [...parSemaine.keys()]
  const ouverte = integree?.semaine ?? semaineOuverte(semaineChoisie, publiees, courante)
  const doc = parSemaine.get(ouverte)
  const refIso = referenceDe(ouverte)
  const ligue = ligueDe(ouverte)?.ligue ?? 0
  const semainesVs = useMemo(
    () => (cle === undefined ? [] : vs.donnees.filter((x) => cleAlliance(x) === cle)),
    [vs.donnees, cle],
  )
  const voitT1 = !integree && onglet === 't1'

  return (
    <>
      {!integree && (
        <EnteteVue
          titre={t('page.puissance')}
          quoi={t('puissance.quoi')}
        />
      )}
      <Flux
        etat={flux}
        quoi={t('puissance.chargement')}
        titreVide={t('commun.rien-publie')}
        quoiVide={t('commun.collection-vide', { collection: 'puissance' })}
        titreRefus={t('commun.rien-publie')}
        quoiRefus={t('commun.collection-refusee', { collection: 'puissance' })}
      >
        {() => (
          <>
            {!integree && (
              <SelecteurAllianceSuivie
                alliances={alliances}
                retenue={alliance}
                surChoix={memorise}
                collection="puissance"
              />
            )}
            {!integree && (
              <div className="rangee" style={{ marginBottom: 12 }}>
                <Segments<'thp' | 't1'>
                  label={t('commun.onglet')}
                  valeur={onglet}
                  surChoix={choisisOnglet}
                  options={[
                    ['thp', 'THP'],
                    ['t1', 'T1'],
                  ]}
                />
              </div>
            )}
            <SelecteurLigue
              ouverte={ouverte}
              publiees={publiees}
              courante={courante}
              sansLigue={Boolean(integree)}
            />
            {voitT1 ? (
              cle !== undefined && ligue > 0 ? (
                <PanneauT1 alliance={cle} ligue={ligue} vs={semainesVs} />
              ) : (
                <Vide ton="ambre" titre={t('puissance.pas-de-ligue')} quoi={t('puissance.choisis-ligue')} />
              )
            ) : doc ? (
              <Releve
                key={doc.id}
                doc={doc}
                iso={ouverte}
                refIso={refIso}
                reference={refIso ? parSemaine.get(refIso) : undefined}
                maintenant={maintenant}
              />
            ) : (
              <SemaineSansReleve iso={ouverte} courante={courante} />
            )}
          </>
        )}
      </Flux>
    </>
  )
}

function Releve({
  doc,
  iso,
  refIso,
  reference,
  maintenant,
}: {
  doc: PuissanceAlliance
  iso: string
  refIso: string | null
  reference: PuissanceAlliance | undefined
  maintenant: number
}) {
  const tri = useTri<ColPuissance>('heroPower', PUISSANCE_DESC)
  const lignes = useMemo(
    () => trie(lignesPuissance(doc, reference), (l) => cleTriPuissance(l, tri.colonne), tri.sens),
    [doc, reference, tri.colonne, tri.sens],
  )
  const evolutionTotale = totalDe(lignes.map((l) => l.evolution))
  // La barre de la liste mobile suit la colonne triée (héros par défaut).
  const valeurBarre = (l: (typeof lignes)[number]) =>
    (tri.colonne === 'armyPower' ? l.armyPower : tri.colonne === 'power' ? l.power : l.heroPower) ?? 0
  const maxBarre = Math.max(1, ...lignes.map(valeurBarre))
  const barreDe = (l: (typeof lignes)[number]) => valeurBarre(l) / maxBarre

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

  return (
    <>
      <div className="carte" style={{ marginBottom: 12 }}>
        <div className="entete-releve">
          <h2>{t('puissance.heros')}</h2>
          <span className="somme-jour">{nombre(sommeDe(lignes.map((l) => l.heroPower)))}</span>
        </div>
        <div className="secondaire" style={{ fontSize: 11.5 }}>
          {t('commun.n-membres', { n: nombre(lignes.length) })} ·{' '}
          {doc.releveAt
            ? t('vs.releve-il-y-a', {
                heure: DATE_HEURE.format(new Date(doc.releveAt * 1000)),
                duree: duree(maintenant - doc.releveAt * 1000),
              })
            : t('commun.heure-absente')}
        </div>
      </div>

      {refIso && (
        <p className="tertiaire" style={{ fontSize: 12, margin: '0 0 12px' }}>
          {reference
            ? t('puissance.evolution-depuis', { semaine: libelleLigue(refIso) })
            : t('puissance.evolution-sans', { semaine: libelleLigue(refIso) })}
        </p>
      )}

      {lignes.length === 0 ? (
        <Vide
          ton="ambre"
          titre={t('commun.aucun-membre')}
          quoi={t('commun.aucun-membre-quoi')}
        />
      ) : (
        <>
          <TeteTableau compte={t('commun.n-membres', { n: nombre(lignes.length) })}>
            <BoutonCopier
              quoi="membre"
              entetes={[
                'uid',
                'nom',
                'hero_power',
                'army_power',
                'power',
                'niveau',
                'evolution_heros',
              ]}
              lignes={lignes.map((l) => [
                l.uid,
                l.nom,
                l.heroPower,
                l.armyPower,
                l.power,
                l.lv,
                l.evolution,
              ])}
            />
          </TeteTableau>
          <ListeMobile<ColPuissance>
            tri={tri}
            options={[
              ['heroPower', t('puissance.heros')],
              ['armyPower', t('puissance.armee')],
              ['power', t('puissance.totale')],
              ['lv', t('puissance.niveau')],
              ['evolution', t('puissance.evolution')],
              ['nom', t('col.nom')],
            ]}
            lignes={lignes.map((l, i) => ({
              barre: barreDe(l),
              cle: l.uid,
              rang: i + 1,
              titre: l.nom,
              sous: l.lv !== null && l.lv !== undefined ? `${t('puissance.niveau')} ${l.lv}` : undefined,
              valeur:
                tri.colonne === 'armyPower'
                  ? puissance(l.armyPower)
                  : tri.colonne === 'power'
                    ? puissance(l.power)
                    : puissance(l.heroPower),
              valeurSous: (
                <span style={{ color: teinte(l.evolution) }}>{evolutionDit(l.evolution)}</span>
              ),
              details: [
                [t('puissance.heros'), puissance(l.heroPower)],
                [t('puissance.armee'), puissance(l.armyPower)],
                [t('puissance.totale'), puissance(l.power)],
                [t('puissance.niveau'), l.lv ?? '—'],
                [t('puissance.evolution'), <span style={{ color: teinte(l.evolution) }}>{evolutionDit(l.evolution)}</span>],
              ],
            }))}
            total={{
              libelle: t('commun.total'),
              valeur: puissance(totalDe(lignes.map((l) => l.heroPower))),
            }}
          />
          <div className="cadre-tableau remplace-mobile">
            <table className="donnees">
              <thead>
                <tr>
                  <Th c="nom">{t('col.nom')}</Th>
                  <Th c="heroPower" num>
                    {t('puissance.heros')}
                  </Th>
                  <Th c="armyPower" num>
                    {t('puissance.armee')}
                  </Th>
                  <Th c="power" num titre={t('puissance.totale-titre')}>
                    {t('puissance.totale')}
                  </Th>
                  <Th c="lv" num>
                    {t('puissance.niveau')}
                  </Th>
                  <Th c="evolution" num>
                    {t('puissance.evolution')}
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
                      style={{ color: teinte(l.evolution) }}
                      title={
                        l.evolution === null ? t('puissance.pas-de-reference') : nombre(l.evolution)
                      }
                    >
                      {evolutionDit(l.evolution)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>{t('commun.total')}</td>
                  <td className="num">{puissance(totalDe(lignes.map((l) => l.heroPower)))}</td>
                  <td className="num">{puissance(totalDe(lignes.map((l) => l.armyPower)))}</td>
                  <td className="num">{puissance(totalDe(lignes.map((l) => l.power)))}</td>
                  <td />
                  <td className="num" style={{ color: teinte(evolutionTotale) }}>
                    {evolutionDit(evolutionTotale)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}

      <div className="journal">
        {`puissance/${doc.id}`} · {libelleLigue(iso)}
        {doc.publiePar && ` · ${t('commun.publie-par', { qui: doc.publiePar })}`}
        {doc.publieAt && ` · ${t('commun.le', { date: DATE_HEURE.format(new Date(doc.publieAt)) })}`}
      </div>
    </>
  )
}
