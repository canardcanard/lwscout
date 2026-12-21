/**
 * LA CONSOLE SUR ORDINATEUR ET TABLETTE — un en-tête qui porte la navigation et l'alliance,
 * puis une page à la fois (VS, Dons, Puissance, Train), avec la ligue et la semaine en tête.
 *
 * Elle partage la sélection du téléphone (`mobile/selection.tsx`) : changer ici, c'est
 * changer là-bas. Bot et Réglages gardent l'ossature historique.
 */

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { PorteAlliance, useAcces } from '../acces/Acces'
import { PageAccueil } from '../accueil/PageAccueil'
import { battementFrais, SEUIL_MUET_MS } from '../data/format'
import { useBots, useHorloge } from '../data/hooks'
import { datesDe, datesLigue, isoDeLigue, SEMAINES_PAR_LIGUE } from '../data/ligue'
import { libelleAllianceSuivie } from '../data/membres'
import { t } from '../i18n'
import { BoutonDrapeau } from '../i18n/Drapeau'
import { Ctx, useSelection, type Contexte, type PageConsole } from '../mobile/selection'
import { choisisSemaine } from '../reglages/semaineLigue'
import { fixeApercu, ligueApercu, useApercu } from '../reglages/apercuLigue'
import { PageDonsB } from './PageDonsB'
import { PagePuissanceB } from './PagePuissanceB'
import { PageTrainB } from './PageTrainB'
import { PageVsB } from './PageVsB'
import { PageEvenements } from '../evenements/PageEvenements'
import { SegB } from './briques'
import { PageBots } from '../refonte/PageBots'
import { PageReglages } from '../refonte/PageReglages'
import { PageNotes } from '../notes/PageNotes'
import '../mobile/polices.css'
import './bureau.css'

const PAGES: PageConsole[] = ['vs', 'dons', 'puissance', 'train', 'evenements']

/** Bot et Réglages vivent dans la même console depuis la refonte (2026-12-20). */
export type PageBureau = PageConsole | 'bot' | 'reglages' | 'notes'

const TITRES: Record<PageBureau, () => [string, string]> = {
  vs: () => [t('mobile.vs-titre'), t('bureau.vs-sous')],
  dons: () => [t('page.dons'), t('bureau.dons-sous')],
  puissance: () => [t('page.puissance'), t('bureau.puissance-sous')],
  train: () => [t('page.train'), t('bureau.train-sous')],
  evenements: () => [t('page.evenements'), t('evenements.sous')],
  bot: () => [t('annexe.bots-titre'), t('annexe.bots-sous')],
  reglages: () => [t('page.reglages'), t('annexe.reglages-sous')],
  notes: () => [t('page.notes'), t('notes.sous')],
}

