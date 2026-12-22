/**
 * L'OUTIL DE NOTES DES R4/R5 (demande d'Anthony, 2026-12-21) — rédiger une notification,
 * un mail d'alliance ou un texte libre, voir où l'on en est des caractères, et copier.
 *
 * ── LES PLAFONDS ────────────────────────────────────────────────────────────────────
 *
 * Ceux du jeu, donnés par Anthony : 500 caractères pour une notification, 3000 pour un
 * mail, sauts de ligne et espaces compris. Le texte libre n'a pas de plafond.
 *
 * ── COMMENT ON COMPTE ───────────────────────────────────────────────────────────────
 *
 * `texte.length`, c'est-à-dire en unités UTF-16 — la façon dont compte un client Unity
 * (C#, `string.Length`). Un saut de ligne vaut 1 (le champ de saisie ne produit que `\n`).
 * Un emoji vaut 2 : si le jeu le comptait pour 1, on serait trop prudent d'un caractère,
 * jamais trop optimiste — un texte annoncé « ça passe » doit passer.
 *
 * ── OÙ VIVENT LES NOTES ─────────────────────────────────────────────────────────────
 *
 * Depuis le 2026-12-22 (demande d'Anthony) : dans Firestore, `notes/{allianceId}`, partagées
 * entre les R4/R5 de l'alliance (`notesFirestore.ts`, contrat SCHEMA.md §4 undecies). Le
 * `localStorage` ne sert plus qu'à retrouver les notes écrites avant, pour les partager.
 *
 * Ce module est PUR (le stockage est passé en paramètre) : il se teste sans navigateur.
 */

export const TYPES_NOTE = ['notification', 'email', 'libre'] as const
export type TypeNote = (typeof TYPES_NOTE)[number]

/** Le plafond du jeu, ou `null` quand il n'y en a pas. */
export const LIMITES: Record<TypeNote, number | null> = {
  notification: 500,
  email: 3000,
  libre: null,
}

export interface Note {
  id: string
  type: TypeNote
  texte: string
  /** Dernière modification, en ms. */
  maj: number
  /** UID de joueur de la dernière personne qui l'a modifiée (`''` si inconnu). */
  par?: string
}

/** Au-delà, le texte est coupé : une note libre ne doit pas remplir le document. */
export const TEXTE_MAX = 10_000

/** Le nombre de caractères, sauts de ligne et espaces compris (voir l'en-tête). */
export const longueur = (texte: string): number => texte.replace(/\r\n/g, '\n').length

export type EtatCompteur = 'ok' | 'proche' | 'depasse'

/** Ambre à partir de 90 % du plafond, rouge au-delà. */
export function etatCompteur(n: number, limite: number | null): EtatCompteur {
  if (limite === null) return 'ok'
  if (n > limite) return 'depasse'
  if (n >= limite * 0.9) return 'proche'
  return 'ok'
}

/** Le libellé d'une note dans la liste : sa première ligne non vide, coupée. */
export function apercuNote(texte: string, max = 60): string {
  const ligne = texte.split('\n').map((l) => l.trim()).find((l) => l.length > 0) ?? ''
  return ligne.length > max ? `${ligne.slice(0, max - 1)}…` : ligne
}

/** Ce qu'on lit en base : une entrée illisible est ignorée, jamais une erreur. */
export function normaliseNotes(brut: unknown): Note[] {
  if (!Array.isArray(brut)) return []
  const vus = new Set<string>()
  const sortie: Note[] = []
  for (const n of brut) {
    if (!n || typeof n !== 'object') continue
    const o = n as Record<string, unknown>
    if (typeof o.id !== 'string' || !o.id || vus.has(o.id) || !estType(o.type) || typeof o.texte !== 'string') continue
    vus.add(o.id)
    sortie.push({
      id: o.id,
      type: o.type,
      texte: o.texte.slice(0, TEXTE_MAX),
      maj: typeof o.maj === 'number' ? o.maj : 0,
      par: typeof o.par === 'string' ? o.par : '',
    })
  }
  return sortie.sort((a, b) => b.maj - a.maj).slice(0, NOTES_MAX)
}

/**
 * Fusionne des notes dans une liste : pour un même id, la plus RÉCENTE (`maj`) gagne. Sert
 * à rejouer une modification sur la dernière version lue (deux R4 qui écrivent deux notes
 * différentes ne s'écrasent pas) et à verser les notes locales dans la base.
 */
export function fusionneNotes(base: Note[], ajouts: Note[]): Note[] {
  const m = new Map(base.map((n) => [n.id, n]))
  for (const n of ajouts) {
    const avant = m.get(n.id)
    if (!avant || n.maj >= avant.maj) m.set(n.id, n)
  }
  return [...m.values()].filter((n) => n.texte.trim() !== '').sort((a, b) => b.maj - a.maj).slice(0, NOTES_MAX)
}

// ─────────────────────────────────────────────────────────────────────── stockage local

const estType = (x: unknown): x is TypeNote => typeof x === 'string' && (TYPES_NOTE as readonly string[]).includes(x)

export const CLE_STOCKAGE = 'lwscout.notes.v1'
/** Au-delà, les plus anciennes tombent : un brouillon de rédaction, pas une archive. */
export const NOTES_MAX = 50

interface Stockage {
  getItem(k: string): string | null
  setItem(k: string, v: string): void
}

/** Lit les notes ; un contenu illisible ou étranger rend une liste vide, jamais une erreur. */
export function lisNotes(s: Stockage | null | undefined): Note[] {
  try {
    const brut = s?.getItem(CLE_STOCKAGE)
    if (!brut) return []
    const v: unknown = JSON.parse(brut)
    if (!Array.isArray(v)) return []
    return v
      .filter(
        (n): n is Note =>
          !!n && typeof n.id === 'string' && estType(n.type) && typeof n.texte === 'string' && typeof n.maj === 'number',
      )
      .sort((a, b) => b.maj - a.maj)
      .slice(0, NOTES_MAX)
  } catch {
    return []
  }
}

/** Écrit les notes (les plus récentes d'abord, `NOTES_MAX` au plus). Rend `false` si refusé. */
export function ecrisNotes(s: Stockage | null | undefined, notes: Note[]): boolean {
  try {
    const garde = [...notes].sort((a, b) => b.maj - a.maj).slice(0, NOTES_MAX)
    s?.setItem(CLE_STOCKAGE, JSON.stringify(garde))
    return !!s
  } catch {
    return false
  }
}

/** Remplace ou ajoute une note ; une note VIDE est retirée (on ne garde pas de brouillon blanc). */
export function enregistreNote(notes: Note[], note: Note): Note[] {
  const autres = notes.filter((n) => n.id !== note.id)
  if (note.texte.trim() === '') return autres
  return [note, ...autres].sort((a, b) => b.maj - a.maj).slice(0, NOTES_MAX)
}

export const nouvelleNote = (type: TypeNote, maintenant: number): Note => ({
  id: `n${maintenant.toString(36)}${Math.random().toString(36).slice(2, 6)}`,
  type,
  texte: '',
  maj: maintenant,
})

/** Oublie les notes locales (une fois versées dans la base). */
export function videNotesLocales(s: { removeItem(k: string): void } | null | undefined): void {
  try {
    s?.removeItem(CLE_STOCKAGE)
  } catch {
    /* rien */
  }
}
