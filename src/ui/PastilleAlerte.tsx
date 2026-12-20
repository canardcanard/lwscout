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

export function useAlerteVs(p: ParametrageTrains, classements: Classements, semaine: number, ligueR: number): AlerteVs {
  return useMemo(() => {
    const k = casesVsSansPersonne(p, classements)
    if (k.length === 0) return { cles: new Set(), message: null }
    const taille = classements.vs.length
    const rangs = [...new Set(k.map((x) => p.cases[x].rang!))].sort((a, b) => a - b)
    const parSemaine = [1, 2, 3, 4].map((s) => k.filter((x) => x.startsWith(`${s}-`)).length)
    const ici = parSemaine[semaine - 1] ?? 0
    const rangsTxt = rangs.length > 8 ? `#${rangs[0]} à #${rangs[rangs.length - 1]}` : rangs.map((r) => `#${r}`).join(', ')
    const semainesTxt = parSemaine
      .map((n, i) => (n ? `semaine ${i + 1} : ${n}` : null))
      .filter(Boolean)
      .join(' · ')
    const debut =
      taille === 0
        ? `Le classement Vs de la ligue S${ligueR} n’a aucun joueur éligible : `
        : `Le classement Vs de la ligue S${ligueR} ne compte que ${taille} joueur${taille > 1 ? 's' : ''} éligible${taille > 1 ? 's' : ''} : `
    const message =
      debut +
      `${k.length} case${k.length > 1 ? 's' : ''} Vs n’attribuer${k.length > 1 ? 'ont' : 'a'} personne (rang${rangs.length > 1 ? 's' : ''} ${rangsTxt}). ` +
      `Par semaine, ${semainesTxt}. ` +
      (ici ? `Cette semaine, ${ici > 1 ? 'elles sont entourées' : 'elle est entourée'} en jaune.` : 'Aucune cette semaine.')
    return { cles: new Set(k), message }
  }, [p, classements, semaine, ligueR])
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
