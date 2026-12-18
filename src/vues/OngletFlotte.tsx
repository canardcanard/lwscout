/**
 * L'ONGLET « TRAIN » DE LA PAGE TRAIN — la flotte de la ligue suivante (lot 2).
 *
 *   • **Paramétrage** : quatre semaines (celles de la ligue suivante), sept jours, deux
 *     horaires, et pour chacun un Conducteur et un VIP. On choisit un classement (Vs,
 *     Dons, T1, THP, Jeu) et un rôle, puis on clique les cases : elles prennent la couleur
 *     du classement et un rang à saisir.
 *   • **Attribution des trains** : la même grille, avec le joueur que chaque case désigne
 *     dans les classements de la ligue affichée, et un récapitulatif par joueur.
 *
 * Les calculs sont dans `data/flotte.ts` ; les saisies rejoignent le brouillon de la ligue
 * (`reglages/train.ts`) et partent avec le bouton « Enregistrer ».
 */

import { useMemo, useState } from 'react'
import { PorteAdmin, useAcces } from '../acces/Acces'
import {
  CASES_MAX,
  HORAIRES_FLOTTE,
  JOURS_FLOTTE,
  ROLES,
  SEMAINES_FLOTTE,
  TYPES_CLASSEMENT,
  attribue,
  classementDons,
  classementT1,
  classementThp,
  classementVs,
  cleCase,
  infoType,
  MODELES_FLOTTE,
  horsTrains,
  joursClos,
  membresDe,
  planningTexte,
  sansExclus,
  sansIneligibles,
  TEXTE_MAX,
  type HorsTrains,
  parametrageVide,
  recapitulatif,
  type Attribution,
  type CaseTrain,
  type Classements,
  type ParametrageTrains,
  type Role,
  type TypeClassement,
} from '../data/flotte'
import { nombre } from '../data/format'
import { useSemainesDons, usePuissances } from '../data/hooks'
import { datesDe, isoDeLigue, libelleLigue, ligueDe } from '../data/ligue'
import { majuscule, nomDuJour, t, type Cle } from '../i18n'
import { cleAllianceDoc, puissancesDe } from '../data/membres'
import { lignesTrainVs, reglageVide } from '../data/train'
import type { SemaineVs } from '../data'
import { useT1 } from '../reglages/t1'
import { useVsLigue } from '../reglages/vsLigue'
import { basculeEligible, fixeCase, fixeCases, fixeHoraire, useDossier } from '../reglages/train'
import { BoutonCopier, TeteTableau } from '../ui/BoutonCopier'
import { Vide } from '../ui/Briques'
import { IconeCopier } from '../ui/Icones'
import { toast } from '../ui/Toast'
import { Segments } from '../ui/Segments'

type Sous = 'attribution' | 'membres' | 'parametrage'
let sousMemoire: Sous = 'attribution'
let typeMemoire: TypeClassement = 'vs'

/** Les classements de la ligue affichée, tels que l'attribution les lit. */
export function useClassements(
  alliance: string,
  ligue: number,
  vs: SemaineVs[],
): {
  classements: Classements
  exclus: HorsTrains[]
  membres: { uid: string; nom: string }[]
} {
  const dossier = useDossier(alliance, ligue)
  const dons = useSemainesDons()
  const puiss = usePuissances()
  const t1 = useT1(alliance, ligue)
  const vsLigue = useVsLigue(alliance, ligue)
  return useMemo(() => {
    const dansLigue = (iso: string) => ligueDe(iso)?.ligue === ligue
    const semainesVs = vs
      .filter((s) => dansLigue(s.semaineIso))
      .map((s) => ({
        semaine: ligueDe(s.semaineIso)?.semaine ?? 0,
        clos: joursClos(s),
        lignes: lignesTrainVs(
          s,
          dossier.semaines[s.semaineIso] ?? reglageVide(),
          dossier.objectifs,
        ),
      }))
    const exclus = horsTrains(semainesVs)
    const tous: Classements = {
      // Une ligue sans AUCUN relevé journalier (jouée avant LWScout : au plus le total de
      // chaque semaine) se classe sur le total importé (`vsLigue`) ; dès qu'un jour est
      // relevé, ce sont les relevés qui comptent.
      vs:
        semainesVs.some((s) => s.lignes.some((l) => l.jours.some((c) => c.brut !== null)))
          ? classementVs(semainesVs.map((s) => s.lignes))
          : classementT1(vsLigue.valeurs, vsLigue.noms),
      dons: classementDons(
        dons.donnees.filter((d) => cleAllianceDoc(d) === alliance && dansLigue(d.semaineIso)),
      ),
      t1: classementT1(t1.dossier.valeurs, t1.dossier.noms),
      thp: classementThp(
        [...puissancesDe(puiss.donnees, alliance).values()].filter((d) => dansLigue(d.semaineIso)),
      ),
    }
    return {
      classements: sansIneligibles(sansExclus(tous, exclus), dossier.ineligibles ?? []),
      exclus,
      membres: membresDe(tous),
    }
  }, [alliance, ligue, vs, dossier, dons.donnees, puiss.donnees, t1.dossier, vsLigue])
}

