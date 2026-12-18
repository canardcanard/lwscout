/**
 * DONS — les dons de la semaine, jour par jour, lus dans la collection `dons`.
 *
 * Contrat : `lwscout-api/firebase/SCHEMA.md` §4 quinquies. Un document par alliance et par
 * semaine, publié par l'APK. Les calculs vivent dans `data/membres.ts` ; ici on peint.
 *
 * ⚠️ LE TOTAL EST CELUI DU JEU, pas la somme des colonnes : il compte aussi les jours que
 * personne n'a relevés. Quand un jour manque, l'écran le nomme.
 *
 * Lecture seule : le site n'écrit jamais dans `dons`.
 */

import { useMemo } from 'react'
import { duree, nombre } from '../data/format'
import { formatDate, t } from '../i18n'
import { useHorloge, useSemainesDons } from '../data/hooks'
import { libelleLigue, semaineOuverte } from '../data/ligue'
import type { SemaineDons } from '../data'
import {
  CLES_JOURS_DONS,
  DONS_DESC,
  alliancesDesDocs,
  allianceSuivieRetenue,
  cleTriDons,
  jourDeJeu,
  joursDonsManquants,
  lignesDons,
  nomJourDons,
  semainesDonsDe,
  sommeDe,
  totalDe,
  type ColDons,
} from '../data/membres'
import { useAllianceVs } from '../reglages/allianceVs'
import { useAllianceAutorisee } from '../acces/Acces'
import { useSemaineChoisie } from '../reglages/semaineLigue'
import { BoutonCopier, TeteTableau } from '../ui/BoutonCopier'
import { EnteteVue, Flux, Vide } from '../ui/Briques'
import { SelecteurAllianceSuivie } from '../ui/SelecteurAllianceSuivie'
import { SelecteurLigue, SemaineSansReleve } from '../ui/SelecteurLigue'
import { trie, useTri } from '../ui/tableau'
import { ListeMobile } from '../ui/ListeMobile'
import type { Integration } from '../ui/SelecteurLigue'

const DATE_HEURE = {
  format: (d: Date) =>
    formatDate(d, { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }),
}

/** Un horodatage de relevé (secondes) en clair, avec son âge. */
function releveDit(releveAtS: number | null, maintenant: number): string {
  if (!releveAtS) return t('commun.heure-absente')
  const ms = releveAtS * 1000
  return t('vs.releve-il-y-a', { heure: DATE_HEURE.format(new Date(ms)), duree: duree(maintenant - ms) })
}

const points = (v: number | null) => (v === null ? '—' : nombre(v))

/**
 * `integree` : la page est montée DANS la page Train, qui porte déjà l'en-tête, l'alliance
 * et la ligue. On n'y peint alors que les semaines et le tableau.
 */
export function VueDons({ integree }: { integree?: Integration } = {}) {
  const maintenant = useHorloge(30_000)
  const flux = useSemainesDons()
  const { choisie: memoire, memorise } = useAllianceVs()
  const memorisee = integree?.allianceCle ?? memoire
  const semaineChoisie = useSemaineChoisie()

  const autorisee = useAllianceAutorisee()
  const alliances = useMemo(
    () => alliancesDesDocs(flux.donnees).filter((a) => autorisee(a.cle)),
    [flux.donnees, autorisee],
  )
  const alliance = allianceSuivieRetenue(alliances, memorisee)
  const semaines = useMemo(
    () => (alliance ? semainesDonsDe(flux.donnees, alliance.cle) : []),
    [flux.donnees, alliance],
  )

  const courante = jourDeJeu(maintenant).semaineIso
  const publiees = semaines.map((s) => s.semaineIso)
  const ouverte = integree?.semaine ?? semaineOuverte(semaineChoisie, publiees, courante)
  const semaine = semaines.find((s) => s.semaineIso === ouverte)

  return (
    <>
      {!integree && (
        <EnteteVue
          titre={t('page.dons')}
          quoi={t('dons.quoi')}
        />
      )}
      <Flux
        etat={flux}
        quoi={t('dons.chargement')}
        titreVide={t('commun.rien-publie')}
        quoiVide={t('commun.collection-vide', { collection: 'dons' })}
        titreRefus={t('commun.rien-publie')}
        quoiRefus={t('commun.collection-refusee', { collection: 'dons' })}
      >
        {() => (
          <>
            {!integree && (
              <SelecteurAllianceSuivie
                alliances={alliances}
                retenue={alliance}
                surChoix={memorise}
                collection="dons"
              />
            )}
            <SelecteurLigue
              ouverte={ouverte}
              publiees={publiees}
              courante={courante}
              sansLigue={Boolean(integree)}
            />
            {semaine ? (
              <Semaine key={semaine.id} semaine={semaine} maintenant={maintenant} />
            ) : (
              <SemaineSansReleve iso={ouverte} courante={courante} />
            )}
          </>
        )}
      </Flux>
    </>
  )
}

