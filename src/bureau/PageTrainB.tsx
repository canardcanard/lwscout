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
  changeCase,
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
import { ForceJoueur } from '../ui/ForceJoueur'
import { BoutonCaptureTrains } from '../ui/BoutonCaptureTrains'
import { CONTOUR_ALERTE, PastilleAlerte, useAlerteVs } from '../ui/PastilleAlerte'
import { horaireLocal } from '../data/evenements'

type Sous = 'attribution' | 'membres' | 'perso' | 'vs'
type Semaines = ReturnType<typeof useSemainesVs>['donnees']

export function PageTrainB() {
  const ctx = useCtx()
  const { admin } = useAcces()
  const vsFlux = useSemainesVs()
  // Toute la page lit la ligue PRÉCÉDENTE de celle choisie (demande d'Anthony du
  // 2026-12-20) : les trains de S40 se tirent des classements, du Vs et des membres de S39.
  // La ligue suivante (S41) se choisit dans le sélecteur de ligue, en prévisualisation.
  const ligueR = ctx.ligue - 1
  const semaineF = ctx.semaine
  const semainesVs = useMemo(() => vsFlux.donnees.filter((s) => cleAlliance(s) === ctx.cle), [vsFlux.donnees, ctx.cle])
  const [choix, setSous] = useState<Sous>('attribution')
  // Un membre sans droit d'administrer n'a que l'Attribution (demande d'Anthony du
  // 2026-12-20) : les autres onglets n'existent pas pour lui, et sans autre choix, pas de
  // sélecteur d'onglets du tout.
  const sous: Sous = admin ? choix : 'attribution'
  const [epLocal, setEpLocal] = useState(0)
  const ep = ctx.ep + epLocal
  const pret = Boolean(ctx.alliance) && ctx.ligue > 1

  if (!pret) return <VideSemaineB chargement={vsFlux.statut === 'chargement'} />

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {admin && (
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
        <Sauvegarde alliance={ctx.cle} ligue={ligueR} semaines={semainesVs} />
      </div>
      )}
      {sous === 'attribution' ? (
        <Attribution alliance={ctx.cle} ligue={ligueR} semaine={semaineF} semainesVs={semainesVs} ep={ep} />
      ) : sous === 'vs' ? (
        <TrainVsB alliance={ctx.cle} ligue={ligueR} iso={isoDeLigue(ligueR, semaineF)} semainesVs={semainesVs} ep={ep} />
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

export function Sauvegarde({ alliance, ligue, semaines }: { alliance: string; ligue: number; semaines: Semaines }) {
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
        {enCours ? t('train.enregistrement') : t('train.enregistrer')}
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
        const nom = horaireLocal(horaires[h] ?? '') || t('bureau.horaire', { n: h + 1 })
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
  const { classements, membres } = useClassements(alliance, ligue, semainesVs)
  const joueurs = useMemo(() => {
    const dehors = new Set(dossier.ineligibles ?? [])
    return membres.filter((m) => !dehors.has(m.uid))
  }, [membres, dossier.ineligibles])
  const [choix, setChoix] = useState<{ cle: string; quoi: string } | null>(null)
  const fermeChoix = useCallback(() => setChoix(null), [])
  const s = semaine
  const iso = isoDeLigue(ligue + 1, s)
  const aujourdhui = jourDeJeu(ctx.maintenant)
  const nomAlliance = ctx.alliance ? `[${ctx.alliance.tag}] ${ctx.alliance.nom}` : alliance

  if (Object.keys(p.cases).length === 0)
    return (
      <div className="card" style={{ padding: '56px 32px', textAlign: 'center' }}>
        <div className="disp" style={{ fontSize: 20, fontWeight: 600 }}>
          {t('flotte.aucune-case')}
        </div>
        <div style={{ marginTop: 8, color: 'var(--mu)', fontSize: 15 }}>{admin ? t('flotte.aucune-case-quoi', { ligue }) : t('trainadm.pas-prepare')}</div>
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

  const nomHoraire = (h: number) => horaireLocal(p.horaires[h] ?? '') || t('bureau.horaire', { n: h + 1 })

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
        <span style={{ flex: 1 }} />
        <BoutonCaptureTrains alliance={nomAlliance} iso={iso} semaine={s} p={p} classements={classements} />
      </div>
      {admin && <div className="force-aide" style={{ marginTop: -6 }}>{t('force.aide')}</div>}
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
                    const cle = cleCase(s, j, h, r.cle)
                    const c = p.cases[cle]
                    const a = c ? attribue(c, classements) : null
                    const force = a?.etat === 'joueur' && a.force === true
                    const contenu = (
                      <>
                        <span className="role" style={{ fontSize: 11, color: 'var(--mu)', fontWeight: 600, letterSpacing: '.04em' }}>
                          {t(`role.${r.cle}` as Cle)}
                        </span>
                        <span className="mono" style={{ fontSize: 11, fontWeight: 600, color: c ? info(c.type).couleur : 'var(--mu)', letterSpacing: '.04em' }}>
                          {c ? `${libType(c.type).toUpperCase()}${c.rang !== null ? ` #${c.rang}` : ''}` : '—'}
                          {force && <span className="force-tag">{t('force.choisi')}</span>}
                        </span>
                        <span dir="auto" style={{ fontWeight: 600, fontSize: 15, ...(a && a.etat !== 'joueur' ? { color: 'var(--mu)' } : {}) }}>
                          {c && a ? dit(a, c) : t('mobile.non-attribue')}
                        </span>
                      </>
                    )
                    const style = { background: c ? fond(c.type) : 'rgba(255,255,255,.04)', ...(force ? { boxShadow: 'inset 0 0 0 1.5px var(--ac)' } : {}) }
                    if (!admin)
                      return (
                        <div key={r.cle} className="slot" style={style}>
                          {contenu}
                        </div>
                      )
                    const quoi = `${majuscule(nomDuJour(j))} · ${nomHoraire(h)} · ${t(`role.${r.cle}` as Cle)}`
                    return (
                      <button key={r.cle} type="button" className="slot slot-force" style={style} title={t('force.toucher')} aria-label={t('force.choisir-de', { quoi })} onClick={() => setChoix({ cle, quoi })}>
                        {contenu}
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          )
        })}
      </div>
      {choix && <ForceJoueur alliance={alliance} ligue={ligue} cle={choix.cle} quoi={choix.quoi} c={p.cases[choix.cle]} joueurs={joueurs} surFerme={fermeChoix} />}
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
          {t('trainadm.aucun-membre')}
        </div>
        <div style={{ marginTop: 8, color: 'var(--mu)', fontSize: 15 }}>{t('trainadm.aucun-membre-quoi', { ligue })}</div>
      </Carte>
    )

  return (
    <Carte>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between' }}>
        <RechercheB valeur={q} surSaisie={setQ} libelle={t('trainadm.rechercher-membre')} max={360} />
        <div style={{ fontSize: 14, color: 'var(--mu)' }}>
          <b className="mono" style={{ color: 'var(--ac)', fontSize: 18 }}>
            {nombre(eligibles)}
          </b>{' '}
          {t('trainadm.eligibles-sur', { n: nombre(membres.length) })}
        </div>
      </div>
      <p style={{ margin: '14px 0 0', fontSize: 14, color: 'var(--mu)', lineHeight: 1.5 }}>
        {t('trainadm.touchez-membre')}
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
                    {t('trainadm.hors-vs', { jours: o.jours.join(', ') })}
                  </span>
                )}
              </span>
            </button>
          )
        })}
      </div>
      {visibles.length === 0 && (
        <div style={{ padding: '32px 0', textAlign: 'center', color: 'var(--mu)', fontSize: 15 }}>{t('trainadm.aucun-correspond', { q })}</div>
      )}
      <div style={{ marginTop: 16, fontSize: 13, color: 'var(--mu)' }}>
        {t('trainadm.membres-alpha', { n: nombre(membres.length) })}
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
    if (posees === 0 || window.confirm(t('trainadm.confirme-modele', { modele: m.libelle, n: posees })))
      fixeCases(alliance, ligue, m.cases())
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, ...apparait(0) }}>
      <div className={`card${menu ? ' menu-ouvert' : ''}`} style={{ padding: '16px 20px', display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
        <SegB<TypeClassement>
          label={t('trainadm.classement-a-poser')}
          largeur="min(100%,380px)"
          couleur={info(pinceau).couleur}
          options={TYPES.map((x): [TypeClassement, string] => [x.cle, x.lib])}
          valeur={pinceau}
          surChoix={setPinceau}
        />
        <div style={{ position: 'relative' }}>
          <button type="button" className="al-btn" style={{ padding: '0 14px' }} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            {t('trainadm.appliquer-modele')}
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
          {t('trainadm.aide-pinceau', { type: info(pinceau).lib })}
        </span>
        <span className="chip mono" style={{ background: 'rgba(255,255,255,.08)', height: 30 }}>
          {t('trainadm.cases-posees', { n: nombre(posees), max: CASES_MAX })}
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
                  const role = `${horaireLocal(p.horaires[h] ?? '') || t('bureau.horaire', { n: h + 1 })} · ${r.libelle}`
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
                      title={alerte.cles.has(cle) ? t('trainadm.personne-rang', { rang: c.rang ?? '' }) : undefined}
                    >
                      <span className="role" style={{ fontSize: 11, color: 'var(--mu)', fontWeight: 600 }}>
                        {role}
                      </span>
                      <button
                        type="button"
                        className="lblb"
                        title={t('trainadm.poser')}
                        style={{ color: x.couleur }}
                        onClick={() => c.type !== pinceau && fixeCase(alliance, ligue, cle, pinceau === 'jeu' ? caseJeu(null) : changeCase(c, pinceau, c.rang))}
                      >
                        {c.type === 'jeu' ? x.lib : `${x.lib} #`}
                      </button>
                      {c.type === 'jeu' ? (
                        <button type="button" className={`pj${c.uid ? ' on' : ''}`} aria-label={t('trainadm.choisir-joueur-de', { quoi })} title={c.nom ?? t('trainadm.choisir-joueur')} onClick={() => setChoix({ cle, quoi })}>
                          <span dir="auto">{c.nom ?? (c.rang !== null ? `#${c.rang}` : t('trainadm.choisir'))}</span>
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
                      <button type="button" className="xb" aria-label={t('trainadm.effacer-case')} title={t('trainadm.effacer-case')} onClick={() => fixeCase(alliance, ligue, cle, null)}>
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
          titre={t('trainadm.choisir-joueur')}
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