export function OngletFlotte({
  alliance,
  ligue,
  vs,
}: {
  alliance: string
  ligue: number
  vs: SemaineVs[]
}) {
  const [sous, setSous] = useState(sousMemoire)
  const { admin } = useAcces()
  const dossier = useDossier(alliance, ligue)
  const p = dossier.trains ?? parametrageVide()
  const { classements, exclus, membres } = useClassements(alliance, ligue, vs)
  const suivante = ligue + 1

  return (
    <>
      <div className="rangee" style={{ marginBottom: 12, alignItems: 'center' }}>
        <Segments<Sous>
          label={t('page.train')}
          valeur={sous}
          surChoix={(s) => {
            sousMemoire = s
            setSous(s)
          }}
          options={[
            ['attribution', t('flotte.attribution')],
            ['membres', (admin ? '' : '🔒 ') + t('flotte.membres')],
            ['parametrage', (admin ? '' : '🔒 ') + t('flotte.parametrage')],
          ]}
        />
        <span className="tertiaire" style={{ fontSize: 11.5 }}>
          {t('flotte.entete', { suivante, ligue })}
        </span>
      </div>
      {sous === 'membres' ? (
        <PorteAdmin quoi={t('admin.quoi-eligibilite')}>
          <Membres
            alliance={alliance}
            ligue={ligue}
            membres={membres}
            ineligibles={dossier.ineligibles ?? []}
            exclus={exclus}
          />
        </PorteAdmin>
      ) : sous === 'parametrage' ? (
        <PorteAdmin quoi={t('admin.quoi-parametrage')}>
          <Parametrage alliance={alliance} ligue={ligue} p={p} />
        </PorteAdmin>
      ) : (
        <AttributionFlotte ligue={ligue} p={p} classements={classements} />
      )}
    </>
  )
}

// ──────────────────────────────────────────────────────────────── la grille

/** « Vs », « Dons »… dans la langue du site (« Jeu » se traduit, les sigles restent). */
const libelleType = (x: TypeClassement): string =>
  x === 'dons' || x === 'jeu' ? t(`type.${x}` as Cle) : infoType(x).libelle

const fond = (t: TypeClassement) => `${infoType(t).couleur}40`
const bord = (t: TypeClassement) => `inset 3px 0 0 ${infoType(t).couleur}`

