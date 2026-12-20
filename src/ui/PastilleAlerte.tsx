/**
 * LA PASTILLE JAUNE DE LA PERSONNALISATION (demande d'Anthony du 2026-12-20) : à côté du titre
 * de la semaine, elle signale que des cases Vs de la ligue suivante ne trouveront personne
 * (rang au-delà du classement Vs). Un toucher déplie le message ; les cases en cause de la
 * semaine affichée portent un contour jaune de 2 px.
 */

import { useMemo } from 'react'
import { casesVsSansPersonne, type Classements, type ParametrageTrains } from '../data/flotte'
import './choixJoueur.css'

export interface AlerteVs {
  /** Les clés des cases Vs en cause, sur les quatre semaines. */
  cles: Set<string>
  /** Le message, ou `null` quand tout s'attribue. */
  message: string | null
}

export function useAlerteVs(p: ParametrageTrains, classements: Classements): AlerteVs {
  return useMemo(() => {
    const k = casesVsSansPersonne(p, classements)
    if (k.length === 0) return { cles: new Set(), message: null }
    // Message court (demande d'Anthony du 2026-12-20) : le détail se lit sur les contours.
    const message = 'Le classement Vs de la ligue ne permet pas d’attribuer le train sur la totalité de la prochaine ligue.'
    return { cles: new Set(k), message }
  }, [p, classements])
}

export function PastilleAlerte({ ouvert, surBascule }: { ouvert: boolean; surBascule: () => void }) {
  return (
    <span className="pa">
      <button
        type="button"
        className="pa-btn"
        aria-expanded={ouvert}
        aria-label="Des cases Vs n’attribuent personne : voir l’alerte"
        title="Des cases Vs n’attribuent personne"
        onClick={surBascule}
      >
        <span className="pa-point" />
      </button>
    </span>
  )
}

/** Le contour jaune de 2 px d'une case en cause. */
export const CONTOUR_ALERTE = { outline: '2px solid #ffc857', outlineOffset: -2 } as const
