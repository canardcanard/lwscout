/**
 * Train sur ordinateur — l'Attribution (qui conduit, qui est VIP), les Membres éligibles et
 * la Personnalisation des cases, en grilles jour × horaire × rôle.
 *
 * Même règle que le téléphone : la flotte de la ligue CHOISIE se lit dans les classements
 * de la ligue précédente. Membres et Personnalisation restent réservés à l'administration.
 */

import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { PorteAdmin, useAcces } from '../acces/Acces'
import {
  CASES_MAX,
  HORAIRES_FLOTTE,
  JOURS_FLOTTE,
  MODELES_FLOTTE,
  ROLES,
  attribue,
  caseJeu,
  cleCase,
  parametrageVide,
  type CaseTrain,
  type TypeClassement,
} from '../data/flotte'
import { nombre } from '../data/format'
import { useSemainesVs } from '../data/hooks'
import { isoDeLigue, libelleLigue } from '../data/ligue'
import { jourDeJeu } from '../data/membres'
import { cleAlliance } from '../data/vs'
import { majuscule, nomDuJour, t, type Cle } from '../i18n'
import { dateDuJour, datesCourtes, plie } from '../mobile/briques'
import { dit, fond, info, libType, TYPES, useEnregistreTrain } from '../mobile/PageTrain'
import { useCtx } from '../mobile/selection'
import { basculeEligible, fixeCase, fixeCases, useDossier } from '../reglages/train'
import { useClassements } from '../vues/OngletFlotte'
import { apparait, entreeB, RechercheB, SegB } from './briques'
import { VideSemaineB } from './VideSemaineB'
import { TrainVsB } from './TrainVsB'
import { TitreHoraire } from '../ui/TitreHoraire'
import { ChoixJoueur } from '../ui/ChoixJoueur'
import { CONTOUR_ALERTE, PastilleAlerte, useAlerteVs } from '../ui/PastilleAlerte'

type Sous = 'attribution' | 'membres' | 'perso' | 'vs'
type Semaines = ReturnType<typeof useSemainesVs>['donnees']

export function PageTrainB() {
  const ctx = useCtx()
  const { admin } = useAcces()
  const vsFlux = useSemainesVs()
  // « Ligue suivante » (R4/R5, demande d'Anthony du 2026-12-20) : 0 = la ligue choisie, à la
  // semaine en cours (le défaut) ; 1 à 4 = la semaine N de la ligue suivante, dont la flotte se
  // lit dans les classements de la ligue choisie.
  const [vue, setVue] = useState(0)
  const suivante = admin && vue > 0
  const ligueR = suivante ? ctx.ligue : ctx.ligue - 1
  const semaineF = suivante ? vue : ctx.semaine
  const semainesVs = useMemo(() => vsFlux.donnees.filter((s) => cleAlliance(s) === ctx.cle), [vsFlux.donnees, ctx.cle])
  const [sous, setSous] = useState<Sous>('attribution')
  const [epLocal, setEpLocal] = useState(0)
  const ep = ctx.ep + epLocal
  const pret = Boolean(ctx.alliance) && ctx.ligue > 1

  if (!pret) return <VideSemaineB chargement={vsFlux.statut === 'chargement'} />

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', ...apparait(0) }}>
        <SegB<Sous>
          label={t('page.train')}
          role="tablist"
          largeur="min(100%,620px)"
          options={[
            ['attribution', t('mobile.attribution')],
            ['membres', t('flotte.membres')],
            ['perso', t('mobile.personnalisation')],
            ['vs', 'Vs'],
          ]}
          valeur={sous}
          surChoix={(s) => {
            setSous(s)
            setEpLocal((e) => e + 1)
          }}
        />
        {admin && <Sauvegarde alliance={ctx.cle} ligue={sous === 'vs' ? ctx.ligue : ligueR} semaines={semainesVs} />}
      </div>
      {admin && sous !== 'vs' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', ...apparait(0) }}>
          <SegB<number>
            label="Ligue affichée"
            largeur="min(100%,620px)"
            options={[
              [0, `S${ctx.ligue} · Sem. ${ctx.semaine}`],
              ...[1, 2, 3, 4].map((n): [number, string] => [n, `S${ctx.ligue + 1} · Sem. ${n}`]),
            ]}
            valeur={suivante ? vue : 0}
            surChoix={(v) => {
              setVue(v)
              setEpLocal((e) => e + 1)
            }}
          />
          {suivante && <span style={{ fontSize: 13, color: 'var(--am)' }}>Ligue suivante, visible des R4/R5 seulement</span>}
        </div>
      )}
      {sous === 'attribution' ? (
        <Attribution alliance={ctx.cle} ligue={ligueR} semaine={semaineF} semainesVs={semainesVs} ep={ep} />
      ) : sous === 'vs' ? (
        <TrainVsB alliance={ctx.cle} semainesVs={semainesVs} ep={ep} />
      ) : sous === 'membres' ? (
        <PorteAdmin quoi={t('admin.quoi-eligibilite')}>
          <Membres alliance={ctx.cle} ligue={ligueR} semainesVs={semainesVs} ep={ep} />
        </PorteAdmin>
      ) : (
        <PorteAdmin quoi={t('admin.quoi-parametrage')}>
          <Perso alliance={ctx.cle} ligue={ligueR} semaine={semaineF} semainesVs={semainesVs} ep={ep} />
        </PorteAdmin>
      )}
    </section>
  )
}

