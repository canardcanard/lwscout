/**
 * LES LIGUES — « S40 – Semaine 1 ». Le seul endroit qui convertit une semaine ISO en ligue.
 *
 * Repère du 2026-12-15 : la semaine du lundi 14 décembre 2026 (2026-W51) est la
 * S40 – Semaine 1, la précédente (2026-W50) la S39 – Semaine 4. Une ligue dure QUATRE
 * semaines, sans trou : tout se compte en semaines depuis ce lundi. Compter sur le numéro
 * ISO se tromperait au changement d'année (2026 a 53 semaines).
 */

import { t } from '../i18n'

const JOUR_MS = 86_400_000
const SEMAINE_MS = 7 * JOUR_MS
const ANCRE_LUNDI = Date.UTC(2026, 11, 14)
const ANCRE_LIGUE = 40
export const SEMAINES_PAR_LIGUE = 4

export interface SemaineLigue {
  ligue: number
  /** 1 à 4. */
  semaine: number
}

/** Le lundi (UTC, 00:00) d'une semaine ISO « 2026-W51 ». `null` si elle est mal formée. */
export function lundiDe(iso: string): number | null {
  const m = /^(\d{4})-W(\d{2})$/.exec(iso)
  if (!m) return null
  // Le 4 janvier est toujours dans la semaine 1.
  const quatre = Date.UTC(Number(m[1]), 0, 4)
  const jour = new Date(quatre).getUTCDay() || 7
  return quatre - (jour - 1) * JOUR_MS + (Number(m[2]) - 1) * SEMAINE_MS
}

/** La semaine ISO d'un lundi UTC. */
function isoDuLundi(lundi: number): string {
  const jeudi = lundi + 3 * JOUR_MS
  const annee = new Date(jeudi).getUTCFullYear()
  const n = Math.floor((jeudi - Date.UTC(annee, 0, 1)) / SEMAINE_MS) + 1
  return `${annee}-W${String(n).padStart(2, '0')}`
}

/** « 2026-W51 » → `{ ligue: 40, semaine: 1 }`. */
export function ligueDe(iso: string): SemaineLigue | null {
  const lundi = lundiDe(iso)
  if (lundi === null) return null
  const n = Math.round((lundi - ANCRE_LUNDI) / SEMAINE_MS)
  const rang = Math.floor(n / SEMAINES_PAR_LIGUE)
  return { ligue: ANCRE_LIGUE + rang, semaine: n - rang * SEMAINES_PAR_LIGUE + 1 }
}

/** L'inverse : la semaine ISO de « S40 – Semaine 1 ». */
export const isoDeLigue = (ligue: number, semaine: number): string =>
  isoDuLundi(
    ANCRE_LUNDI + ((ligue - ANCRE_LIGUE) * SEMAINES_PAR_LIGUE + semaine - 1) * SEMAINE_MS,
  )

/** « S40 – Semaine 1 ». */
export function libelleLigue(iso: string): string {
  const l = ligueDe(iso)
  return l ? t('ligue.libelle', { l: l.ligue, s: l.semaine }) : iso || t('ligue.inconnue')
}

/** « 14/12 au 20/12 ». */
export function datesDe(iso: string): string {
  const lundi = lundiDe(iso)
  if (lundi === null) return ''
  const j = (ms: number) => {
    const d = new Date(ms)
    return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`
  }
  return t('ligue.dates', { du: j(lundi), au: j(lundi + 6 * JOUR_MS) })
}

/** « du … au … » d'une ligue entière : lundi de la semaine 1 → dimanche de la semaine 4. */
export function datesLigue(ligue: number): string {
  const lundi = lundiDe(isoDeLigue(ligue, 1))
  if (lundi === null) return ''
  const j = (ms: number) => {
    const d = new Date(ms)
    return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`
  }
  return t('ligue.dates', { du: j(lundi), au: j(lundi + (7 * SEMAINES_PAR_LIGUE - 1) * JOUR_MS) })
}

/** La semaine de référence de l'évolution : la DERNIÈRE de la ligue précédente. */
export function referenceDe(iso: string): string | null {
  const l = ligueDe(iso)
  return l ? isoDeLigue(l.ligue - 1, SEMAINES_PAR_LIGUE) : null
}

/** Les ligues à proposer, sans trou, la plus récente d'abord. */
export function liguesProposees(isos: string[]): number[] {
  const n = isos.map((i) => ligueDe(i)?.ligue).filter((x): x is number => x !== undefined)
  if (n.length === 0) return []
  const [bas, haut] = [Math.min(...n), Math.max(...n)]
  return Array.from({ length: haut - bas + 1 }, (_, i) => haut - i)
}

/**
 * LA SEMAINE À OUVRIR : le choix de l'utilisateur, sinon la semaine en cours si elle est
 * publiée, sinon la dernière publiée, sinon la semaine en cours.
 */
export function semaineOuverte(choisie: string | null, publiees: string[], courante: string): string {
  if (choisie) return choisie
  if (publiees.includes(courante)) return courante
  return [...publiees].sort().pop() ?? courante
}