function Grille({
  ligue,
  semaine,
  horaires,
  entete,
  cellule,
  action,
  cacheMobile,
}: {
  /** Sur téléphone, une seule semaine est montrée à la fois. */
  cacheMobile?: boolean
  ligue: number
  semaine: number
  horaires: string[]
  action?: React.ReactNode
  entete?: (h: number) => React.ReactNode
  cellule: (jour: number, horaire: number, role: Role) => React.ReactNode
}) {
  const iso = isoDeLigue(ligue + 1, semaine)
  return (
    <div className={`carte flotte-semaine${cacheMobile ? ' cache-mobile' : ''}`}>
      <div className="tete-flotte">
        <h3>
          {libelleLigue(iso)} <span className="tertiaire">· {datesDe(iso)}</span>
        </h3>
        {action}
      </div>
      <div className="cadre-tableau">
        <table className="donnees table-flotte">
          <thead>
            <tr>
              <th rowSpan={2}>{t('flotte.jour')}</th>
              {Array.from({ length: HORAIRES_FLOTTE }, (_, h) => (
                <th key={h} colSpan={2} className="horaire">
                  {entete ? entete(h) : horaires[h] || t('flotte.horaire-n', { n: h + 1 })}
                </th>
              ))}
            </tr>
            <tr>
              {Array.from({ length: HORAIRES_FLOTTE }, (_, h) =>
                ROLES.map((r) => <th key={`${h}${r.cle}`}>{t(`role.${r.cle}` as Cle)}</th>),
              )}
            </tr>
          </thead>
          <tbody>
            {JOURS_FLOTTE.map((nom, j) => (
              <tr key={nom}>
                <td>{majuscule(nomDuJour(j))}</td>
                {Array.from({ length: HORAIRES_FLOTTE }, (_, h) =>
                  ROLES.map((r) => cellule(j, h, r.cle)),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ──────────────────────────────────────────────────────────────── le paramétrage

function Parametrage({
  alliance,
  ligue,
  p,
}: {
  alliance: string
  ligue: number
  p: ParametrageTrains
}) {
  const [type, setType] = useState(typeMemoire)
  const [semMobile, setSemMobile] = useState(1)
  const posees = Object.keys(p.cases).length

  const clique = (cle: string, actuelle: CaseTrain | undefined) => {
    if (actuelle?.type === type) return
    fixeCase(alliance, ligue, cle, { type, rang: null })
  }

  return (
    <>
      <div className="carte barre-flotte">
        <div className="segments segments-types" role="group" aria-label="Classement">
          {TYPES_CLASSEMENT.map((t) => (
            <button
              key={t.cle}
              type="button"
              className="segment"
              aria-pressed={t.cle === type}
              // La pastille liquide des segments prend cette couleur (ui/segmentsVisibles.ts).
              data-couleur={t.couleur}
              // Plus de souligné de couleur sur les choix inactifs (demande d'Anthony du
              // 2026-12-18) : c'est la pastille qui porte la couleur du choix.
              style={t.cle === type ? { background: t.couleur, color: '#0d1117' } : undefined}
              onClick={() => {
                typeMemoire = t.cle
                setType(t.cle)
              }}
            >
              {t.libelle}
            </button>
          ))}
        </div>
        <select
          className="select-modele"
          value=""
          aria-label="Appliquer un modèle"
          title="Défaut TsWs : tout en Vs, dimanche en Jeu. Défaut Wrgs : pareil, mais le dimanche va aux Dons."
          onChange={(e) => {
            const m = MODELES_FLOTTE.find((x) => x.cle === e.target.value)
            if (!m) return
            if (
              posees === 0 ||
              window.confirm(
                `Appliquer « ${m.libelle} » remplace les ${posees} case(s) déjà posée(s). Continuer ?`,
              )
            )
              fixeCases(alliance, ligue, m.cases())
          }}
        >
          <option value="" disabled>
            Appliquer un modèle
          </option>
          {MODELES_FLOTTE.map((m) => (
            <option key={m.cle} value={m.cle}>
              {m.libelle}
            </option>
          ))}
        </select>
        <span className="tertiaire" style={{ fontSize: 11.5 }}>
          Clique une case (Conducteur ou VIP) pour lui donner le classement{' '}
          <strong>{infoType(type).libelle}</strong>, puis saisis le rang. {nombre(posees)} case(s)
          posée(s) sur {CASES_MAX}.
        </span>
      </div>

      <ChoixSemaineMobile ligue={ligue} valeur={semMobile} surChoix={setSemMobile} />
      {Array.from({ length: SEMAINES_FLOTTE }, (_, i) => i + 1).map((s) => (
        <Grille
          key={s}
          cacheMobile={s !== semMobile}
          ligue={ligue}
          semaine={s}
          horaires={p.horaires}
          entete={(h) => (
            <input
              className="champ-horaire"
              value={p.horaires[h] ?? ''}
              placeholder={`Horaire ${h + 1}`}
              aria-label={`Horaire ${h + 1}`}
              onChange={(e) => fixeHoraire(alliance, ligue, h, e.target.value)}
            />
          )}
          cellule={(j, h, r) => {
            const cle = cleCase(s, j, h, r)
            const c = p.cases[cle]
            return (
              <td
                key={cle}
                className="case-flotte cliquable"
                style={c ? { background: fond(c.type), boxShadow: bord(c.type) } : undefined}
                onClick={() => clique(cle, c)}
              >
                {c && (
                  <span className="contenu-case" onClick={(e) => e.stopPropagation()}>
                    <span className="etiquette-type">{infoType(c.type).libelle} #</span>
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={c.rang ?? ''}
                      aria-label="Rang"
                      onChange={(e) => {
                        const n = Number(e.target.value)
                        fixeCase(alliance, ligue, cle, {
                          type: c.type,
                          rang: e.target.value && Number.isInteger(n) && n > 0 ? n : null,
                        })
                      }}
                    />
                    <button
                      type="button"
                      className="vider-case"
                      title="Vider la case"
                      onClick={() => fixeCase(alliance, ligue, cle, null)}
                    >
                      ×
                    </button>
                  </span>
                )}
              </td>
            )
          }}
        />
      ))}
    </>
  )
}

// ──────────────────────────────────────────────────────────────── les membres

/** Sans accents ni casse : « eloise » trouve « Éloïse ». */
const plie = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/**
 * L'ONGLET « MEMBRES » (demande d'Anthony du 2026-12-17) : une colonne, une case par
 * membre de la ligue. Verte = éligible (le défaut) ; un clic la décoche, elle devient
 * transparente et le membre sort de TOUS les classements de la flotte (un ancien membre,
 * par exemple). Le choix part avec « Enregistrer », comme le reste du dossier.
 */
function Membres({
  alliance,
  ligue,
  membres,
  ineligibles,
  exclus,
}: {
  alliance: string
  ligue: number
  membres: { uid: string; nom: string }[]
  ineligibles: string[]
  exclus: HorsTrains[]
}) {
  const [filtre, setFiltre] = useState('')
  const dehors = useMemo(() => new Set(ineligibles), [ineligibles])
  const objectif = useMemo(() => new Map(exclus.map((x) => [x.uid, x])), [exclus])
  const visibles = useMemo(() => {
    const f = plie(filtre.trim())
    return f ? membres.filter((m) => plie(m.nom).includes(f)) : membres
  }, [membres, filtre])

  if (membres.length === 0)
    return (
      <Vide
        titre="Aucun membre"
        quoi={`Aucun classement de la ligue S${ligue} ne connaît encore de joueur pour cette alliance.`}
      />
    )

  const eligibles = membres.filter((m) => !dehors.has(m.uid)).length
  return (
    <div className="carte membres-flotte">
      <div className="barre-flotte">
        <input
          type="search"
          className="recherche-membre"
          placeholder="Rechercher un membre"
          aria-label="Rechercher un membre"
          value={filtre}
          onChange={(e) => setFiltre(e.target.value)}
        />
        <span className="tertiaire" style={{ fontSize: 11.5 }}>
          {nombre(eligibles)} éligible(s) sur {nombre(membres.length)}. Clique un membre pour le
          décocher : il sort de tous les classements de la flotte.
        </span>
      </div>
      <div className="cadre-tableau">
        <table className="donnees table-membres">
          <thead>
            <tr>
              <th>Membre</th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((m) => {
              const actif = !dehors.has(m.uid)
              const o = objectif.get(m.uid)
              return (
                <tr key={m.uid}>
                  <td
                    className={`case-membre cliquable${actif ? ' eligible' : ''}`}
                    role="checkbox"
                    aria-checked={actif}
                    tabIndex={0}
                    title={
                      actif
                        ? 'Éligible : clique pour le retirer'
                        : 'Inéligible : clique pour le remettre'
                    }
                    onClick={() => basculeEligible(alliance, ligue, m.uid)}
                    onKeyDown={(e) => {
                      if (e.key === ' ' || e.key === 'Enter') {
                        e.preventDefault()
                        basculeEligible(alliance, ligue, m.uid)
                      }
                    }}
                  >
                    <span className={actif ? 'nom' : 'tertiaire'}>{m.nom}</span>
                    {actif && o && (
                      <span className="tertiaire note-membre">
                        {' '}
                        · hors du classement VS (objectif : {o.jours.join(', ')})
                      </span>
                    )}
                  </td>
                </tr>
              )
            })}
            {visibles.length === 0 && (
              <tr>
                <td className="tertiaire">Aucun membre ne correspond à « {filtre} ».</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ──────────────────────────────────────────────────────────────── l'attribution

function dit(a: Attribution, c: CaseTrain): string {
  switch (a.etat) {
    case 'joueur':
      return a.nom
    case 'jeu':
      return c.rang === null ? t('flotte.designe-jeu') : `${t('flotte.designe-jeu')} (#${c.rang})`
    case 'sans-rang':
      return t('flotte.rang-a-saisir')
    case 'hors-classement':
      return t('flotte.personne', { n: a.taille })
  }
}

async function copieTexte(texte: string) {
  try {
    await navigator.clipboard.writeText(texte)
    toast(t('flotte.planning-copie', { n: texte.length, max: TEXTE_MAX }))
  } catch {
    toast(t('copier.refus'), 'erreur')
  }
}

function AttributionFlotte({
  ligue,
  p,
  classements,
}: {
  ligue: number
  p: ParametrageTrains
  classements: Classements
}) {
  const recap = useMemo(() => recapitulatif(p, classements), [p, classements])
  const [semMobile, setSemMobile] = useState(1)

  if (Object.keys(p.cases).length === 0)
    return (
      <Vide
        titre={t('flotte.aucune-case')}
        quoi={t('flotte.aucune-case-quoi', { ligue })}
      />
    )

  return (
    <>
      <p className="tertiaire" style={{ fontSize: 12, margin: '0 0 12px' }}>
        {t('flotte.classements', {
          ligue,
          liste: (['vs', 'dons', 't1', 'thp'] as const)
            .map((x) => `${libelleType(x)} ${classements[x].length}`)
            .join(' · '),
        })}
      </p>

      <ChoixSemaineMobile ligue={ligue} valeur={semMobile} surChoix={setSemMobile} />
      <div className="seulement-mobile flotte-jours">
        <button
          type="button"
          className="bouton flotte-copier"
          onClick={() =>
            void copieTexte(
              planningTexte(
                `Trains S${ligue + 1} – Semaine ${semMobile} (${datesDe(isoDeLigue(ligue + 1, semMobile))})`,
                semMobile,
                p,
                classements,
              ),
            )
          }
        >
          <IconeCopier /> {t('flotte.copier-planning-label', { n: semMobile })}
        </button>
        {JOURS_FLOTTE.map((nom, j) => (
          <div key={nom} className="flotte-jour">
            <div className="flotte-jour-tete">{majuscule(nomDuJour(j))}</div>
            <div className="flotte-postes">
              {Array.from({ length: HORAIRES_FLOTTE }, (_, h) => [
                <div key={`h${h}`} className="flotte-horaire">
                  {p.horaires[h] || t('flotte.horaire-n', { n: h + 1 })}
                </div>,
                ...ROLES.map((r) => {
                  const c = p.cases[cleCase(semMobile, j, h, r.cle)]
                  const a = c ? attribue(c, classements) : null
                  return (
                    <div
                      key={`${h}${r.cle}`}
                      className="flotte-poste"
                      style={c ? { background: fond(c.type), boxShadow: bord(c.type) } : undefined}
                    >
                      <span className="flotte-role">{t(`role.${r.cle}` as Cle)}</span>
                      {c && a ? (
                        <>
                          <span className="etiquette-type">
                            {libelleType(c.type)}
                            {c.rang !== null && ` #${c.rang}`}
                          </span>
                          <span className={a.etat === 'joueur' ? 'nom' : 'tertiaire'}>{dit(a, c)}</span>
                        </>
                      ) : (
                        <span className="tertiaire">—</span>
                      )}
                    </div>
                  )
                }),
              ])}
            </div>
          </div>
        ))}
      </div>
      {Array.from({ length: SEMAINES_FLOTTE }, (_, i) => i + 1).map((s) => (
        <Grille
          key={s}
          cacheMobile
          ligue={ligue}
          semaine={s}
          horaires={p.horaires}
          action={
            <button
              type="button"
              className="bouton bouton-icone"
              aria-label={t('flotte.copier-planning-label', { n: s })}
              title={t('flotte.copier-planning', { max: TEXTE_MAX })}
              onClick={() =>
                void copieTexte(
                  planningTexte(
                    `Trains S${ligue + 1} – Semaine ${s} (${datesDe(isoDeLigue(ligue + 1, s))})`,
                    s,
                    p,
                    classements,
                  ),
                )
              }
            >
              <IconeCopier />
            </button>
          }
          cellule={(j, h, r) => {
            const cle = cleCase(s, j, h, r)
            const c = p.cases[cle]
            if (!c)
              return (
                <td key={cle} className="case-flotte tertiaire">
                  —
                </td>
              )
            const a = attribue(c, classements)
            return (
              <td
                key={cle}
                className="case-flotte"
                style={{ background: fond(c.type), boxShadow: bord(c.type) }}
                title={a.etat === 'joueur' ? `${nombre(a.valeur)}` : undefined}
              >
                <span className="etiquette-type">
                  {libelleType(c.type)}
                  {c.rang !== null && ` #${c.rang}`}
                </span>
                <span className={a.etat === 'joueur' ? 'nom' : 'tertiaire'}>{dit(a, c)}</span>
              </td>
            )
          }}
        />
      ))}

      {recap.length > 0 && (
        <>
          <TeteTableau compte={t('flotte.n-joueurs', { n: nombre(recap.length) })}>
            <BoutonCopier
              quoi="joueur"
              entetes={['joueur', 'conducteur', 'vip']}
              lignes={recap.map((r) => [r.nom, r.conducteur, r.vip])}
            />
          </TeteTableau>
          <div className="cadre-tableau">
            <table className="donnees">
              <thead>
                <tr>
                  <th>{t('col.joueur')}</th>
                  <th className="num">{t('role.c')}</th>
                  <th className="num">{t('role.v')}</th>
                  <th className="num">{t('commun.total')}</th>
                </tr>
              </thead>
              <tbody>
                {recap.map((r) => (
                  <tr key={r.uid}>
                    <td>
                      <span className="nom">{r.nom}</span>
                    </td>
                    <td className="num">{r.conducteur}</td>
                    <td className="num">{r.vip}</td>
                    <td className="num">{r.conducteur + r.vip}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  )
}

/** Sur téléphone : les quatre semaines de la flotte se choisissent, au lieu de s'empiler. */
function ChoixSemaineMobile({
  ligue,
  valeur,
  surChoix,
}: {
  ligue: number
  valeur: number
  surChoix: (s: number) => void
}) {
  return (
    <div className="seulement-mobile" style={{ marginBottom: 12 }}>
      <Segments<string>
        label={t('ligue.semaine-de-la-ligue')}
        valeur={String(valeur)}
        surChoix={(v) => surChoix(Number(v))}
        options={Array.from({ length: SEMAINES_FLOTTE }, (_, i): [string, string] => [
          String(i + 1),
          t('ligue.semaine-n', { n: i + 1 }),
        ])}
      />
      <div className="tertiaire" style={{ marginTop: 6 }}>
        {datesDe(isoDeLigue(ligue + 1, valeur))}
      </div>
    </div>
  )
}