function Semaine({ semaine, maintenant }: { semaine: SemaineDons; maintenant: number }) {
  const tri = useTri<ColDons>('weekly', DONS_DESC)
  const lignes = useMemo(
    () => trie(lignesDons(semaine), (l) => cleTriDons(l, tri.colonne), tri.sens),
    [semaine, tri.colonne, tri.sens],
  )
  const manquants = joursDonsManquants(semaine, maintenant)
  const total = sommeDe(lignes.map((l) => l.weekly))
  const donateurs = lignes.filter((l) => l.weekly > 0).length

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

  return (
    <>
      <div className="carte" style={{ marginBottom: 12 }}>
        <div className="entete-releve">
          <h2>{t('dons.total-semaine')}</h2>
          <span className="somme-jour">{nombre(total)}</span>
        </div>
        <div className="secondaire" style={{ fontSize: 11.5 }}>
          {t('dons.ont-donne', { n: nombre(donateurs), total: nombre(lignes.length) })} ·{' '}
          {releveDit(semaine.releveAt, maintenant)}
        </div>
      </div>

      {manquants.length > 0 && (
        <p className="tertiaire" style={{ fontSize: 12, margin: '0 0 12px' }}>
          {t('dons.jours-manquants', { jours: manquants.map(nomJourDons).join(', ') })}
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
                ...CLES_JOURS_DONS.map(nomJourDons),
                'total',
                'dernier_don_iso',
              ]}
              lignes={lignes.map((l) => [
                l.uid,
                l.nom,
                ...l.jours,
                l.weekly,
                l.dernierDon ? new Date(l.dernierDon).toISOString() : null,
              ])}
            />
          </TeteTableau>
          <ListeMobile<ColDons>
            tri={tri}
            options={[
              ['weekly', t('commun.total')],
              ...CLES_JOURS_DONS.map((c): [ColDons, string] => [c, nomJourDons(c)]),
              ['nom', t('col.nom')],
            ]}
            lignes={lignes.map((l, i) => {
              const j = CLES_JOURS_DONS.indexOf(tri.colonne as (typeof CLES_JOURS_DONS)[number])
              const v = j >= 0 ? (l.jours[j] ?? 0) : l.weekly
              const max = Math.max(
                1,
                ...lignes.map((x) => (j >= 0 ? (x.jours[j] ?? 0) : x.weekly)),
              )
              return {
                barre: v / max,
                cle: l.uid,
                rang: i + 1,
                titre: l.nom,
                sous: j >= 0 ? `${t('commun.total')} ${nombre(l.weekly)}` : undefined,
                valeur: j >= 0 ? points(l.jours[j]) : nombre(l.weekly),
                details: [
                  ...CLES_JOURS_DONS.map((c, k): [string, string] => [nomJourDons(c), points(l.jours[k])]),
                  [t('commun.total'), nombre(l.weekly)],
                ],
              }
            })}
            total={{ libelle: t('commun.total'), valeur: nombre(total) }}
          />
          <div className="cadre-tableau remplace-mobile">
            <table className="donnees">
              <thead>
                <tr>
                  <Th c="nom">{t('col.nom')}</Th>
                  {CLES_JOURS_DONS.map((c) => (
                    <Th key={c} c={c} num>
                      {nomJourDons(c)}
                    </Th>
                  ))}
                  <Th c="weekly" num>
                    {t('commun.total')}
                  </Th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((l) => (
                  <tr key={l.uid}>
                    <td>
                      <span className="nom">{l.nom}</span>
                    </td>
                    {l.jours.map((v, i) => (
                      <td key={i} className={`num${v ? '' : ' tertiaire'}`}>
                        {points(v)}
                      </td>
                    ))}
                    <td className="num">{nombre(l.weekly)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>{t('commun.total')}</td>
                  {CLES_JOURS_DONS.map((c, i) => (
                    <td key={c} className="num">
                      {points(totalDe(lignes.map((l) => l.jours[i])))}
                    </td>
                  ))}
                  <td className="num">{nombre(total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}

      <div className="journal">
        {`dons/${semaine.id}`} · {libelleLigue(semaine.semaineIso)}
        {semaine.publiePar && ` · ${t('commun.publie-par', { qui: semaine.publiePar })}`}
        {semaine.publieAt && ` · ${t('commun.le', { date: DATE_HEURE.format(new Date(semaine.publieAt)) })}`}
      </div>
    </>
  )
}
