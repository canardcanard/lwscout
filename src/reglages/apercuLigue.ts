/**
 * LA LIGUE DE PRÉVISUALISATION DU TRAIN (demande d'Anthony du 2026-12-20) : un onglet
 * « S41 » à côté de « S40 » et « S39 », réservé aux R4/R5, sur la page Train seulement.
 * Il prépare et montre la flotte de la ligue qui n'a pas commencé, lue dans les classements
 * de la ligue en cours.
 *
 * Ce n'est PAS une semaine choisie au sens du reste du site (`semaineLigue.ts`) : la ligue
 * n'existe pas encore en base, et les pages VS, Dons et Puissance n'ont rien à y montrer.
 * D'où ce magasin à part, en mémoire : `null` = pas de prévisualisation, sinon la semaine
 * (1-4) ouverte dans la ligue suivante.
 */

import { useSyncExternalStore } from 'react'
import { ligueDe } from '../data/ligue'

let semaine: number | null = null
const abonnes = new Set<() => void>()

export function fixeApercu(s: number | null) {
  semaine = s
  abonnes.forEach((f) => f())
}

export function useApercu(): number | null {
  return useSyncExternalStore(
    (f) => {
      abonnes.add(f)
      return () => abonnes.delete(f)
    },
    () => semaine,
  )
}

/** La ligue de prévisualisation : celle qui suit la plus récente des ligues connues. */
export function ligueApercu(ligues: number[], courante: string): number {
  return Math.max(0, ...ligues, ligueDe(courante)?.ligue ?? 0) + 1
}
