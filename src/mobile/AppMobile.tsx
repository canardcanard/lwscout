/**
 * LA CONSOLE SUR TÉLÉPHONE — quatre pages qui glissent (VS, Dons, Puissance, Train), un
 * en-tête qui porte la sélection, une barre du bas, et un panneau qui monte pour choisir
 * l'alliance, la ligue et la semaine.
 *
 * Elle lit les MÊMES magasins que l'ordinateur (`useAllianceVs`, `choisisSemaine`) :
 * changer ici, c'est changer là-bas.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { PorteAlliance, useAcces } from '../acces/Acces'
import { isoDeLigue } from '../data/ligue'
import { ligueApercu, useApercu } from '../reglages/apercuLigue'
import { PageAccueil } from '../accueil/PageAccueil'
import { useGlisserVertical } from '../accueil/geste'
import { t } from '../i18n'
import { reduit } from './briques'
import { NavHaut } from './NavHaut'
import { PageDons } from './PageDons'
import { PagePuissance } from './PagePuissance'
import { PageTrain } from './PageTrain'
import { PageVs } from './PageVs'
import { PageEvenementsMobile } from './PageEvenementsMobile'
import { Ctx, useSelection, type Contexte } from './selection'
import './mobile.css'

export { useCtx } from './selection'

export const PAGES_MOBILE = ['vs', 'dons', 'puissance', 'train', 'evenements'] as const
export type PageMobile = (typeof PAGES_MOBILE)[number]

/** L'agenda : un calendrier avec un point (le train garde le calendrier quadrillé). */
export const ICONE_EVENEMENTS = 'M8 2v4M16 2v4M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM3 10h18M12 15h.01'

/** Le train, comme sur la carte Train de l'accueil. */
export const ICONE_TRAIN =
  'M6 3h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM4 11h16M12 3v8M8 19l-2 3M16 19l2 3M8 15h.01M16 15h.01'

const ICONES: Record<PageMobile, string> = {
  vs: 'M13 2 4 14h7l-1 8 9-12h-7z',
  dons: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z',
  puissance: 'M5 21V10M12 21V3M19 21v-7',
  train: ICONE_TRAIN,
  evenements: ICONE_EVENEMENTS,
}

const ICONE_ACCUEIL = 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z'

const hashCourant = () => window.location.hash.replace('#', '')

const pageDuHash = (): PageMobile => {
  const h = hashCourant()
  return (PAGES_MOBILE as readonly string[]).includes(h) ? (h as PageMobile) : 'vs'
}

