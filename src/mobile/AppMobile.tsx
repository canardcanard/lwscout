/**
 * LA CONSOLE SUR TÉLÉPHONE — quatre pages qui glissent (VS, Dons, Puissance, Train), un
 * en-tête qui porte la sélection, une barre du bas, et un panneau qui monte pour choisir
 * l'alliance, la ligue et la semaine.
 *
 * Elle lit les MÊMES magasins que l'ordinateur (`useAllianceVs`, `choisisSemaine`) :
 * changer ici, c'est changer là-bas.
 */

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { PorteAlliance, useAcces, useAllianceAutorisee } from '../acces/Acces'
import { useHorloge, usePuissances, useSemainesDons, useSemainesVs } from '../data/hooks'
import { datesDe, isoDeLigue, ligueDe, liguesProposees, semaineOuverte, SEMAINES_PAR_LIGUE } from '../data/ligue'
import {
  allianceSuivieRetenue,
  alliancesDesDocs,
  cleAllianceDoc,
  jourDeJeu,
  libelleAllianceSuivie,
  semainePuissance,
  type AllianceSuivie,
} from '../data/membres'
import { t } from '../i18n'
import { useAllianceVs } from '../reglages/allianceVs'
import { choisisSemaine, useSemaineChoisie } from '../reglages/semaineLigue'
import { reduit, Seg } from './briques'
import { PageDons } from './PageDons'
import { PagePuissance } from './PagePuissance'
import { PageTrain } from './PageTrain'
import { PageVs } from './PageVs'
import './mobile.css'

export const PAGES_MOBILE = ['vs', 'dons', 'puissance', 'train'] as const
export type PageMobile = (typeof PAGES_MOBILE)[number]

const ICONES: Record<PageMobile, string> = {
  vs: 'M13 2 4 14h7l-1 8 9-12h-7z',
  dons: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z',
  puissance: 'M5 21V10M12 21V3M19 21v-7',
  train: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4',
}

/** Ce que toutes les pages partagent : qui, quelle semaine, et si elles sont à l'écran. */
export interface Contexte {
  alliance: AllianceSuivie | null
  cle: string
  /** La semaine ISO ouverte. */
  ouverte: string
  /** La semaine ISO en cours (jour de jeu). */
  courante: string
  ligue: number
  semaine: number
  maintenant: number
  page: PageMobile
  /** Change à chaque changement de page ou de sélection : rejoue les entrées. */
  ep: number
}

const Ctx = createContext<Contexte | null>(null)
export const useCtx = (): Contexte => useContext(Ctx)!

const pageDuHash = (): PageMobile => {
  const h = window.location.hash.replace('#', '')
  return (PAGES_MOBILE as readonly string[]).includes(h) ? (h as PageMobile) : 'vs'
}