function Sauvegarde({ alliance, ligue, semaines }: { alliance: string; ligue: number; semaines: Semaines }) {
  const ctx = useCtx()
  const { statut, sale, occupe, enCours, valide, libelle } = useEnregistreTrain(alliance, ligue, semaines, ctx.maintenant)
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      {statut.etat === 'erreur' && <span style={{ color: '#ff7a7a', fontSize: 13 }}>{statut.message}</span>}
      <span
        className="chip"
        style={{
          background: sale ? 'rgba(255,200,87,.16)' : 'color-mix(in srgb,var(--ac) 16%,transparent)',
          color: sale ? 'var(--am)' : 'var(--ac)',
          height: 30,
          transition: 'background .4s,color .4s',
        }}
      >
        {libelle}
      </span>
      <button type="button" className="savebtn" disabled={!sale || occupe} onClick={() => void valide()}>
        {enCours && <span className="spin" />}
        {enCours ? 'Enregistrement' : 'Enregistrer'}
      </button>
    </div>
  )
}

/** L'en-tête de la grille : « Horaire 1 », « Horaire 2 », puis les rôles. */
function TeteGrille({ horaires, puce }: { horaires: string[]; puce?: boolean }) {
  const role = (r: string, k: string) => (
    <span key={k} style={{ fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--mu)', fontWeight: 600, paddingLeft: 4 }}>
      {r}
    </span>
  )
  return (
    <div className="trg trh" style={{ alignItems: 'end', padding: '10px 0 8px' }}>
      <span />
      {Array.from({ length: HORAIRES_FLOTTE }, (_, h) => {
        const nom = horaires[h] || t('bureau.horaire', { n: h + 1 })
        return (
          <span key={h} style={{ gridColumn: 'span 2', textAlign: 'center', ...(puce ? {} : { fontFamily: "'LW Grotesk'", fontWeight: 600, fontSize: 15 }) }}>
            {puce ? (
              <span className="chip" style={{ background: 'rgba(255,255,255,.07)', color: 'var(--mu)' }}>
                {nom}
              </span>
            ) : (
              nom
            )}
          </span>
        )
      })}
      <span />
      {Array.from({ length: HORAIRES_FLOTTE }, (_, h) => ROLES.map((r) => role(t(`role.${r.cle}` as Cle), `${h}${r.cle}`))).flat()}
    </div>
  )
}

/**
 * L'ATTRIBUTION — UNE CARTE PAR JOUR (demande d'Anthony, 2026-12-20 : « sépare mieux les jours
 * et les horaires »). Au-dessus des cartes, les deux titres d'horaire, renommables au crayon
 * (ils appartiennent à l'alliance, pas à la ligue) ; dans chaque carte, les deux horaires
 * sont deux blocs nettement écartés, séparés d'un filet.
 */
function Attribution({ alliance, ligue, semaine, semainesVs, ep }: { alliance: string; ligue: number; semaine: number; semainesVs: Semaines; ep: number }) {
  const ctx = useCtx()
  const { admin } = useAcces()
  const dossier = useDossier(alliance, ligue)
  const p = dossier.trains ?? parametrageVide()
  const { classements } = useClassements(alliance, ligue, semainesVs)
  const s = semaine
  const iso = isoDeLigue(ligue + 1, s)
  const aujourdhui = jourDeJeu(ctx.maintenant)

  if (Object.keys(p.cases).length === 0)
    return (
      <div className="card" style={{ padding: '56px 32px', textAlign: 'center' }}>
        <div className="disp" style={{ fontSize: 20, fontWeight: 600 }}>
          {t('flotte.aucune-case')}
        </div>
        <div style={{ marginTop: 8, color: 'var(--mu)', fontSize: 15 }}>{t('flotte.aucune-case-quoi', { ligue })}</div>
      </div>
    )

  const types = TYPES.map((x) => ({
    ...x,
    jours: JOURS_FLOTTE.map((_, j) => j).filter((j) =>
      [0, 1].some((h) => ROLES.some((r) => p.cases[cleCase(s, j, h, r.cle)]?.type === x.cle)),
    ),
  }))
    .filter((x) => x.jours.length > 0)
    .sort((a, b) => b.jours.length - a.jours.length)

  const nomHoraire = (h: number) => p.horaires[h] || t('bureau.horaire', { n: h + 1 })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, ...apparait(0) }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        {types.map((x, n) => (
          <span key={x.cle} className="chip" style={{ background: fond(x.cle), color: x.couleur }}>
            {libType(x.cle).toUpperCase() === 'VS' ? 'VS' : libType(x.cle)}
            {n > 0 && x.jours.length < 7 && ` (${x.jours.map((j) => nomDuJour(j)).join(', ')})`}
          </span>
        ))}
        <span style={{ fontSize: 13, color: 'var(--mu)' }}>{t('bureau.flotte-de', { l: ligue + 1, r: ligue })}</span>
      </div>
      <div className="jrs">
        <div className="jrh">
          <span className="jrh-vide" />
          {Array.from({ length: HORAIRES_FLOTTE }, (_, h) => (
            <div key={h} className="hg hg-tete">
              <TitreHoraire
                className="hg-titre disp"
                alliance={alliance}
                ligue={ligue}
                horaire={h}
                libelle={p.horaires[h] ?? ''}
                defaut={t('bureau.horaire', { n: h + 1 })}
                modifiable={admin}
              />
              {ROLES.map((r) => (
                <span key={r.cle} className="hg-role">
                  {t(`role.${r.cle}` as Cle)}
                </span>
              ))}
            </div>
          ))}
        </div>
        {JOURS_FLOTTE.map((_, j) => {
          const auj = iso === aujourdhui.semaineIso && String(j + 1) === aujourdhui.jour
          return (
            <div key={`${j}|${ep}`} className={`card jr${auj ? ' auj' : ''}`} style={entreeB(ep, j * 55)}>
              <div className="jr-jour">
                <span className="disp" style={{ fontWeight: 600, fontSize: 17 }}>
                  {majuscule(nomDuJour(j))}
                </span>
                <span style={{ fontSize: 12, color: auj ? 'var(--ac)' : 'var(--mu)' }}>{auj ? t('mobile.aujourdhui') : dateDuJour(iso, j)}</span>
              </div>
              {Array.from({ length: HORAIRES_FLOTTE }, (_, h) => (
                <div key={h} className="hg">
                  <span className="hg-titre-court">{nomHoraire(h)}</span>
                  {ROLES.map((r) => {
                    const c = p.cases[cleCase(s, j, h, r.cle)]
                    const a = c ? attribue(c, classements) : null
                    return (
                      <div key={r.cle} className="slot" style={{ background: c ? fond(c.type) : 'rgba(255,255,255,.04)' }}>
                        <span className="role" style={{ fontSize: 11, color: 'var(--mu)', fontWeight: 600, letterSpacing: '.04em' }}>
                          {t(`role.${r.cle}` as Cle)}
                        </span>
                        <span className="mono" style={{ fontSize: 11, fontWeight: 600, color: c ? info(c.type).couleur : 'var(--mu)', letterSpacing: '.04em' }}>
                          {c ? `${libType(c.type).toUpperCase()}${c.rang !== null ? ` #${c.rang}` : ''}` : '—'}
                        </span>
                        <span dir="auto" style={{ fontWeight: 600, fontSize: 15, ...(a && a.etat !== 'joueur' ? { color: 'var(--mu)' } : {}) }}>
                          {c && a ? dit(a, c) : t('mobile.non-attribue')}
                        </span>
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Membres({ alliance, ligue, semainesVs, ep }: { alliance: string; ligue: number; semainesVs: Semaines; ep: number }) {
  const dossier = useDossier(alliance, ligue)
  const { exclus, membres } = useClassements(alliance, ligue, semainesVs)
  const [q, setQ] = useState('')
  const dehors = useMemo(() => new Set(dossier.ineligibles ?? []), [dossier.ineligibles])
  const objectif = useMemo(() => new Map(exclus.map((x) => [x.uid, x])), [exclus])
  const f = plie(q.trim())
  const tries = useMemo(() => [...membres].sort((a, b) => a.nom.localeCompare(b.nom)), [membres])
  const visibles = f ? tries.filter((m) => plie(m.nom).includes(f)) : tries
  const eligibles = membres.filter((m) => !dehors.has(m.uid)).length

  if (membres.length === 0)
    return (
      <Carte>
        <div className="disp" style={{ fontSize: 20, fontWeight: 600 }}>
          Aucun membre
        </div>
        <div style={{ marginTop: 8, color: 'var(--mu)', fontSize: 15 }}>Aucun classement de la ligue S{ligue} ne connaît encore de joueur pour cette alliance.</div>
      </Carte>
    )

  return (
    <Carte>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between' }}>
        <RechercheB valeur={q} surSaisie={setQ} libelle="Rechercher un membre" max={360} />
        <div style={{ fontSize: 14, color: 'var(--mu)' }}>
          <b className="mono" style={{ color: 'var(--ac)', fontSize: 18 }}>
            {nombre(eligibles)}
          </b>{' '}
          éligibles sur {nombre(membres.length)}
        </div>
      </div>
      <p style={{ margin: '14px 0 0', fontSize: 14, color: 'var(--mu)', lineHeight: 1.5 }}>
        Touchez un membre pour le décocher : il sort de tous les classements de la flotte.
      </p>
      <div style={{ marginTop: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(240px,100%),1fr))', gap: 10 }}>
        {visibles.map((m, k) => {
          const on = !dehors.has(m.uid)
          const o = objectif.get(m.uid)
          return (
            <button
              key={`${m.uid}|${ep}`}
              type="button"
              className={`mchip${on ? ' on' : ' off'}`}
              aria-pressed={on}
              style={entreeB(ep, Math.min(k, 40) * 16)}
              onClick={() => basculeEligible(alliance, ligue, m.uid)}
            >
              <span className="tick">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12l5 5L20 7" />
                </svg>
              </span>
              <span style={{ minWidth: 0 }}>
                <span dir="auto" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {m.nom}
                </span>
                {on && o && (
                  <span style={{ display: 'block', fontSize: 12, color: 'var(--am)', fontWeight: 500 }}>
                    Hors du classement VS (objectif : {o.jours.join(', ')})
                  </span>
                )}
              </span>
            </button>
          )
        })}
      </div>
      {visibles.length === 0 && (
        <div style={{ padding: '32px 0', textAlign: 'center', color: 'var(--mu)', fontSize: 15 }}>Aucun membre ne correspond à « {q} ».</div>
      )}
      <div style={{ marginTop: 16, fontSize: 13, color: 'var(--mu)' }}>
        {nombre(membres.length)} membres, par ordre alphabétique
      </div>
    </Carte>
  )
}

function Carte({ children }: { children: ReactNode }) {
  return (
    <div className="card" style={{ padding: '20px 24px', ...apparait(0) }}>
      {children}
    </div>
  )
}

function Perso({ alliance, ligue, semaine, semainesVs, ep }: { alliance: string; ligue: number; semaine: number; semainesVs: Semaines; ep: number }) {
  const dossier = useDossier(alliance, ligue)
  const p = dossier.trains ?? parametrageVide()
  const cases: Record<string, CaseTrain> = p.cases
  const [pinceau, setPinceau] = useState<TypeClassement>('vs')
  const [menu, setMenu] = useState(false)
  const { classements, membres } = useClassements(alliance, ligue, semainesVs)
  const joueurs = useMemo(() => {
    const dehors = new Set(dossier.ineligibles ?? [])
    return membres.filter((m) => !dehors.has(m.uid))
  }, [membres, dossier.ineligibles])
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
    if (posees === 0 || window.confirm(`Appliquer « ${m.libelle} » remplace les ${posees} case(s) déjà posée(s). Continuer ?`))
      fixeCases(alliance, ligue, m.cases())
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, ...apparait(0) }}>
      <div className={`card${menu ? ' menu-ouvert' : ''}`} style={{ padding: '16px 20px', display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
        <SegB<TypeClassement>
          label="Classement à poser"
          largeur="min(100%,380px)"
          couleur={info(pinceau).couleur}
          options={TYPES.map((x): [TypeClassement, string] => [x.cle, x.lib])}
          valeur={pinceau}
          surChoix={setPinceau}
        />
        <div style={{ position: 'relative' }}>
          <button type="button" className="al-btn" style={{ padding: '0 14px' }} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            Appliquer un modèle
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ color: 'var(--mu)' }}>
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          {menu && (
            <>
              <button type="button" aria-label={t('mobile.fermer')} onClick={() => setMenu(false)} style={{ position: 'fixed', inset: 0, zIndex: 20, background: 'transparent', cursor: 'default' }} />
              <div role="menu" className="al-menu" style={{ left: 0, right: 'auto', top: 52, width: 240 }}>
                {MODELES_FLOTTE.map((m) => (
                  <button key={m.cle} type="button" role="menuitem" onClick={() => applique(m.cle)}>
                    {m.libelle}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <span style={{ flex: 1, minWidth: 240, fontSize: 13, color: 'var(--mu)', lineHeight: 1.5 }}>
          Touchez le type d’une case (« Vs # », « Dons # »…) pour lui donner le classement « {info(pinceau).lib} », puis saisissez le rang.
        </span>
        <span className="chip mono" style={{ background: 'rgba(255,255,255,.08)', height: 30 }}>
          {nombre(posees)} cases posées sur {CASES_MAX}
        </span>
      </div>
      <div className="card trc" style={{ padding: '12px 20px 20px' }}>
        <div className="pa-ligne" style={{ padding: '10px 0 4px', fontSize: 14, color: 'var(--mu)' }}>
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
        <TeteGrille horaires={p.horaires} puce />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {JOURS_FLOTTE.map((_, j) => (
            <div key={`${j}|${ep}`} className="trg" style={{ padding: 6, margin: '0 -6px', borderRadius: 16, ...entreeB(ep, j * 45) }}>
              <div className="dl" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', paddingLeft: 8 }}>
                <span className="disp" style={{ fontWeight: 600, fontSize: 16 }}>
                  {majuscule(nomDuJour(j))}
                </span>
              </div>
              {Array.from({ length: HORAIRES_FLOTTE }, (_, h) =>
                ROLES.map((r) => {
                  const cle = cleCase(semaine, j, h, r.cle)
                  const c = cases[cle]
                  const role = `${p.horaires[h] || t('bureau.horaire', { n: h + 1 })} · ${r.libelle}`
                  if (!c)
                    return (
                      <div key={cle} className="slot cell" style={{ background: 'rgba(255,255,255,.04)' }}>
                        <span className="role" style={{ fontSize: 11, color: 'var(--mu)', fontWeight: 600 }}>
                          {role}
                        </span>
                        <button type="button" className="lblb" style={{ color: 'var(--mu)' }} onClick={() => fixeCase(alliance, ligue, cle, pinceau === 'jeu' ? caseJeu(null) : { type: pinceau, rang: null })}>
                          + {info(pinceau).lib}
                        </button>
                      </div>
                    )
                  const x = info(c.type)
                  const quoi = `${majuscule(nomDuJour(j))} · ${role}`
                  return (
                    <div
                      key={cle}
                      className="slot cell"
                      style={{ background: `color-mix(in srgb,${x.couleur} 11%,transparent)`, boxShadow: `inset 3px 0 0 ${x.couleur}`, ...(alerte.cles.has(cle) ? CONTOUR_ALERTE : {}) }}
                      title={alerte.cles.has(cle) ? `Vs #${c.rang} : personne à ce rang` : undefined}
                    >
                      <span className="role" style={{ fontSize: 11, color: 'var(--mu)', fontWeight: 600 }}>
                        {role}
                      </span>
                      <button
                        type="button"
                        className="lblb"
                        title="Poser le classement choisi"
                        style={{ color: x.couleur }}
                        onClick={() => c.type !== pinceau && fixeCase(alliance, ligue, cle, pinceau === 'jeu' ? caseJeu(null) : { type: pinceau, rang: c.rang })}
                      >
                        {c.type === 'jeu' ? x.lib : `${x.lib} #`}
                      </button>
                      {c.type === 'jeu' ? (
                        <button type="button" className={`pj${c.uid ? ' on' : ''}`} aria-label={`Choisir le joueur, ${quoi}`} title={c.nom ?? 'Choisir un joueur'} onClick={() => setChoix({ cle, quoi })}>
                          <span dir="auto">{c.nom ?? (c.rang !== null ? `#${c.rang}` : 'Choisir')}</span>
                        </button>
                      ) : (
                        <input
                          className="rk"
                          type="text"
                          inputMode="numeric"
                          value={c.rang ?? ''}
                          aria-label={`Rang ${x.lib}, ${nomDuJour(j)}, ${role}`}
                          onChange={(e) => {
                            const v = e.target.value.replace(/\D/g, '').slice(0, 3)
                            const n = Number(v)
                            fixeCase(alliance, ligue, cle, { type: c.type, rang: v && n > 0 ? n : null })
                          }}
                        />
                      )}
                      <button type="button" className="xb" aria-label="Effacer la case" title="Effacer la case" onClick={() => fixeCase(alliance, ligue, cle, null)}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
                          <path d="M6 6l12 12M18 6 6 18" />
                        </svg>
                      </button>
                    </div>
                  )
                }),
              )}
            </div>
          ))}
        </div>
      </div>
      {choix && (
        <ChoixJoueur
          titre="Choisir un joueur"
          sous={choix.quoi}
          membres={joueurs}
          choisi={cases[choix.cle]?.uid}
          surChoix={(jr) => fixeCase(alliance, ligue, choix.cle, caseJeu(jr))}
          surFerme={fermeChoix}
        />
      )}
    </div>
  )
}
