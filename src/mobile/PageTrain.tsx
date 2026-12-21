/**
 * Train sur téléphone — trois vues qui glissent : l'Attribution (qui conduit, qui est VIP),
 * les Membres éligibles, et la Personnalisation des cases.
 *
 * La flotte affichée est celle de la ligue CHOISIE ; ses rangs se lisent dans les
 * classements de la ligue précédente (même règle que `vues/OngletFlotte.tsx`).
 * Membres et Personnalisation restent réservés à l'administration, comme sur ordinateur.
 */

import { useCallback, useMemo, useRef, useState } from 'react'
import { PorteAdmin, useAcces } from '../acces/Acces'
import {
  CASES_MAX,
  HORAIRES_FLOTTE,
  JOURS_FLOTTE,
  MODELES_FLOTTE,
  ROLES,
  attribue,
  caseJeu,
  changeCase,
  cleCase,
  parametrageVide,
  type Attribution,
  type CaseTrain,
  type Classements,
  type ParametrageTrains,
  type TypeClassement,
} from '../data/flotte'
import { duree, nombre } from '../data/format'
import { useSemainesVs } from '../data/hooks'
import { isoDeLigue, libelleLigue, ligueDe } from '../data/ligue'
import { jourDeJeu } from '../data/membres'
import { lignesTrainVs, reglageVide, type LigneTrainVs } from '../data/train'
import { resultatsDe } from '../data/trainFirestore'
import { cleAlliance } from '../data/vs'
import { majuscule, nomDuJour, t, type Cle } from '../i18n'
import { basculeEligible, fixeCase, fixeCases, useDossier, useSauvegarde } from '../reglages/train'
import { toast } from '../ui/Toast'
import { useClassements } from '../vues/OngletFlotte'
import { useCtx } from './selection'
import { dateDuJour, datesCourtes, entree, plie, reduit, Recherche, Seg, Tete } from './briques'
import { VideSemaine } from './VideSemaine'
import { TrainVs } from './TrainVs'
import { TitreHoraire } from '../ui/TitreHoraire'
import { ChoixJoueur } from '../ui/ChoixJoueur'
import { ForceJoueur } from '../ui/ForceJoueur'
import { BoutonCaptureTrains } from '../ui/BoutonCaptureTrains'
import { CONTOUR_ALERTE, PastilleAlerte, useAlerteVs } from '../ui/PastilleAlerte'
import { horaireLocal } from '../data/evenements'

/** Les couleurs des classements sur téléphone. */
export const TYPES: { cle: TypeClassement; lib: string; couleur: string }[] = [
  { cle: 'vs', lib: 'Vs', couleur: 'var(--ac)' },
  {
    cle: 'dons',
    get lib() {
      return t('type.dons')
    },
    couleur: 'var(--am)',
  },
  { cle: 't1', lib: 'T1', couleur: '#2dd4e6' },
  { cle: 'thp', lib: 'THP', couleur: '#ff7ab6' },
  {
    cle: 'jeu',
    get lib() {
      return t('type.jeu')
    },
    couleur: '#ff9a62',
  },
]
export const info = (x: TypeClassement) => TYPES.find((y) => y.cle === x)!
export const libType = (x: TypeClassement) => info(x).lib
export const fond = (x: TypeClassement) => `color-mix(in srgb,${info(x).couleur} 12%,transparent)`

const SOUS = ['attribution', 'membres', 'perso', 'vs'] as const
type Sous = (typeof SOUS)[number]

