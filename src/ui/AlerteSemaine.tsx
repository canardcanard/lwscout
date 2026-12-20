/**
 * LE PLAFOND DE LA SEMAINE, À L'ÉCRAN — partagé par les deux consoles et l'accueil.
 *
 *   • `AlerteSemaine` : la carte jaune « Semaine économique : le score est plafonné à … »
 *     (ou Normale / Push), posée au-dessus du duel de la semaine.
 *   • `ValeurPlafonnee` : un score. Quand les règles de Train le réduisent (blocage Éco du
 *     jour, économie de la semaine), il s'affiche tel qu'il est COMPTÉ, avec « Réel (…) » en
 *     dessous, plus petit, en jaune. Le classement se fait sur les points comptés
 *     (`data/compte.ts`, demande d'Anthony du 2026-12-20).
 *
 * Le type et le plafond se lisent dans le réglage de la semaine (`data/train.ts`).
 */

import type { CSSProperties } from 'react'
import { nombre } from '../data/format'
import { plafonne, typeSemaine, type ReglageSemaine } from '../data/train'
import { t } from '../i18n'
import './alerteSemaine.css'

export function AlerteSemaine({ reglage, style }: { reglage: ReglageSemaine; style?: CSSProperties }) {
  const type = typeSemaine(reglage)
  return (
    <div className={`alerte-semaine alerte-${type}`} role="status" style={style}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {type === 'push' ? (
          <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" />
        ) : type === 'eco' ? (
          <>
            <path d="M4 5h16" />
            <path d="M12 21V10" />
            <path d="m7.5 14.5 4.5-4.5 4.5 4.5" />
          </>
        ) : (
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8h.01M11 12h1v5h1" />
          </>
        )}
      </svg>
      <p>
        <strong>{t(`semaine.type-${type}`)}</strong>
        <span>{type === 'eco' ? t('semaine.conseil-eco', { n: nombre(reglage.eco ?? 0) }) : t(`semaine.conseil-${type}`)}</span>
      </p>
    </div>
  )
}

/**
 * Un score de semaine, plafonné ou non. `exact` est le score réel ; `plafond` celui de la
 * semaine (`null` = pas de plafond), ou `affiche` la valeur déjà plafonnée. `aligne`
 * règle l'alignement des deux lignes.
 */
export function ValeurPlafonnee({
  exact,
  plafond = null,
  affiche,
  className,
  style,
  aligne = 'right',
  mention = true,
}: {
  exact: number
  plafond?: number | null
  /** La valeur déjà plafonnée, quand elle se calcule ailleurs (total de ligue). */
  affiche?: number
  className?: string
  style?: CSSProperties
  aligne?: 'left' | 'right'
  /** Écrire « plafonné » devant le score exact (retiré là où la place manque). */
  mention?: boolean
}) {
  const v = affiche === undefined ? plafonne(exact, plafond) : { affiche, exact, plafonne: affiche < exact }
  if (!v.plafonne)
    return (
      <span className={className} style={style}>
        {nombre(exact)}
      </span>
    )
  return (
    <span
      className={`valeur-plafonnee ${className ?? ''}`}
      style={{ ...style, alignItems: aligne === 'right' ? 'flex-end' : 'flex-start' }}
      title={t('semaine.plafonne-titre', { n: nombre(v.affiche), exact: nombre(exact) })}
    >
      <span>{nombre(v.affiche)}</span>
      <span className="valeur-exacte">
        {mention && `${t('semaine.plafonne')} `}({nombre(exact)})
      </span>
    </span>
  )
}