export function AppBureau({ page: demandee }: { page: PageBureau | 'accueil' }) {
  // L'accueil (2026-12-20) vit dans la même console ; le contexte garde une page de données.
  const accueil = demandee === 'accueil'
  // En quittant l'accueil, la section de détail monte depuis le bas (voir accueil.css).
  // L'enveloppe des détails naît à chaque sortie de l'accueil : sa classe ne joue qu'à ce
  // moment-là (passer de VS à Dons ne la recrée pas).
  const depuisAccueil = useRef(false)
  const etaitAccueil = useRef(accueil)
  if (etaitAccueil.current !== accueil) {
    depuisAccueil.current = etaitAccueil.current
    etaitAccueil.current = accueil
  }
  const page: PageBureau = accueil ? 'vs' : demandee
  const { maintenant, alliances, alliance, cle, semainesDe, courante, ouverte, ici, ligues, ouvreLigue, memorise, ouvert } =
    useSelection()
  const [menu, setMenu] = useState(false)
  const [ep, setEp] = useState(0)
  const [totalChoisi, setTotalChoisi] = useState(false)
  const totalLigue = totalChoisi && page === 'vs'
  const annexe = page === 'bot' || page === 'reglages' || page === 'notes'
  const principal = useRef<HTMLElement>(null)
  // Train : l'onglet de la ligue suivante (prévisualisation, R4/R5).
  const { admin } = useAcces()
  const apercu = useApercu()
  const avecApercu = page === 'train' && admin
  const ligueSuiv = ligueApercu(ligues, courante)
  const enApercu = avecApercu && apercu !== null
  const ligueVue = enApercu ? ligueSuiv : ici.ligue
  const semaineVue = enApercu ? apercu : ici.semaine
  const ouverteVue = enApercu ? isoDeLigue(ligueSuiv, apercu) : ouverte

  // L'entrée des lignes se rejoue quand la page ou la sélection change.
  const cleEp = `${demandee}|${cle}|${ouverteVue}|${totalLigue}`
  const dernierEp = useRef(cleEp)
  useEffect(() => {
    if (dernierEp.current !== cleEp) {
      dernierEp.current = cleEp
      setEp((e) => e + 1)
    }
    principal.current?.scrollTo({ top: 0 })
  }, [cleEp])

  useEffect(() => {
    if (!menu) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false)
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [menu])

  const ctx: Contexte = { alliance, cle, ouverte: ouverteVue, courante, ligue: ligueVue, semaine: semaineVue, maintenant, page: annexe ? 'vs' : page, ep, totalLigue }
  const [titre, sous] = TITRES[page]()
  const i = annexe ? -1 : PAGES.indexOf(page as PageConsole)

  return (
    <Ctx.Provider value={ctx}>
      <div className="lwd" style={{ '--ac': '#34f5a4', '--rv': '#a98bff' } as CSSProperties}>
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
          <div className="blob b1" />
          <div className="blob b2" />
          <div className="blob b3" />
        </div>

        <header className="hdr">
          <div className="h-marque">
            <a href="#accueil" className="disp" title={t('page.accueil')} style={{ fontWeight: 700, fontSize: 21, letterSpacing: '.01em' }}>
              LW<span style={{ color: 'var(--ac)' }}>SCOUT</span>
            </a>
            <span className="chip" style={{ background: 'color-mix(in srgb,var(--ac) 16%,transparent)', color: 'var(--ac)', gap: 8 }}>
              <span className="dot" />
              LIVE
            </span>
          </div>
          <a className={`ib acc-maison${accueil ? ' on' : ''}`} href="#accueil" aria-label={t('page.accueil')} title={t('page.accueil')} aria-current={accueil ? 'page' : undefined}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
            </svg>
          </a>
          <nav aria-label={t('app.pages')} className="seg hnav" style={{ gridTemplateColumns: `repeat(${PAGES.length},1fr)` }}>
            <span className="ind" aria-hidden="true" style={{ width: `calc((100% - 8px) / ${PAGES.length})`, transform: `translateX(${Math.max(0, i) * 100}%)`, opacity: i < 0 || accueil ? 0 : 1 }} />
            {PAGES.map((p) => (
              <a key={p} href={`#${p}`} className={`segb disp${!accueil && p === page ? ' on' : ''}`} aria-current={!accueil && p === page ? 'page' : undefined}>
                {t(`page.${p}`)}
              </a>
            ))}
          </nav>
          <div className="h-vide" />
          {/* L'alliance garde TOUJOURS la même largeur : nom au-dessus (coupé par « … »), tag dessous. */}
          <div className="h-alliance">
          {alliances.length > 0 && (
            <div style={{ position: 'relative' }}>
              <button type="button" className="al-btn" onClick={() => setMenu(!menu)} aria-haspopup="listbox" aria-expanded={menu}>
                <span style={{ width: 6, height: 22, borderRadius: 3, background: 'var(--ac)' }} />
                <span className="al-texte" title={alliance ? libelleAllianceSuivie(alliance) : undefined}>
                  <span className="al-nom">{alliance ? alliance.nom || alliance.tag || '—' : '—'}</span>
                  <span className="al-tag">{alliance?.tag ? `[${alliance.tag}]` : t('bureau.votre-alliance')}</span>
                </span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ color: 'var(--mu)', transition: 'transform .4s cubic-bezier(.34,1.6,.64,1)', transform: `rotate(${menu ? 180 : 0}deg)` }}>
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              {menu && (
                <>
                  <button type="button" aria-label={t('mobile.fermer')} onClick={() => setMenu(false)} style={{ position: 'fixed', inset: 0, zIndex: 20, background: 'transparent', cursor: 'default' }} />
                  <div role="listbox" aria-label={t('commun.alliance')} className="al-menu">
                    {alliances.map((a) => {
                      const on = a.cle === cle
                      return (
                        <button
                          key={a.cle}
                          type="button"
                          role="option"
                          aria-selected={on}
                          onClick={() => {
                            memorise(a.cle)
                            setMenu(false)
                          }}
                          style={{ background: on ? 'rgba(255,255,255,.07)' : 'transparent' }}
                        >
                          <span>
                            {libelleAllianceSuivie(a)}
                            <span style={{ display: 'block', fontSize: 12, color: 'var(--mu)', fontWeight: 500 }}>
                              {t('mobile.n-semaines', { n: semainesDe(a.cle).length })}
                            </span>
                          </span>
                          <span style={{ color: 'var(--ac)', fontSize: 18, opacity: on ? 1 : 0 }}>●</span>
                        </button>
                      )
                    })}
                  </div>
                </>
              )}
            </div>
          )}
          </div>
          <div className="h-icones">
            <BoutonDrapeau />
            {admin && <BoutonNotes actif={page === 'notes'} />}
            <BoutonBot actif={page === 'bot'} />
            <a className={`ib${page === 'reglages' ? ' ib-on' : ''}`} href="#reglages" aria-current={page === 'reglages' ? 'page' : undefined} aria-label={t('page.reglages')} title={t('app.reglages-titre')}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
                <circle cx="16" cy="7" r="2" />
                <circle cx="8" cy="17" r="2" />
              </svg>
            </a>
          </div>
        </header>

        <main ref={principal} style={{ position: 'relative', zIndex: 2, flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
          <div className="pad">
            {accueil ? (
              <PageAccueil />
            ) : (
            <div className={`pad-details${depuisAccueil.current ? ' acc-arrivee' : ''}`}>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap' }}>
              <div>
                <h1 className="disp h1t" style={{ margin: 0, fontSize: 40, lineHeight: 1.05, fontWeight: 700, letterSpacing: '-.01em' }}>
                  {titre}
                </h1>
                <p style={{ margin: '8px 0 0', fontSize: 15, color: 'var(--mu)', maxWidth: 560, lineHeight: 1.5 }}>{sous}</p>
                {!annexe && ouvert && ici.ligue > 0 && (
                  <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--mu)' }}>
                    {totalLigue
                      ? `${datesLigue(ici.ligue)} · ${t('bureau.toute-la-ligue', { l: ici.ligue })}`
                      : enApercu
                        ? `${datesDe(ouverteVue)} · prévisualisation de la ligue S${ligueSuiv}`
                        : `${datesDe(ouverte)}${ouverte === courante ? ` · ${t('bureau.semaine-en-cours')}` : ''}`}
                  </p>
                )}
              </div>
              {!annexe && ouvert && ici.ligue > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  {ligues.length > 0 && (
                    <SegB<number>
                      label={t('ligue.ligue')}
                      mono
                      largeur={64 * (ligues.length + (avecApercu ? 1 : 0))}
                      options={[
                        ...(avecApercu ? [[ligueSuiv, `S${ligueSuiv}`] as [number, string]] : []),
                        ...ligues.map((l): [number, string] => [l, `S${l}`]),
                      ]}
                      valeur={ligueVue}
                      surChoix={(l) => {
                        if (avecApercu && l === ligueSuiv) return fixeApercu(1)
                        fixeApercu(null)
                        ouvreLigue(l)
                      }}
                    />
                  )}
                  <SegB<number>
                    label={t('ligue.semaine-de-la-ligue')}
                    largeur={page === 'vs' ? 350 : 272}
                    options={[
                      ...Array.from({ length: SEMAINES_PAR_LIGUE }, (_, k): [number, string] => [k + 1, t('contexte.sem', { n: k + 1 })]),
                      ...(page === 'vs' ? [[0, t('commun.total')] as [number, string]] : []),
                    ]}
                    valeur={totalLigue ? 0 : semaineVue}
                    surChoix={(s) => {
                      if (enApercu) return fixeApercu(s)
                      setTotalChoisi(s === 0)
                      if (s > 0) choisisSemaine(isoDeLigue(ici.ligue, s))
                    }}
                  />
                </div>
              )}
            </div>

            {page === 'reglages' ? (
              <PageReglages />
            ) : page === 'notes' ? (
              <PageNotes />
            ) : !ouvert ? (
              <div className="porte-bureau">
                <PorteAlliance>{null}</PorteAlliance>
              </div>
            ) : page === 'bot' ? (
              <PageBots />
            ) : page === 'vs' ? (
              <PageVsB />
            ) : page === 'dons' ? (
              <PageDonsB />
            ) : page === 'puissance' ? (
              <PagePuissanceB />
            ) : page === 'train' ? (
              <PageTrainB />
            ) : (
              <PageEvenements />
            )}
            </div>
            )}
          </div>
        </main>
      </div>
    </Ctx.Provider>
  )
}