export function dit(a: Attribution, c: CaseTrain): string {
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

export function PageTrain() {
  const ctx = useCtx()
  const { admin } = useAcces()
  const vsFlux = useSemainesVs()
  // Toute la page lit la ligue PRÉCÉDENTE de celle choisie (2026-12-20), Vs compris.
  const ligueR = ctx.ligue - 1
  const semaineF = ctx.semaine
  const semainesVs = useMemo(
    () => vsFlux.donnees.filter((s) => cleAlliance(s) === ctx.cle),
    [vsFlux.donnees, ctx.cle],
  )
  const [sous, setSous] = useState<Sous>('attribution')
  const racine = useRef<HTMLDivElement>(null)
  const tp = useRef<HTMLDivElement>(null)
  const pret = Boolean(ctx.alliance) && ctx.ligue > 1

  const surDefile = () => {
    const el = tp.current
    if (!el) return
    const x = el.scrollLeft / (el.clientWidth || 1)
    racine.current?.style.setProperty('--tp', Math.max(0, Math.min(SOUS.length - 1, x)).toFixed(3))
    const i = Math.max(0, Math.min(SOUS.length - 1, Math.round(x)))
    if (SOUS[i] !== sous) setSous(SOUS[i])
  }
  const va = (s: Sous) => {
    const el = tp.current
    if (el) el.scrollTo({ left: SOUS.indexOf(s) * el.clientWidth, behavior: reduit() ? 'auto' : 'smooth' })
  }

  return (
    <div className="pgi" ref={racine} style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <div className="train-haut">
        <Tete titre={t('page.train')} sous={t('mobile.train-sous')} />
        {/* Un membre sans droit d'administrer n'a que l'Attribution : pas d'onglets (2026-12-20). */}
        {pret && !admin && <div style={{ height: 10 }} />}
        {pret && admin && (
          <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Seg<Sous>
              label={t('page.train')}
              role="tablist"
              glisse="--tp"
              taille={13}
              options={[
                ['attribution', t('mobile.attribution')],
                ['membres', t('flotte.membres')],
                ['perso', t('mobile.perso-court')],
                ['vs', 'Vs'],
              ]}
              valeur={sous}
              surChoix={va}
            />
            <Sauvegarde alliance={ctx.cle} ligue={ligueR} semaines={semainesVs} />
          </div>
        )}
      </div>

      {!pret ? (
        <div style={{ width: '100%', maxWidth: 760, margin: '0 auto', padding: '18px 16px 32px' }}>
          <VideSemaine chargement={vsFlux.statut === 'chargement'} />
        </div>
      ) : (
        <Corps alliance={ctx.cle} ligue={ligueR} semaine={semaineF} semainesVs={semainesVs} tp={tp} surDefile={surDefile} sous={admin ? sous : 'attribution'} />
      )}
    </div>
  )
}

function Corps({
  alliance,
  ligue,
  semaine,
  semainesVs,
  tp,
  surDefile,
  sous,
}: {
  alliance: string
  ligue: number
  semaine: number
  semainesVs: ReturnType<typeof useSemainesVs>['donnees']
  tp: React.RefObject<HTMLDivElement>
  surDefile: () => void
  sous: Sous
}) {
  const ctx = useCtx()
  const { admin } = useAcces()
  const dossier = useDossier(alliance, ligue)
  const p = dossier.trains ?? parametrageVide()
  const { classements, exclus, membres } = useClassements(alliance, ligue, semainesVs)
  const joueurs = useMemo(() => {
    const dehors = new Set(dossier.ineligibles ?? [])
    return membres.filter((m) => !dehors.has(m.uid))
  }, [membres, dossier.ineligibles])
  const s = semaine
  const iso = isoDeLigue(ligue + 1, s)
  const aujourdhui = jourDeJeu(ctx.maintenant)
  const actifTrain = ctx.page === 'train'
  const [choix, setChoix] = useState<{ cle: string; quoi: string } | null>(null)
  const fermeChoix = useCallback(() => setChoix(null), [])
  const nomAlliance = ctx.alliance ? `[${ctx.alliance.tag}] ${ctx.alliance.nom}` : alliance

  // ── Attribution
  const types = TYPES.filter((x) =>
    Object.entries(p.cases).some(([k, c]) => k.startsWith(`${s}-`) && c.type === x.cle),
  ).map((x) => {
    const jours = JOURS_FLOTTE.map((_, j) => j).filter((j) =>
      [0, 1].some((h) => ROLES.some((r) => p.cases[cleCase(s, j, h, r.cle)]?.type === x.cle)),
    )
    return { ...x, jours }
  })
    // Le classement le plus présent se passe de liste de jours ; les autres disent les leurs.
    .sort((a, b) => b.jours.length - a.jours.length)

  return (
    <div className="tp" ref={tp} onScroll={surDefile}>
      {/* Attribution */}
      <div className="tps">
        <div className="train-page">
          {Object.keys(p.cases).length === 0 ? (
            <div className="card m-vide" style={{ padding: '40px 20px' }}>
              <div className="m-vide-titre">{t('flotte.aucune-case')}</div>
              <div className="m-vide-texte">{admin ? t('flotte.aucune-case-quoi', { ligue }) : t('trainadm.pas-prepare')}</div>
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <BoutonCaptureTrains alliance={nomAlliance} iso={iso} semaine={s} p={p} classements={classements} />
                {admin && <span className="force-aide" style={{ flex: 1, minWidth: 180 }}>{t('force.aide')}</span>}
              </div>
              {types.length > 0 && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {types.map((x, n) => (
                    <span key={x.cle} className="chip" style={{ background: fond(x.cle), color: x.couleur }}>
                      {libType(x.cle).toUpperCase() === 'VS' ? 'VS' : libType(x.cle)}
                      {n > 0 && x.jours.length < 7 && ` (${x.jours.map((j) => nomDuJour(j)).join(', ')})`}
                    </span>
                  ))}
                </div>
              )}
              <div className="horaires-titres">
                {Array.from({ length: HORAIRES_FLOTTE }, (_, h) => (
                  <TitreHoraire
                    key={h}
                    alliance={alliance}
                    ligue={ligue}
                    horaire={h}
                    libelle={p.horaires[h] ?? ''}
                    defaut={t('bureau.horaire', { n: h + 1 })}
                    modifiable={admin}
                  />
                ))}
              </div>
              <div className="lst">
                {JOURS_FLOTTE.map((_, j) => {
                  const auj = iso === aujourdhui.semaineIso && String(j + 1) === aujourdhui.jour
                  return (
                    <div
                      key={`${j}|${ctx.ep}|${sous}`}
                      className="row jour-carte"
                      style={{
                        borderColor: auj ? 'var(--ac)' : 'var(--ln)',
                        background: auj ? 'color-mix(in srgb,var(--ac) 9%,rgba(255,255,255,.04))' : 'rgba(255,255,255,.045)',
                        ...entree(actifTrain && sous === 'attribution', ctx.ep, j * 55),
                      }}
                    >
                      <div className="jour-tete">
                        <span>{majuscule(nomDuJour(j))}</span>
                        <span style={{ fontSize: 13, fontWeight: 600, color: auj ? 'var(--ac)' : 'var(--mu)' }}>
                          {auj ? t('mobile.aujourdhui') : dateDuJour(iso, j)}
                        </span>
                      </div>
                      <div className="deux">
                        {Array.from({ length: HORAIRES_FLOTTE }, (_, h) => (
                          <div key={h} className="horaire-bloc">
                            <div className="horaire-nom">{horaireLocal(p.horaires[h] ?? '') || t('bureau.horaire', { n: h + 1 })}</div>
                            <div className="horaire-postes">
                              {ROLES.map((r) => {
                                const cle = cleCase(s, j, h, r.cle)
                                const c = p.cases[cle]
                                const a = c ? attribue(c, classements) : null
                                const force = a?.etat === 'joueur' && a.force === true
                                const contenu = (
                                  <>
                                    <div className="poste-role">{t(`role.${r.cle}` as Cle).toUpperCase()}</div>
                                    <div className="mono poste-tag" style={{ color: c ? info(c.type).couleur : 'var(--mu)' }}>
                                      {c ? `${libType(c.type).toUpperCase()}${c.rang !== null ? ` #${c.rang}` : ''}` : '—'}
                                      {force && <span className="force-tag">{t('force.choisi')}</span>}
                                    </div>
                                    <div dir="auto" className="poste-nom" style={a && a.etat !== 'joueur' ? { color: 'var(--mu)' } : undefined}>
                                      {c && a ? dit(a, c) : t('mobile.non-attribue')}
                                    </div>
                                  </>
                                )
                                const style = { background: c ? fond(c.type) : 'rgba(255,255,255,.05)', ...(force ? { boxShadow: 'inset 0 0 0 1.5px var(--ac)' } : {}) }
                                if (!admin)
                                  return (
                                    <div key={r.cle} className="poste" style={style}>
                                      {contenu}
                                    </div>
                                  )
                                const quoi = `${majuscule(nomDuJour(j))} · ${horaireLocal(p.horaires[h] ?? '') || t('bureau.horaire', { n: h + 1 })} · ${t(`role.${r.cle}` as Cle)}`
                                return (
                                  <button key={r.cle} type="button" className="poste poste-force" style={style} aria-label={t('force.choisir-de', { quoi })} onClick={() => setChoix({ cle, quoi })}>
                                    {contenu}
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          )}
          {choix && <ForceJoueur alliance={alliance} ligue={ligue} cle={choix.cle} quoi={choix.quoi} c={p.cases[choix.cle]} joueurs={joueurs} surFerme={fermeChoix} />}
        </div>
      </div>

      {admin && (
        <>
      {/* Membres */}
      <div className="tps">
        <div className="train-page">
          <PorteAdmin quoi={t('admin.quoi-eligibilite')}>
            <Membres alliance={alliance} ligue={ligue} membres={membres} ineligibles={dossier.ineligibles ?? []} exclus={exclus} actif={actifTrain && sous === 'membres'} />
          </PorteAdmin>
        </div>
      </div>

      {/* Personnalisation */}
      <div className="tps">
        <div className="train-page">
          <PorteAdmin quoi={t('admin.quoi-parametrage')}>
            <Perso alliance={alliance} ligue={ligue} semaine={s} p={p} classements={classements} joueurs={joueurs} actif={actifTrain && sous === 'perso'} />
          </PorteAdmin>
        </div>
      </div>

      {/* Vs : objectifs et semaines de la ligue choisie */}
      <div className="tps">
        <div className="train-page">
          <TrainVs alliance={alliance} ligue={ligue} iso={isoDeLigue(ligue, s)} semainesVs={semainesVs} actif={actifTrain && sous === 'vs'} />
        </div>
      </div>
        </>
      )}
    </div>
  )
}

// ──────────────────────────────────────────────────────────────── enregistrer

/** L'état d'enregistrement de la flotte d'une ligue, partagé par les deux consoles. */
export function useEnregistreTrain(alliance: string, ligue: number, semaines: ReturnType<typeof useSemainesVs>['donnees'], maintenant: number) {
  const dossier = useDossier(alliance, ligue)
  const { statut, sale, enregistreAt, enregistre } = useSauvegarde(alliance, ligue)
  const occupe = statut.etat === 'lecture' || statut.etat === 'enregistrement'
  const enCours = statut.etat === 'enregistrement'

  const valide = async () => {
    const parSemaine: Record<string, LigneTrainVs[]> = {}
    for (const s of semaines) {
      if (ligueDe(s.semaineIso)?.ligue !== ligue) continue
      parSemaine[s.semaineIso] = lignesTrainVs(s, dossier.semaines[s.semaineIso] ?? reglageVide(), dossier.objectifs)
    }
    if (await enregistre(resultatsDe(parSemaine))) toast(t('train.ligue-enregistree', { l: ligue }))
  }

  const libelle = enCours
    ? t('train.enregistrement')
    : statut.etat === 'lecture'
      ? t('accueil.lecture')
      : sale
        ? t('trainadm.brouillon')
        : enregistreAt
          ? t('train.enregistre-il-y-a', { duree: duree(maintenant - enregistreAt) })
          : t('train.rien-enregistre')
  return { statut, sale, occupe, enCours, valide, libelle }
}

export function Sauvegarde({ alliance, ligue, semaines }: { alliance: string; ligue: number; semaines: ReturnType<typeof useSemainesVs>['donnees'] }) {
  const ctx = useCtx()
  const { statut, sale, occupe, enCours, valide, libelle } = useEnregistreTrain(alliance, ligue, semaines, ctx.maintenant)

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingBottom: 10 }}>
        <span
          className="chip"
          style={{
            background: sale ? 'rgba(255,200,87,.16)' : 'color-mix(in srgb,var(--ac) 16%,transparent)',
            color: sale ? 'var(--am)' : 'var(--ac)',
            height: 30,
            transition: 'background .4s,color .4s',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            minWidth: 0,
          }}
        >
          {libelle}
        </span>
        <button type="button" className="savebtn" disabled={!sale || occupe} onClick={() => void valide()}>
          {enCours && <span className="spin" />}
          {enCours ? t('train.enregistrement') : t('train.enregistrer')}
        </button>
      </div>
      {statut.etat === 'erreur' && <div className="m-erreur" style={{ marginBottom: 10 }}>{statut.message}</div>}
    </>
  )
}

// ──────────────────────────────────────────────────────────────── membres

function Membres({
  alliance,
  ligue,
  membres,
  ineligibles,
  exclus,
  actif,
}: {
  alliance: string
  ligue: number
  membres: { uid: string; nom: string }[]
  ineligibles: string[]
  exclus: { uid: string; jours: string[] }[]
  actif: boolean
}) {
  const ctx = useCtx()
  const [q, setQ] = useState('')
  const dehors = useMemo(() => new Set(ineligibles), [ineligibles])
  const objectif = useMemo(() => new Map(exclus.map((x) => [x.uid, x])), [exclus])
  const f = plie(q.trim())
  const tries = useMemo(() => [...membres].sort((a, b) => a.nom.localeCompare(b.nom)), [membres])
  const visibles = f ? tries.filter((m) => plie(m.nom).includes(f)) : tries
  const eligibles = membres.filter((m) => !dehors.has(m.uid)).length

  if (membres.length === 0)
    return (
      <div className="card m-vide" style={{ padding: '40px 20px' }}>
        <div className="m-vide-titre">{t('trainadm.aucun-membre')}</div>
        <div className="m-vide-texte">{t('trainadm.aucun-membre-quoi', { ligue })}</div>
      </div>
    )

  return (
    <>
      <Recherche valeur={q} surSaisie={setQ} libelle={t('trainadm.rechercher-membre')} />
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, padding: '0 4px', fontSize: 14, color: 'var(--mu)' }}>
        <span>
          <b className="mono" style={{ color: 'var(--ac)', fontSize: 20 }}>
            {nombre(eligibles)}
          </b>{' '}
          {t('trainadm.eligibles-sur', { n: nombre(membres.length) })}
        </span>
        <span style={{ fontSize: 13 }}>{t('trainadm.touchez-decocher')}</span>
      </div>
      <div className="lst" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,240px),1fr))' }}>
        {visibles.map((m, k) => {
          const on = !dehors.has(m.uid)
          const o = objectif.get(m.uid)
          return (
            <button
              key={`${m.uid}|${ctx.ep}`}
              type="button"
              className={`mchip${on ? ' on' : ' off'}`}
              aria-pressed={on}
              style={entree(actif, ctx.ep, Math.min(k, 40) * 16)}
              onClick={() => basculeEligible(alliance, ligue, m.uid)}
            >
              <span className="tick">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12l5 5L20 7" />
                </svg>
              </span>
              <span style={{ minWidth: 0 }}>
                <span dir="auto" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {m.nom}
                </span>
                {on && o && (
                  <span style={{ display: 'block', fontSize: 12, color: 'var(--am)', fontWeight: 500, whiteSpace: 'normal' }}>
                    {t('trainadm.hors-vs', { jours: o.jours.join(', ') })}
                  </span>
                )}
              </span>
            </button>
          )
        })}
        {visibles.length === 0 && (
          <div style={{ padding: '32px 0', textAlign: 'center', color: 'var(--mu)', fontSize: 15 }}>
            {t('trainadm.aucun-correspond', { q })}
          </div>
        )}
      </div>
      <div className="pied" style={{ fontSize: 13 }}>
        {t('trainadm.decoche-sort')}
      </div>
    </>
  )
}

// ──────────────────────────────────────────────────────────────── personnalisation

function Perso({
  alliance,
  ligue,
  semaine,
  p,
  classements,
  joueurs,
  actif,
}: {
  alliance: string
  ligue: number
  semaine: number
  p: ParametrageTrains
  classements: Classements
  joueurs: { uid: string; nom: string }[]
  actif: boolean
}) {
  const ctx = useCtx()
  const cases: Record<string, CaseTrain> = p.cases
  const horaires = p.horaires
  const [pinceau, setPinceau] = useState<TypeClassement>('vs')
  const [menu, setMenu] = useState(false)
  const alerte = useAlerteVs(p, classements)
  const [voirAlerte, setVoirAlerte] = useState(false)
  const [choix, setChoix] = useState<{ cle: string; quoi: string } | null>(null)
  const fermeChoix = useCallback(() => setChoix(null), [])
  const posees = Object.keys(cases).length
  const iso = isoDeLigue(ligue + 1, semaine)

  const applique = (cle: string) => {
    const m = MODELES_FLOTTE.find((x) => x.cle === cle)
    setMenu(false)
    if (!m) return
    if (posees === 0 || window.confirm(t('trainadm.confirme-modele', { modele: m.libelle, n: posees })))
      fixeCases(alliance, ligue, m.cases())
  }

  return (
    <>
      <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ fontSize: 13, color: 'var(--mu)', fontWeight: 600 }}>{t('trainadm.classement-a-poser')}</div>
        <Seg<TypeClassement>
          label={t('trainadm.classement-a-poser')}
          taille={14}
          couleur={info(pinceau).couleur}
          options={TYPES.map((x): [TypeClassement, string] => [x.cle, x.lib])}
          valeur={pinceau}
          surChoix={setPinceau}
        />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative' }}>
            <button type="button" className="bouton-doux" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
              {t('trainadm.appliquer-modele')}
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ color: 'var(--mu)' }}>
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            {menu && (
              <>
                <button
                  type="button"
                  aria-label={t('trainadm.fermer-menu')}
                  onClick={() => setMenu(false)}
                  style={{ position: 'fixed', inset: 0, zIndex: 20, width: '100%', background: 'transparent', cursor: 'default' }}
                />
                <div role="menu" className="modele-menu">
                  {MODELES_FLOTTE.map((m) => (
                    <button key={m.cle} type="button" role="menuitem" onClick={() => applique(m.cle)}>
                      {m.libelle}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          <span className="chip mono" style={{ background: 'rgba(255,255,255,.08)', height: 30 }}>
            {t('trainadm.cases-posees', { n: nombre(posees), max: CASES_MAX })}
          </span>
        </div>
        <div style={{ fontSize: 13, color: 'var(--mu)', lineHeight: 1.5 }}>
          {t('trainadm.aide-pinceau-mobile', { type: info(pinceau).lib })}
        </div>
      </div>
      <div className="pa-ligne" style={{ padding: '2px 4px', fontSize: 14, color: 'var(--mu)' }}>
        <span>
          <b className="disp" style={{ color: 'var(--tx)', fontSize: 16 }}>
            {libelleLigue(iso)}
          </b>{' '}
          · {datesCourtes(iso)}
        </span>
        {alerte.message && <PastilleAlerte ouvert={voirAlerte} surBascule={() => setVoirAlerte(!voirAlerte)} />}
        {alerte.message && voirAlerte && (
          <div className="pa-message" role="status">
            {alerte.message}
          </div>
        )}
      </div>
      <div className="lst">
        {JOURS_FLOTTE.map((_, j) => (
          <div key={`${j}|${ctx.ep}`} className="row" style={{ padding: 14, ...entree(actif, ctx.ep, j * 45) }}>
            <div className="disp" style={{ fontWeight: 600, fontSize: 18 }}>
              {majuscule(nomDuJour(j))}
            </div>
            <div className="deux deux-perso">
              {Array.from({ length: HORAIRES_FLOTTE }, (_, h) =>
                ROLES.map((r) => {
                  const cle = cleCase(semaine, j, h, r.cle)
                  const c = cases[cle]
                  const role = `${horaireLocal(horaires[h] ?? '') || `H${h + 1}`} · ${r.libelle.toUpperCase()}`
                  if (!c)
                    return (
                      <div key={cle} className="cellule" style={{ background: 'rgba(255,255,255,.05)' }}>
                        <div className="cellule-role">{role}</div>
                        <button type="button" className="cellule-vide" onClick={() => fixeCase(alliance, ligue, cle, pinceau === 'jeu' ? caseJeu(null) : { type: pinceau, rang: null })}>
                          + {info(pinceau).lib}
                        </button>
                      </div>
                    )
                  const x = info(c.type)
                  const quoi = `${majuscule(nomDuJour(j))} · ${role}`
                  return (
                    <div
                      key={cle}
                      className="cellule"
                      style={{ background: `color-mix(in srgb,${x.couleur} 11%,transparent)`, boxShadow: `inset 3px 0 0 ${x.couleur}`, ...(alerte.cles.has(cle) ? CONTOUR_ALERTE : {}) }}
                    >
                      <div className="cellule-role">{role}</div>
                      <div className="cellule-saisie">
                        <button
                          type="button"
                          className="lblb"
                          style={{ color: x.couleur }}
                          aria-label={t('trainadm.poser')}
                          onClick={() => c.type !== pinceau && fixeCase(alliance, ligue, cle, pinceau === 'jeu' ? caseJeu(null) : changeCase(c, pinceau, c.rang))}
                        >
                          {c.type === 'jeu' ? x.lib : `${x.lib} #`}
                        </button>
                        {c.type === 'jeu' ? (
                          <button type="button" className={`pj${c.uid ? ' on' : ''}`} aria-label={t('trainadm.choisir-joueur-de', { quoi })} onClick={() => setChoix({ cle, quoi })}>
                            <span dir="auto">{c.nom ?? (c.rang !== null ? `#${c.rang}` : '＋')}</span>
                          </button>
                        ) : (
                          <input
                            className="rk"
                            type="text"
                            inputMode="numeric"
                            value={c.rang ?? ''}
                            aria-label={t('trainadm.rang-de', { type: x.lib, jour: nomDuJour(j), role })}
                            onChange={(e) => {
                              const v = e.target.value.replace(/\D/g, '').slice(0, 3)
                              const n = Number(v)
                              fixeCase(alliance, ligue, cle, changeCase(c, c.type as Exclude<TypeClassement, 'jeu'>, v && n > 0 ? n : null))
                            }}
                          />
                        )}
                        <button type="button" className="xb" aria-label={t('trainadm.effacer-case')} onClick={() => fixeCase(alliance, ligue, cle, null)}>
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
                            <path d="M6 6l12 12M18 6 6 18" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  )
                }),
              )}
            </div>
          </div>
        ))}
      </div>
      {choix && (
        <ChoixJoueur
          titre={t('trainadm.choisir-joueur')}
          sous={choix.quoi}
          membres={joueurs}
          choisi={cases[choix.cle]?.uid}
          surChoix={(jr) => fixeCase(alliance, ligue, choix.cle, caseJeu(jr))}
          surFerme={fermeChoix}
        />
      )}
    </>
  )
}
