/**
 * LA SEMAINE REGARDÉE, commune aux pages VS, Dons et Puissance.
 *
 * Elle vit le temps de la visite et n'est PAS mémorisée par le navigateur : rouvrir le site
 * le mois prochain doit montrer la semaine en cours, pas celle consultée aujourd'hui.
 */

import { useSyncExternalStore } from 'react'

let choisie: string | null = null
const abonnes = new Set<() => void>()

const abonne = (f: () => void) => {
  abonnes.add(f)
  return () => {
    abonnes.delete(f)
  }
}

export function choisisSemaine(iso: string | null) {
  choisie = iso
  for (const f of abonnes) f()
}

/** `null` = aucun choix : la page ouvre la semaine en cours (`ligue.ts::semaineOuverte`). */
export const useSemaineChoisie = (): string | null => useSyncExternalStore(abonne, () => choisie)
