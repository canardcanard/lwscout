/**
 * LA SOURCE DE DONNÉES — Firestore, et rien d'autre.
 *
 * ── LE MODE DÉMO EST RETIRÉ ─────────────────────────────────────────────────────────
 *
 * La console s'ouvrait sur des fixtures et le passage en Live était une bascule dans les
 * Réglages. Depuis que le site est relié au projet Firebase et que l'APK publie le Suivi
 * VS elle-même, la démonstration n'a plus d'usage : elle ne pouvait que faire prendre des
 * chiffres inventés pour l'état du terrain. Le site lit donc TOUJOURS Firestore.
 *
 * Un build sans configuration Firebase ne retombe PAS sur les fixtures : les flux
 * échouent et l'écran le dit (voir `sourceFirestore.ts` et la carte « Source de données »
 * des Réglages). Un blanc expliqué vaut mieux qu'une démonstration prise pour du réel.
 *
 * Les fixtures (`fixtures.ts`, `sourceFixtures.ts`) restent dans le dépôt pour le banc
 * de contrat (`source.test.ts`) ; plus aucun écran ne les branche.
 *
 * `useModeSource()` et `modeSource()` sont gardés, figés sur `'firestore'`, pour que les
 * composants qui distinguaient les deux mondes n'aient pas à changer de forme.
 */

import { useSyncExternalStore } from 'react'
import { sourceFirestore } from './sourceFirestore'
import type { SourceDonnees } from './source'

export type ModeSource = 'firestore'

const MODE: ModeSource = 'firestore'

/** Le seul mode, en une ligne et un seul endroit. */
export const MODE_DEFAUT: ModeSource = MODE

// Lecture d'un magasin qui ne change jamais : l'abonnement ne rappelle personne.
const abonne = (): (() => void) => () => {}
const lisModeCourant = (): ModeSource => MODE

/** Le mode actif, hors React — toujours Firestore. */
export const modeSource = (): ModeSource => MODE

/** La source active, hors React — c'est ce que `hooks.ts` interroge. */
export const sourceActive = (): SourceDonnees => sourceFirestore

/** Toujours vrai depuis le retrait du mode démo. */
export const estLive = (): boolean => true

/** Le mode actif, dans React. */
export function useModeSource(): ModeSource {
  return useSyncExternalStore(abonne, lisModeCourant, lisModeCourant)
}

/** La source active, dans React. */
export function useSourceActive(): SourceDonnees {
  return sourceFirestore
}
