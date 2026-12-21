/**
 * LE SÉLECTEUR DE JOUEUR D'UNE CASE « JEU » (demande d'Anthony du 2026-12-20 : « quand c'est
 * un jeu, l'input fait apparaître un sélecteur avec barre de recherche, si possible en plein
 * écran, pour choisir un joueur de l'alliance »).
 *
 * Plein écran sur téléphone, grand panneau centré sur ordinateur. Rendu dans `document.body`
 * (un ancêtre animé par `transform` piégerait un `position: fixed`), d'où sa feuille et ses
 * variables propres. Échap ferme, Entrée choisit le premier résultat.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { plie } from '../mobile/briques'
import { t } from '../i18n'
import './choixJoueur.css'

export interface Joueur {
  uid: string
  nom: string
}

export function ChoixJoueur({
  titre,
  sous,
  membres,
  choisi,
  surChoix,
  surFerme,
  aucun,
}: {
  titre: string
  sous?: string
  membres: Joueur[]
  /** L'uid déjà choisi, s'il y en a un. */
  choisi?: string
  /** `null` = revenir à « désigné dans le jeu ». */
  surChoix: (j: Joueur | null) => void
  surFerme: () => void
  /**
   * Le libellé du choix « aucun joueur » (par défaut : « Désigné dans le jeu »). Le forçage
   * de l'Attribution y met « Revenir au classement · Vs #3 ».
   */
  aucun?: { nom: string; note: string }
}) {
  const [q, setQ] = useState('')
  const champ = useRef<HTMLInputElement>(null)
  const f = plie(q.trim())
  const vus = useMemo(() => (f ? membres.filter((m) => plie(m.nom).includes(f)) : membres), [membres, f])

  useEffect(() => {
    champ.current?.focus()
    const avant = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') surFerme()
    }
    window.addEventListener('keydown', touche)
    return () => {
      document.body.style.overflow = avant
      window.removeEventListener('keydown', touche)
    }
  }, [surFerme])

  const choisis = (j: Joueur | null) => {
    surChoix(j)
    surFerme()
  }

  return createPortal(
    <div className="cj" role="presentation">
      <button type="button" className="cj-fond" aria-label={t('mobile.fermer')} onClick={surFerme} />
      <div className="cj-panneau" role="dialog" aria-modal="true" aria-label={titre}>
        <div className="cj-tete">
          <div style={{ minWidth: 0 }}>
            <div className="cj-titre">{titre}</div>
            {sous && <div className="cj-sous">{sous}</div>}
          </div>
          <button type="button" className="cj-x" aria-label={t('mobile.fermer')} onClick={surFerme}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <label className="cj-recherche">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            ref={champ}
            type="search"
            value={q}
            placeholder={t('choix.rechercher')}
            aria-label={t('choix.rechercher')}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && vus[0]) choisis(vus[0])
            }}
          />
        </label>
        <div className="cj-liste" role="listbox" aria-label={t('choix.joueurs-alliance')}>
          {!f && (
            <button type="button" role="option" aria-selected={!choisi} className={`cj-opt cj-jeu${!choisi ? ' on' : ''}`} onClick={() => choisis(null)}>
              <span className="cj-nom">{aucun?.nom ?? t('choix.designe-jeu')}</span>
              <span className="cj-note">{aucun?.note ?? t('choix.aucun-choisi')}</span>
            </button>
          )}
          {vus.map((m) => (
            <button key={m.uid} type="button" role="option" aria-selected={m.uid === choisi} className={`cj-opt${m.uid === choisi ? ' on' : ''}`} onClick={() => choisis(m)}>
              <span className="cj-nom" dir="auto">
                {m.nom}
              </span>
              {m.uid === choisi && (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12l5 5L20 7" />
                </svg>
              )}
            </button>
          ))}
          {vus.length === 0 && <div className="cj-vide">{membres.length === 0 ? t('choix.aucun-connu') : t('choix.aucun-correspond', { q })}</div>}
        </div>
        <div className="cj-pied">{t('choix.n-joueurs', { n: membres.length })}</div>
      </div>
    </div>,
    document.body,
  )
}
