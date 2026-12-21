/**
 * BOT ET RÉGLAGES SUR TÉLÉPHONE, DANS L'HABIT DE LA CONSOLE (2026-12-20).
 *
 * Ce ne sont pas des pages qui glissent avec les quatre autres : on y vient d'un bouton et
 * on en repart. L'en-tête garde la marque et porte un « retour » ; la barre du bas reste,
 * sans onglet actif, pour revenir d'un geste à n'importe quelle page de données.
 */

import { useEffect, useRef } from 'react'
import { PorteAlliance, useAcces } from '../acces/Acces'
import { t } from '../i18n'
import { PageBots } from '../refonte/PageBots'
import { PageReglages } from '../refonte/PageReglages'
import { PageNotes } from '../notes/PageNotes'
import { ICONE_EVENEMENTS, ICONE_TRAIN, PAGES_MOBILE } from './AppMobile'
import './mobile.css'

const ICONES: Record<(typeof PAGES_MOBILE)[number], string> = {
  vs: 'M13 2 4 14h7l-1 8 9-12h-7z',
  dons: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z',
  puissance: 'M5 21V10M12 21V3M19 21v-7',
  train: ICONE_TRAIN,
  evenements: ICONE_EVENEMENTS,
}

export function PageAnnexe({ page }: { page: 'bot' | 'reglages' | 'notes' }) {
  const { ouvert } = useAcces()
  const corps = useRef<HTMLDivElement>(null)
  useEffect(() => {
    corps.current?.scrollTo({ top: 0 })
  }, [page])

  const titre = page === 'bot' ? t('annexe.bots-titre') : page === 'notes' ? t('page.notes') : t('page.reglages')
  const sous =
    page === 'bot'
      ? t('annexe.bots-sous-court')
      : page === 'notes'
        ? t('notes.sous')
        : t('annexe.reglages-sous')

  const retour = () => {
    if (window.history.length > 1) window.history.back()
    else window.location.hash = '#vs'
  }

  return (
    <div className="lw">
      <div className="fond" aria-hidden="true">
        <div className="blob b1" />
        <div className="blob b2" />
        <div className="blob b3" />
      </div>

      <header className="tete">
        <div className="m-marque">
          <button type="button" className="annexe-retour" onClick={retour} aria-label={t('annexe.retour')}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <a href="#vs" className="disp marque-nom" style={{ color: 'inherit', textDecoration: 'none' }}>
            LW<span>SCOUT</span>
          </a>
        </div>
        <span className="chip m-badge-live">
          <span className="dot" />
          LIVE
        </span>
      </header>

      <div className="pager scr" style={{ overflowX: 'hidden' }}>
        <section className="pg" ref={corps}>
          <div className="col">
            <div className="hd" style={{ transform: 'none', opacity: 1 }}>
              <h1 className="titre">{titre}</h1>
              <p className="sous">{sous}</p>
            </div>
            {page === 'reglages' ? (
              <PageReglages />
            ) : page === 'notes' ? (
              <PageNotes />
            ) : ouvert ? (
              <PageBots />
            ) : (
              <div className="porte-mobile">
                <PorteAlliance>{null}</PorteAlliance>
              </div>
            )}
          </div>
        </section>
      </div>

      <nav className="bas" aria-label={t('app.pages')}>
        {PAGES_MOBILE.map((p) => (
          <a key={p} href={`#${p}`} className="tab" style={{ color: 'var(--mu)', textDecoration: 'none' }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={ICONES[p]} />
            </svg>
            {t(p === 'evenements' ? 'onglet.evenements' : `page.${p}`)}
          </a>
        ))}
      </nav>
    </div>
  )
}
