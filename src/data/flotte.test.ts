import { describe, expect, it } from 'vitest'
import {
  attribue,
  classementDons,
  classementT1,
  classementThp,
  classementVs,
  cleCase,
  enParametrage,
  recapitulatif,
  type Classements,
} from './flotte'
import type { LigneTrainVs } from './train'
import type { PuissanceAlliance, SemaineDons } from './types'

const ligne = (uid: string, nom: string, total: number): LigneTrainVs => ({
  uid,
  nom,
  total,
  somme: total,
  jours: [],
})

describe('les classements', () => {
  it('Vs : somme des totaux retenus sur la ligue, égalité départagée par le nom', () => {
    const c = classementVs([
      [ligne('a', 'Zoé', 10), ligne('b', 'Bob', 5)],
      [ligne('a', 'Zoé', 1), ligne('b', 'Bob', 6), ligne('c', 'Alice', 11)],
    ])
    expect(c.map((x) => [x.nom, x.valeur])).toEqual([
      ['Alice', 11],
      ['Bob', 11],
      ['Zoé', 11],
    ])
  })

  it('Dons : somme des weekly, un donateur hors membres reste classé', () => {
    const s = (membres: SemaineDons['membres'], jours = {}) =>
      ({ membres, jours, semaineIso: 'x' }) as unknown as SemaineDons
    const c = classementDons([
      s({ a: { uid: 'a', nom: 'A', weekly: 100 } as never }, { '1': { z: 3 } }),
      s({ a: { uid: 'a', nom: 'A', weekly: 50 } as never, b: { nom: 'B', weekly: 200 } as never }),
    ])
    expect(c.map((x) => [x.uid, x.valeur])).toEqual([
      ['b', 200],
      ['a', 150],
      ['z', 0],
    ])
  })

  it('T1 : la valeur importée ; THP : le dernier relevé de la ligue', () => {
    expect(classementT1({ a: 5, b: 9 }, { a: 'A' }).map((x) => x.nom)).toEqual(['b', 'A'])
    const r = (iso: string, hp: number) =>
      ({
        semaineIso: iso,
        membres: { a: { nom: 'A', heroPower: hp }, b: { nom: 'B', heroPower: null } },
      }) as unknown as PuissanceAlliance
    expect(classementThp([r('2026-W52', 7), r('2026-W51', 99)])).toEqual([
      { uid: 'a', nom: 'A', valeur: 7 },
    ])
  })
})

describe('l’attribution', () => {
  const classements: Classements = {
    vs: [
      { uid: 'a', nom: 'A', valeur: 3 },
      { uid: 'b', nom: 'B', valeur: 2 },
    ],
    dons: [{ uid: 'b', nom: 'B', valeur: 9 }],
    t1: [],
    thp: [],
  }

  it('lit le rang dans le bon classement, et dit ce qui manque', () => {
    expect(attribue({ type: 'vs', rang: 2 }, classements)).toMatchObject({ uid: 'b' })
    expect(attribue({ type: 'vs', rang: 3 }, classements)).toEqual({
      etat: 'hors-classement',
      taille: 2,
    })
    expect(attribue({ type: 'dons', rang: null }, classements)).toEqual({ etat: 'sans-rang' })
    expect(attribue({ type: 'jeu', rang: 1 }, classements)).toEqual({ etat: 'jeu' })
  })

  it('récapitule par joueur, conducteur et VIP', () => {
    const p = {
      horaires: ['', ''],
      cases: {
        [cleCase(1, 0, 0, 'c')]: { type: 'vs' as const, rang: 2 },
        [cleCase(1, 0, 0, 'v')]: { type: 'dons' as const, rang: 1 },
        [cleCase(2, 6, 1, 'c')]: { type: 'vs' as const, rang: 1 },
        [cleCase(2, 6, 1, 'v')]: { type: 'jeu' as const, rang: 1 },
      },
    }
    expect(recapitulatif(p, classements)).toEqual([
      { uid: 'b', nom: 'B', conducteur: 1, vip: 1 },
      { uid: 'a', nom: 'A', conducteur: 1, vip: 0 },
    ])
  })
})

describe('la lecture d’un paramétrage', () => {
  it('écarte les clés, types et rangs illisibles', () => {
    expect(
      enParametrage({
        horaires: ['12:00', 3],
        cases: {
          '1-0-0-c': { type: 'vs', rang: 2 },
          '1-0-0-v': { type: 'turbo', rang: 1 },
          '5-0-0-c': { type: 'vs', rang: 1 },
          '4-6-1-v': { type: 'jeu', rang: -1 },
        },
      }),
    ).toEqual({
      horaires: ['12:00', ''],
      cases: { '1-0-0-c': { type: 'vs', rang: 2 }, '4-6-1-v': { type: 'jeu', rang: null } },
    })
    expect(enParametrage(undefined)).toEqual({ horaires: ['', ''], cases: {} })
  })
})
