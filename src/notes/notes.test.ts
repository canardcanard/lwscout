import { describe, expect, it } from 'vitest'
import {
  CLE_STOCKAGE,
  LIMITES,
  NOTES_MAX,
  apercuNote,
  ecrisNotes,
  enregistreNote,
  etatCompteur,
  lisNotes,
  longueur,
  nouvelleNote,
  type Note,
} from './notes'

const memoire = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m }
}

describe('les plafonds du jeu', () => {
  it('notification 500, mail 3000, libre sans plafond', () => {
    expect(LIMITES).toEqual({ notification: 500, email: 3000, libre: null })
  })
})

describe('longueur', () => {
  it('compte les espaces et les sauts de ligne', () => {
    expect(longueur('a b')).toBe(3)
    expect(longueur('a\nb')).toBe(3)
    expect(longueur('  \n\n  ')).toBe(6)
  })
  it('un \\r\\n collé compte pour un seul saut de ligne', () => {
    expect(longueur('a\r\nb')).toBe(3)
  })
  it('un emoji compte pour 2 (prudent)', () => {
    expect(longueur('👍')).toBe(2)
  })
})

describe('etatCompteur', () => {
  it('ok, proche à 90 %, dépassé au-delà du plafond', () => {
    expect(etatCompteur(0, 500)).toBe('ok')
    expect(etatCompteur(449, 500)).toBe('ok')
    expect(etatCompteur(450, 500)).toBe('proche')
    expect(etatCompteur(500, 500)).toBe('proche')
    expect(etatCompteur(501, 500)).toBe('depasse')
    expect(etatCompteur(99999, null)).toBe('ok')
  })
})

describe('apercuNote', () => {
  it('prend la première ligne non vide, et la coupe', () => {
    expect(apercuNote('\n\n  Bonjour à tous  \nsuite')).toBe('Bonjour à tous')
    expect(apercuNote('x'.repeat(80), 10)).toBe(`${'x'.repeat(9)}…`)
    expect(apercuNote('   ')).toBe('')
  })
})

describe('stockage', () => {
  it('relit ce qu\'il a écrit, du plus récent au plus ancien', () => {
    const s = memoire()
    const a: Note = { id: 'a', type: 'email', texte: 'A', maj: 1 }
    const b: Note = { id: 'b', type: 'notification', texte: 'B', maj: 2 }
    expect(ecrisNotes(s, [a, b])).toBe(true)
    expect(lisNotes(s).map((n) => n.id)).toEqual(['b', 'a'])
  })
  it('un contenu illisible ou étranger rend une liste vide', () => {
    const s = memoire()
    s.m.set(CLE_STOCKAGE, '{pas du json')
    expect(lisNotes(s)).toEqual([])
    s.m.set(CLE_STOCKAGE, JSON.stringify([{ id: 'x', type: 'tweet', texte: '', maj: 1 }, 3]))
    expect(lisNotes(s)).toEqual([])
    expect(lisNotes(null)).toEqual([])
  })
  it('un stockage qui refuse rend false, sans lever', () => {
    const s = { getItem: () => null, setItem: () => { throw new Error('plein') } }
    expect(ecrisNotes(s, [])).toBe(false)
  })
})

describe('enregistreNote', () => {
  it('remplace la note de même id et la remonte en tête', () => {
    const a: Note = { id: 'a', type: 'email', texte: 'A', maj: 1 }
    const b: Note = { id: 'b', type: 'email', texte: 'B', maj: 2 }
    const r = enregistreNote([b, a], { ...a, texte: 'A2', maj: 3 })
    expect(r.map((n) => `${n.id}:${n.texte}`)).toEqual(['a:A2', 'b:B'])
  })
  it('une note vide est retirée', () => {
    const a: Note = { id: 'a', type: 'email', texte: 'A', maj: 1 }
    expect(enregistreNote([a], { ...a, texte: '  \n ' })).toEqual([])
  })
  it(`garde ${NOTES_MAX} notes au plus`, () => {
    let l: Note[] = []
    for (let i = 0; i < NOTES_MAX + 5; i++) l = enregistreNote(l, { id: `n${i}`, type: 'libre', texte: 't', maj: i })
    expect(l).toHaveLength(NOTES_MAX)
    expect(l[0].id).toBe(`n${NOTES_MAX + 4}`)
  })
  it('nouvelleNote part vide, avec le type choisi', () => {
    const n = nouvelleNote('notification', 1000)
    expect(n.texte).toBe('')
    expect(n.type).toBe('notification')
  })
})

import { fusionneNotes, normaliseNotes, TEXTE_MAX } from './notes'

describe('normaliseNotes (lecture en base)', () => {
  it('ignore les entrées illisibles et les doublons, coupe les textes trop longs', () => {
    const l = normaliseNotes([
      { id: 'a', type: 'email', texte: 'x'.repeat(TEXTE_MAX + 5), maj: 2, par: 'u' },
      { id: 'a', type: 'email', texte: 'doublon', maj: 9 },
      { id: 'b', type: 'tweet', texte: 'x', maj: 1 },
      null,
      { id: 'c', type: 'libre', texte: 'ok' },
    ])
    expect(l.map((n) => n.id)).toEqual(['a', 'c'])
    expect(l[0].texte).toHaveLength(TEXTE_MAX)
    expect(l[1]).toEqual({ id: 'c', type: 'libre', texte: 'ok', maj: 0, par: '' })
    expect(normaliseNotes(undefined)).toEqual([])
  })
})

describe('fusionneNotes', () => {
  const a: Note = { id: 'a', type: 'email', texte: 'A', maj: 5 }
  const b: Note = { id: 'b', type: 'email', texte: 'B', maj: 3 }
  it('deux R4 sur deux notes différentes ne s\'écrasent pas', () => {
    const base = [a, b]
    const r = fusionneNotes(base, [{ ...b, texte: 'B2', maj: 7 }])
    expect(r.map((n) => `${n.id}:${n.texte}`)).toEqual(['b:B2', 'a:A'])
  })
  it('une version plus ancienne ne remplace pas une plus récente', () => {
    expect(fusionneNotes([a], [{ ...a, texte: 'vieux', maj: 1 }])[0].texte).toBe('A')
  })
  it('une note vidée disparaît', () => {
    expect(fusionneNotes([a], [{ ...a, texte: ' ', maj: 9 }])).toEqual([])
  })
})
