/**
 * LA TRADUCTION — un dictionnaire par langue, et une fonction `t()`.
 *
 * ── POURQUOI UNE VARIABLE DE MODULE, ET PAS UN CONTEXTE REACT ───────────────────────
 *
 * Une bonne partie des libellés sort de fonctions PURES (`libelleLigue`, `nomJour`,
 * `duree`…) appelées hors de React, et testées sans lui. Leur faire passer une langue en
 * paramètre aurait touché tous leurs appelants. La langue courante vit donc ici ; le
 * fournisseur (`Langue.tsx`) la fixe AVANT de peindre, et remonte tout l'arbre quand elle
 * change (`key` sur la langue) : aucun texte ne peut rester dans l'ancienne langue.
 *
 * Sans fournisseur — les tests — la langue est le français, la langue source du site :
 * les libellés rendus sont exactement ceux d'avant la traduction.
 *
 * ── UNE CLÉ MANQUANTE NE CASSE RIEN ─────────────────────────────────────────────────
 *
 * Les dictionnaires sont typés `Record<Cle, string>` : une clé oubliée est une erreur de
 * compilation. Si l'une manquait quand même à l'exécution, on retombe sur l'anglais, puis
 * sur le français — jamais sur une clé brute à l'écran.
 */

import { fr, type Cle } from './dictionnaires/fr'
import { en } from './dictionnaires/en'
import { es } from './dictionnaires/es'
import { pt } from './dictionnaires/pt'
import { de } from './dictionnaires/de'
import { it } from './dictionnaires/it'
import { ru } from './dictionnaires/ru'
import { tr } from './dictionnaires/tr'
import { ja } from './dictionnaires/ja'
import { ko } from './dictionnaires/ko'
import { zh } from './dictionnaires/zh'
import { vi } from './dictionnaires/vi'
import { LANGUE_SOURCE, infoLangue, type Langue } from './langues'

export type { Cle }
export * from './langues'

export const DICTIONNAIRES: Record<Langue, Record<Cle, string>> = {
  fr,
  en,
  es,
  pt,
  de,
  it,
  ru,
  tr,
  ja,
  ko,
  zh,
  vi,
}

let courante: Langue = LANGUE_SOURCE

export const langueCourante = (): Langue => courante

/** Fixe la langue des textes. Appelé par le fournisseur — et par les tests. */
export function fixeLangueCourante(l: Langue): void {
  courante = l
  if (typeof document !== 'undefined') document.documentElement.lang = l
}

/** Le locale `Intl` de la langue courante (« fr-FR », « ja-JP »…). */
export const locale = (): string => infoLangue(courante).locale

/**
 * Le texte d'une clé, avec ses variables : `t('vs.joueurs', { n: '12' })` remplace `{n}`.
 */
export function t(cle: Cle, vars?: Record<string, string | number>): string {
  const brut = DICTIONNAIRES[courante][cle] ?? DICTIONNAIRES.en[cle] ?? fr[cle] ?? cle
  if (!vars) return brut
  return brut.replace(/\{(\w+)\}/g, (m, nom: string) =>
    Object.prototype.hasOwnProperty.call(vars, nom) ? String(vars[nom]) : m,
  )
}

// ──────────────────────────────────────────────────────────────── jours de la semaine

/** Un lundi quelconque (2026-12-14), pour faire nommer les jours par `Intl`. */
const LUNDI = Date.UTC(2026, 11, 14, 12)
const JOURS_FR_LONGS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
const JOURS_FR_COURTS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']

/**
 * Le nom d'un jour, `i` = 0 pour lundi. En français : les libellés historiques du site
 * (« lundi », « Lun ») ; ailleurs, ceux d'`Intl`, qui connaît les douze langues.
 */
export function nomDuJour(i: number, forme: 'long' | 'court' = 'long'): string {
  if (courante === 'fr') return (forme === 'long' ? JOURS_FR_LONGS : JOURS_FR_COURTS)[i] ?? ''
  if (i < 0 || i > 6) return ''
  return new Intl.DateTimeFormat(locale(), {
    weekday: forme === 'long' ? 'long' : 'short',
    timeZone: 'UTC',
  }).format(new Date(LUNDI + i * 86_400_000))
}

/** Les formateurs `Intl` coûtent cher à construire : un par (langue, options). */
const cache = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat>()

export function formatNombre(n: number): string {
  const cle = `n:${courante}`
  let f = cache.get(cle) as Intl.NumberFormat | undefined
  if (!f) cache.set(cle, (f = new Intl.NumberFormat(locale())))
  return f.format(n)
}

export function formatDate(d: Date | number, options: Intl.DateTimeFormatOptions): string {
  const cle = `d:${courante}:${JSON.stringify(options)}`
  let f = cache.get(cle) as Intl.DateTimeFormat | undefined
  if (!f) cache.set(cle, (f = new Intl.DateTimeFormat(locale(), options)))
  return f.format(d)
}

/** Le séparateur décimal de la langue courante (« , » en français, « . » en anglais). */
export function separateurDecimal(): string {
  return formatNombre(1.5).replace(/\d/g, '')[0] ?? '.'
}

/** « lundi » → « Lundi » (sans effet sur les écritures sans casse). */
export const majuscule = (s: string): string => (s ? s[0].toLocaleUpperCase(locale()) + s.slice(1) : s)