export function AppMobile() {
  const maintenant = useHorloge(30_000)
  const vs = useSemainesVs()
  const dons = useSemainesDons()
  const puiss = usePuissances()
  const { choisie: memorisee, memorise } = useAllianceVs()
  const choisie = useSemaineChoisie()
  const autorisee = useAllianceAutorisee()
  const { acces, tout } = useAcces()
  const ouvert = acces.etat === 'membre' || tout
  const [page, setPage] = useState<PageMobile>(pageDuHash)
  const [feuille, setFeuille] = useState(false)
  const [ep, setEp] = useState(0)
  const racine = useRef<HTMLDivElement>(null)
  const pager = useRef<HTMLDivElement>(null)
  const index = useRef(PAGES_MOBILE.indexOf(page))

  const tous = useMemo(
    () => [
      ...vs.donnees,
      ...dons.donnees,
      ...puiss.donnees.map((p) => ({ ...p, semaineIso: semainePuissance(p) })),
    ],
    [vs.donnees, dons.donnees, puiss.donnees],
  )
  const alliances = useMemo(
    () => alliancesDesDocs(tous).filter((a) => autorisee(a.cle)),
    [tous, autorisee],
  )
  const alliance = allianceSuivieRetenue(alliances, memorisee)
  const cle = alliance?.cle ?? ''
  const semainesDe = useCallback(
    (c: string) => [...new Set(tous.filter((d) => cleAllianceDoc(d) === c).map((d) => d.semaineIso))].filter(Boolean),
    [tous],
  )
  const publiees = semainesDe(cle)
  const courante = jourDeJeu(maintenant).semaineIso
  const ouverte = semaineOuverte(choisie, publiees, courante)
  const ici = ligueDe(ouverte) ?? { ligue: 0, semaine: 1 }
  const ligues = liguesProposees([...tous.map((d) => d.semaineIso), courante, ouverte]).slice(0, 4)

  // L'entrée des lignes se rejoue quand la page ou la sélection change.
  const cleEp = `${page}|${cle}|${ouverte}`
  const dernierEp = useRef(cleEp)
  useEffect(() => {
    if (dernierEp.current !== cleEp) {
      dernierEp.current = cleEp
      setEp((e) => e + 1)
    }
  }, [cleEp])

  // La position des pages pilote la pastille du bas et l'effet de profondeur.
  const syncP = useCallback(() => {
    const pg = pager.current
    const r = racine.current
    if (!pg || !r) return
    r.style.setProperty('--p', Math.max(0, Math.min(3, pg.scrollLeft / (pg.clientWidth || 1))).toFixed(3))
  }, [])

  useLayoutEffect(() => {
    const pg = pager.current
    if (pg) pg.scrollLeft = index.current * pg.clientWidth
    syncP()
    const surTaille = () => {
      if (pager.current) pager.current.scrollLeft = index.current * pager.current.clientWidth
      syncP()
    }
    window.addEventListener('resize', surTaille)
    return () => window.removeEventListener('resize', surTaille)
  }, [syncP, ouvert])

  const surDefile = () => {
    syncP()
    const pg = pager.current
    if (!pg) return
    const i = Math.max(0, Math.min(3, Math.round(pg.scrollLeft / (pg.clientWidth || 1))))
    if (i !== index.current) {
      index.current = i
      setPage(PAGES_MOBILE[i])
      window.history.replaceState(null, '', `#${PAGES_MOBILE[i]}`)
    }
  }

  const va = (i: number) => {
    const pg = pager.current
    if (pg) pg.scrollTo({ left: i * pg.clientWidth, behavior: reduit() ? 'auto' : 'smooth' })
  }

  useEffect(() => {
    if (!feuille) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setFeuille(false)
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [feuille])

  const ctx: Contexte = {
    alliance,
    cle,
    ouverte,
    courante,
    ligue: ici.ligue,
    semaine: ici.semaine,
    maintenant,
    page,
    ep,
  }

  const ouvreLigue = (l: number) => {
    const dedans = semainesDe(cle).filter((i) => ligueDe(i)?.ligue === l).sort()
    choisisSemaine(dedans.pop() ?? isoDeLigue(l, 1))
  }

  const etiquette = [
    alliance?.tag || alliance?.nom || '—',
    ici.ligue ? `S${ici.ligue}` : '',
    t('contexte.sem', { n: ici.semaine }),
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <Ctx.Provider value={ctx}>
      <div className="lw" ref={racine}>
        <div className="fond" aria-hidden="true">
          <div className="blob b1" />
          <div className="blob b2" />
          <div className="blob b3" />
        </div>

        <header className="tete">
          <div className="m-marque">
            <div className="disp marque-nom">
              LW<span>SCOUT</span>
            </div>
            <span className="chip m-badge-live">
              <span className="dot" />
              LIVE
            </span>
          </div>
          <button type="button" className="ctx" aria-haspopup="dialog" onClick={() => setFeuille(true)}>
            <span className="ctx-trait" />
            {etiquette}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </header>

        {ouvert ? (
          <div className="pager scr" ref={pager} onScroll={surDefile}>
            {PAGES_MOBILE.map((p, i) => (
              <section
                key={p}
                className="pg"
                aria-label={t(`page.${p}`)}
                style={
                  {
                    '--d': `min(1,max(var(--p) - ${i},${i} - var(--p)))`,
                    '--hx': `calc(var(--p) - ${i})`,
                    ...(p === 'train' ? { display: 'flex', flexDirection: 'column', overflow: 'hidden' } : {}),
                  } as React.CSSProperties
                }
              >
                {p === 'vs' ? <PageVs /> : p === 'dons' ? <PageDons /> : p === 'puissance' ? <PagePuissance /> : <PageTrain />}
              </section>
            ))}
          </div>
        ) : (
          <div className="pager scr">
            <section className="pg">
              <div className="col porte-mobile">
                <PorteAlliance>{null}</PorteAlliance>
              </div>
            </section>
          </div>
        )}

        <nav className="bas" aria-label={t('app.pages')}>
          <span className="bas-pastille" aria-hidden="true">
            <span />
          </span>
          {PAGES_MOBILE.map((p, i) => (
            <button
              key={p}
              type="button"
              className={`tab${page === p ? ' on' : ''}`}
              aria-current={page === p ? 'page' : undefined}
              onClick={() => va(i)}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={ICONES[p]} />
              </svg>
              {t(`page.${p}`)}
            </button>
          ))}
        </nav>

        {feuille && (
          <div className="m-voile">
            <button type="button" className="m-voile-fond" aria-label={t('mobile.fermer')} onClick={() => setFeuille(false)} />
            <div className="feuille" role="dialog" aria-label={t('contexte.titre')}>
              <div className="poignee" aria-hidden="true" />
              <div className="feuille-titre">{t('contexte.titre')}</div>
              {alliances.length > 0 && (
                <>
                  <div className="rubrique">{t('commun.alliance')}</div>
                  <div className="pile" style={{ gap: 6 }}>
                    {alliances.map((a) => {
                      const on = a.cle === cle
                      const n = semainesDe(a.cle).length
                      return (
                        <button
                          key={a.cle}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          className="alliance-choix"
                          style={{
                            borderColor: on ? 'var(--ac)' : 'var(--ln)',
                            background: on ? 'rgba(255,255,255,.07)' : 'transparent',
                          }}
                          onClick={() => memorise(a.cle)}
                        >
                          <span>
                            {libelleAllianceSuivie(a)}
                            <small>{t('mobile.n-semaines', { n })}</small>
                          </span>
                          <span style={{ color: 'var(--ac)', fontSize: 18, opacity: on ? 1 : 0, transition: 'opacity .3s' }}>●</span>
                        </button>
                      )
                    })}
                  </div>
                </>
              )}
              <div className="ligue-semaine" style={{ gridTemplateColumns: `${Math.max(2, ligues.length) * 48}px 1fr` }}>
                <div>
                  <div className="rubrique">{t('ligue.ligue')}</div>
                  <Seg<number>
                    label={t('ligue.ligue')}
                    mono
                    options={ligues.map((l): [number, string] => [l, `S${l}`])}
                    valeur={ici.ligue}
                    surChoix={ouvreLigue}
                  />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="rubrique" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {t('mobile.semaine-dates', { dates: datesDe(ouverte) })}
                  </div>
                  <Seg<number>
                    label={t('ligue.semaine-de-la-ligue')}
                    options={Array.from({ length: SEMAINES_PAR_LIGUE }, (_, i): [number, string] => [i + 1, `S${i + 1}`])}
                    valeur={ici.semaine}
                    surChoix={(s) => choisisSemaine(isoDeLigue(ici.ligue, s))}
                  />
                </div>
              </div>
              <button type="button" className="termine" onClick={() => setFeuille(false)}>
                {t('contexte.termine')}
              </button>
            </div>
          </div>
        )}
      </div>
    </Ctx.Provider>
  )
}