export function AppMobile() {
  const { maintenant, alliances, alliance, cle, semainesDe, courante, ouverte, ici, ligues, memorise, ouvert } =
    useSelection()
  const [page, setPage] = useState<PageMobile>(pageDuHash)
  const [totalLigue, setTotalLigue] = useState(false)
  // Train : la ligue de prévisualisation (R4/R5), comme sur ordinateur.
  const { admin } = useAcces()
  const apercu = useApercu()
  const avecApercu = page === 'train' && admin
  const ligueSuiv = ligueApercu(ligues, courante)
  const enApercu = avecApercu && apercu !== null
  const ligueVue = enApercu ? ligueSuiv : ici.ligue
  const semaineVue = enApercu ? apercu : ici.semaine
  const ouverteVue = enApercu ? isoDeLigue(ligueSuiv, apercu) : ouverte
  // L'accueil (`#accueil`) se pose PAR-DESSUS les pages : elles gardent leur position.
  // Une adresse vide ou inconnue est réécrite en `#accueil` par `App.tsx` SANS `hashchange` :
  // au premier rendu, tout ce qui n'est pas une des quatre pages vaut donc l'accueil.
  const [surAccueil, setSurAccueil] = useState(() => !(PAGES_MOBILE as readonly string[]).includes(hashCourant()))
  const [ep, setEp] = useState(0)
  const racine = useRef<HTMLDivElement>(null)
  const pager = useRef<HTMLDivElement>(null)
  const bas = useRef<HTMLElement>(null)
  const index = useRef(PAGES_MOBILE.indexOf(page))
  const surAccueilRef = useRef(surAccueil)
  surAccueilRef.current = surAccueil
  const finDefile = useRef(0)

  useEffect(() => {
    // Lu au tour suivant : l'ossature (`App.tsx`) a pu réécrire une adresse qu'elle ne sert pas.
    const surHash = () => window.setTimeout(lisHash, 0)
    const lisHash = () => {
      const h = hashCourant()
      setSurAccueil(h === 'accueil')
      const i = (PAGES_MOBILE as readonly string[]).indexOf(h)
      if (i >= 0 && i !== index.current) {
        index.current = i
        setPage(PAGES_MOBILE[i])
        const pg = pager.current
        if (pg) pg.scrollTo({ left: i * pg.clientWidth, behavior: 'auto' })
      }
    }
    window.addEventListener('hashchange', surHash)
    return () => window.removeEventListener('hashchange', surHash)
  }, [])

  // Les entrées (lignes, barres, chiffres) ne se rejouent QUE quand la SÉLECTION change —
  // jamais en passant d'une page à l'autre : glisser de VS à Dons doit rester un seul
  // mouvement, sans dix animations qui démarrent en même temps (retour d'Anthony,
  // 2026-12-20 : « aucune saccade, que de la fluidité »).
  const cleEp = `${cle}|${ouverteVue}|${totalLigue}`
  const dernierEp = useRef(cleEp)
  useEffect(() => {
    if (dernierEp.current !== cleEp) {
      dernierEp.current = cleEp
      setEp((e) => e + 1)
    }
  }, [cleEp])

  // La position des pages pilote la pastille du bas et le fondu des pages voisines.
  // ⚠️ On écrit sur QUATRE éléments seulement (la pastille et les pages), jamais une
  // variable sur la racine : une variable CSS héritée fait recalculer le style de TOUTE la
  // page à chaque image du glissement — c'était la saccade.
  const syncP = useCallback(() => {
    const pg = pager.current
    if (!pg) return
    const p = Math.max(0, Math.min(PAGES_MOBILE.length - 1, pg.scrollLeft / (pg.clientWidth || 1)))
    bas.current?.style.setProperty('--p', p.toFixed(3))
    const pages = pg.children
    for (let k = 0; k < pages.length; k++) {
      const contenu = pages[k].firstElementChild as HTMLElement | null
      if (contenu) contenu.style.opacity = (1 - Math.min(1, Math.abs(p - k)) * 0.5).toFixed(3)
    }
  }, [])

  useLayoutEffect(() => {
    syncP()
  }, [surAccueil, syncP])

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
    // Le décor animé du fond se met en pause pendant le glissement : une image de moins à
    // recomposer sous les flous de l'en-tête et de la barre du bas.
    racine.current?.classList.add('defile')
    window.clearTimeout(finDefile.current)
    finDefile.current = window.setTimeout(() => racine.current?.classList.remove('defile'), 160)
    const pg = pager.current
    if (!pg) return
    const i = Math.max(0, Math.min(PAGES_MOBILE.length - 1, Math.round(pg.scrollLeft / (pg.clientWidth || 1))))
    if (i !== index.current) {
      index.current = i
      setPage(PAGES_MOBILE[i])
      window.history.replaceState(null, '', `#${PAGES_MOBILE[i]}`)
    }
  }

  const va = (i: number) => {
    const pg = pager.current
    if (surAccueilRef.current) {
      // Depuis l'accueil : la page s'ouvre directement, sans traverser les autres.
      window.history.replaceState(null, '', `#${PAGES_MOBILE[i]}`)
      setSurAccueil(false)
      index.current = i
      setPage(PAGES_MOBILE[i])
      if (pg) pg.scrollTo({ left: i * pg.clientWidth, behavior: 'auto' })
      return
    }
    if (pg) pg.scrollTo({ left: i * pg.clientWidth, behavior: reduit() ? 'auto' : 'smooth' })
  }

  const versAccueil = () => {
    if (hashCourant() !== 'accueil') window.location.hash = 'accueil'
    setSurAccueil(true)
  }

  // Tout en haut d'une page de détail, glisser vers le bas ramène à l'accueil (accueil/geste.ts).
  useGlisserVertical(
    () => pager.current,
    ouvert,
    'bas',
    versAccueil,
    () => (pager.current?.children[index.current]?.firstElementChild as HTMLElement | null) ?? null,
    () => !surAccueilRef.current,
  )

  const ctx: Contexte = {
    alliance,
    cle,
    ouverte: ouverteVue,
    courante,
    ligue: ligueVue,
    semaine: semaineVue,
    maintenant,
    page,
    ep,
    totalLigue,
  }

  return (
    <Ctx.Provider value={ctx}>
      <div className={`lw${surAccueil ? ' sur-accueil' : ''}`} ref={racine}>
        <div className="fond" aria-hidden="true">
          <div className="blob b1" />
          <div className="blob b2" />
          <div className="blob b3" />
        </div>

        <NavHaut
          page={page}
          alliances={alliances}
          alliance={alliance}
          ligues={ligues}
          ligue={ligueVue}
          semaine={semaineVue}
          totalLigue={totalLigue && !enApercu}
          semainesDe={semainesDe}
          surTotal={setTotalLigue}
          memorise={memorise}
          apercu={avecApercu ? ligueSuiv : undefined}
        />

        {ouvert ? (
          <div className="pager scr" ref={pager} onScroll={surDefile}>
            {PAGES_MOBILE.map((p) => (
              <section
                key={p}
                className="pg"
                aria-label={t(`page.${p}`)}
                style={p === 'train' ? { display: 'flex', flexDirection: 'column', overflow: 'hidden' } : undefined}
              >
                {p === 'vs' ? <PageVs /> : p === 'dons' ? <PageDons /> : p === 'puissance' ? <PagePuissance /> : p === 'train' ? <PageTrain /> : <PageEvenementsMobile />}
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

        {surAccueil && (
          <div className="accueil-couche scr">
            <PageAccueil />
          </div>
        )}

        <nav className={`bas${surAccueil ? ' accueil' : ''}`} ref={bas} aria-label={t('app.pages')}>
          <button
            type="button"
            className={`tab tab-accueil${surAccueil ? ' on' : ''}`}
            tabIndex={surAccueil ? undefined : -1}
            aria-hidden={surAccueil ? undefined : true}
            aria-current={surAccueil ? 'page' : undefined}
            aria-label={t('nav.accueil')}
            onClick={versAccueil}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={ICONE_ACCUEIL} />
            </svg>
          </button>
          {/* Les quatre pages vivent dans une seconde pilule, sur toute la hauteur de la
              barre : l'accueil est un cran au-dessus, les pages sont au même niveau. */}
          <div className="bas-pages">
          <span className="bas-pastille" aria-hidden="true">
            <span />
          </span>
          {PAGES_MOBILE.map((p, i) => (
            <button
              key={p}
              type="button"
              className={`tab${!surAccueil && page === p ? ' on' : ''}`}
              aria-current={!surAccueil && page === p ? 'page' : undefined}
              onClick={() => va(i)}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={ICONES[p]} />
              </svg>
              {t(p === 'evenements' ? 'onglet.evenements' : `page.${p}`)}
            </button>
          ))}
          </div>
        </nav>

      </div>
    </Ctx.Provider>
  )
}