/** Le robot : une pastille ambre quand un bot ne donne plus signe de vie. */
function BoutonBot({ actif }: { actif?: boolean }) {
  const bots = useBots()
  const maintenant = useHorloge(5000)
  const liste = bots.statut === 'pret' ? bots.donnees : []
  const vivants = liste.filter((b) => battementFrais(b, maintenant)).length
  const alerte = bots.statut === 'pret' && liste.length > 0 && vivants < liste.length
  const minutes = SEUIL_MUET_MS / 60_000
  const titre =
    bots.statut !== 'pret'
      ? t('bot.lecture')
      : liste.length === 0
        ? t('bot.aucun')
        : vivants === 0
          ? t('bot.muets', { n: liste.length, min: minutes })
          : vivants === liste.length
            ? t('bot.tous', { v: vivants, n: liste.length })
            : t('bot.certains', { v: vivants, n: liste.length })
  return (
    <a className={`ib${actif ? ' ib-on' : ''}`} href="#bot" aria-current={actif ? 'page' : undefined} aria-label={titre} title={titre} style={{ position: 'relative' }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="5" y="8" width="14" height="11" rx="3" />
        <path d="M12 4v4M9 13h.01M15 13h.01" />
      </svg>
      {alerte && (
        <span style={{ position: 'absolute', top: 8, right: 8, width: 9, height: 9, borderRadius: '50%', background: 'var(--am)', border: '2px solid #0b0f16', animation: 'lwd-breathe 2.4s ease-in-out infinite' }} />
      )}
    </a>
  )
}

/** L'outil de notes : une icône, seulement pour qui administre l'alliance (R4/R5). */
function BoutonNotes({ actif }: { actif?: boolean }) {
  return (
    <a className={`ib${actif ? ' ib-on' : ''}`} href="#notes" aria-current={actif ? 'page' : undefined} aria-label={t('notes.icone')} title={t('notes.icone')}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
        <path d="M14 3v6h6M8 13h8M8 17h5" />
      </svg>
    </a>
  )
}
