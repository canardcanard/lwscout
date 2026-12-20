/**
 * LES ROUES DE CHOIX ET LE SÉLECTEUR PLEIN ÉCRAN — le « picker » des téléphones.
 *
 * Demande d'Anthony (2026-12-20) : un sélecteur plein écran, une roue à gauche pour la
 * ligue, une roue à droite pour la semaine, une croix en haut à gauche, une coche en haut
 * à droite. Le même habit sert au choix de la langue.
 *
 * ── LA ROUE N'EST QU'UNE LISTE QUI DÉFILE ───────────────────────────────────────────
 *
 * Pas de calcul d'inertie maison : le défilement natif du navigateur (fluide, au doigt)
 * et un `scroll-snap` vertical qui pose chaque ligne au centre. La ligne centrée est la
 * valeur ; on la lit à la fin du défilement. Un appui sur une ligne y amène la roue, et
 * les flèches du clavier la font tourner d'un cran.
 */

import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { t } from '../i18n'
import { reduit } from './briques'

export const HAUTEUR_LIGNE = 48

export interface OptionRoue<T> {
  valeur: T
  libelle: ReactNode
  /** Une étiquette discrète à droite (« Éco », « Push »…). */
  note?: ReactNode
  /** Grisée (rien de publié), mais toujours choisissable. */
  pale?: boolean
}

export function Roue<T extends string | number>({
  label,
  options,
  valeur,
  surChoix,
  compacte,
}: {
  label: string
  options: OptionRoue<T>[]
  valeur: T
  surChoix: (v: T) => void
  /** Trois lignes visibles au lieu de cinq. */
  compacte?: boolean
}) {
  const boite = useRef<HTMLDivElement>(null)
  const minuterie = useRef(0)
  const index = Math.max(0, options.findIndex((o) => o.valeur === valeur))
  const cleOptions = options.map((o) => String(o.valeur)).join('|')

  // Au montage et quand la liste change : la roue se pose sur la valeur, sans glisser.
  useLayoutEffect(() => {
    const b = boite.current
    if (b) b.scrollTop = index * HAUTEUR_LIGNE
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleOptions])

  // Une valeur changée de l'extérieur (l'autre roue) : on y glisse.
  useEffect(() => {
    const b = boite.current
    if (!b) return
    if (Math.round(b.scrollTop / HAUTEUR_LIGNE) !== index)
      b.scrollTo({ top: index * HAUTEUR_LIGNE, behavior: reduit() ? 'auto' : 'smooth' })
  }, [index])

  useEffect(() => () => window.clearTimeout(minuterie.current), [])

  const lis = () => {
    const b = boite.current
    if (!b) return
    const k = Math.max(0, Math.min(options.length - 1, Math.round(b.scrollTop / HAUTEUR_LIGNE)))
    if (options[k] && options[k].valeur !== valeur) surChoix(options[k].valeur)
  }

  // La fin du défilement : `scrollend` là où il existe, sinon un court silence.
  const surDefile = () => {
    window.clearTimeout(minuterie.current)
    minuterie.current = window.setTimeout(lis, 120)
  }

  const va = (k: number) => {
    const b = boite.current
    const n = Math.max(0, Math.min(options.length - 1, k))
    if (b) b.scrollTo({ top: n * HAUTEUR_LIGNE, behavior: reduit() ? 'auto' : 'smooth' })
    if (options[n]) surChoix(options[n].valeur)
  }

  return (
    <div className={`roue${compacte ? ' compacte' : ''}`}>
      <div className="roue-bande" aria-hidden="true" />
      <div
        ref={boite}
        className="roue-liste scr"
        role="listbox"
        tabIndex={0}
        aria-label={label}
        aria-activedescendant={undefined}
        onScroll={surDefile}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            va(index + 1)
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            va(index - 1)
          }
        }}
      >
        {options.map((o, k) => (
          <button
            key={String(o.valeur)}
            type="button"
            role="option"
            tabIndex={-1}
            aria-selected={k === index}
            className={`roue-ligne${k === index ? ' on' : ''}${o.pale ? ' pale' : ''}`}
            onClick={() => va(k)}
          >
            <span className="roue-libelle">{o.libelle}</span>
            {o.note && <span className="roue-note">{o.note}</span>}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * L'HABIT PLEIN ÉCRAN : croix (secondaire) à gauche, titre, coche (primaire) à droite.
 * Rien n'est appliqué avant la coche ; la croix et Échap ferment sans rien changer.
 */
export function PleinEcran({
  titre,
  surFermer,
  surValider,
  children,
}: {
  titre: string
  surFermer: () => void
  surValider: () => void
  children: ReactNode
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && surFermer()
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [surFermer])

  return createPortal(
    <div className="lw lw-plein" role="dialog" aria-modal="true" aria-label={titre}>
      <div className="plein-tete">
        <button type="button" className="plein-rond secondaire" aria-label={t('nav.annuler')} onClick={surFermer}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <div className="plein-titre disp">{titre}</div>
        <button type="button" className="plein-rond primaire" aria-label={t('nav.valider')} onClick={surValider}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
        </button>
      </div>
      <div className="plein-corps">{children}</div>
    </div>,
    document.body,
  )
}
