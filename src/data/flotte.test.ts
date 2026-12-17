import { describe, expect, it } from 'vitest'
import {
  attribue,
  classementDons,
  classementT1,
  classementThp,
  classementVs,
  cleCase,
  enParametrage,
  modeleVs,
  horsTrains,
  joursClos,
  planningTexte,
  sansExclus,
  TEXTE_MAX,
  recapitulatif,
  type Classements,
} from './flotte'
import type { LigneTrainVs } from './train'
import type { PuissanceAlliance, SemaineDons, SemaineVs } from './types'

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

describe('le modèle', () => {
  it('recopie le plan : Vs partout, dimanche en Jeu', () => {
    const m = modeleVs()
    expect(Object.keys(m)).toHaveLength(112)
    expect(m['1-0-0-c']).toEqual({ type: 'vs', rang: 1 })
    expect(m['1-0-0-v']).toEqual({ type: 'vs', rang: 49 })
    expect(m['1-0-1-c']).toEqual({ type: 'vs', rang: 25 })
    expect(m['1-0-1-v']).toEqual({ type: 'vs', rang: 1 })
    expect(m['2-5-0-c']).toEqual({ type: 'vs', rang: 12 })
    expect(m['3-2-0-v']).toEqual({ type: 'vs', rang: 63 })
    expect(m['4-5-0-v']).toEqual({ type: 'vs', rang: 72 })
    expect(m['4-5-1-c']).toEqual({ type: 'vs', rang: 48 })
    expect(m['4-5-1-v']).toEqual({ type: 'vs', rang: 24 })
    expect(m['2-6-1-v']).toEqual({ type: 'jeu', rang: null })
  })
})

describe('hors des trains', () => {
  const l = (uid: string, nom: string, atteints: (boolean | null)[]): LigneTrainVs => ({
    ...ligne(uid, nom, 1),
    jours: atteints.map((a) => ({ brut: 1, retenu: 1, atteint: a, derogation: false })),
  })

  it('sort un joueur sous l’objectif un seul jour, et dit lequel', () => {
    const x = horsTrains([
      { semaine: 1, lignes: [l('a', 'A', [true, false, null]), l('b', 'B', [true, true, true])] },
      { semaine: 2, lignes: [l('a', 'A', [false, true]), l('b', 'B', [null, null])] },
    ])
    expect(x).toEqual([{ uid: 'a', nom: 'A', jours: ['S1 mardi', 'S2 lundi'] }])
  })

  it('ne juge que les jours clos', () => {
    const lignes = [l('a', 'A', [true, false, true, false]), l('b', 'B', [true, true, true, false])]
    // Pas de points vendredi : le jeudi (i = 3) n'est pas clos, il ne juge personne.
    expect(horsTrains([{ semaine: 1, clos: [true, true, true, false, false, false], lignes }])).toEqual([
      { uid: 'a', nom: 'A', jours: ['S1 mardi'] },
    ])
    expect(horsTrains([{ semaine: 1, clos: [true, true, true, true, false, false], lignes }])).toEqual([
      { uid: 'a', nom: 'A', jours: ['S1 mardi', 'S1 jeudi'] },
      { uid: 'b', nom: 'B', jours: ['S1 jeudi'] },
    ])
  })

  it('un jour est clos quand le suivant a des points ; le samedi au relevé du dimanche 2 h 58', () => {
    const r = (quand: number) => ({ jour: 1, type: 0, quand, somme: 10, joueurs: [] })
    const lundi = new Date(2026, 11, 14) // lundi 14/12/2026, semaine 2026-W51
    const s = (dimanche: number) =>
      ({
        id: 'x', semaineIso: '2026-W51', royaume: 1, allianceId: 'a', alliance: '', tag: '',
        publieAt: null, publiePar: '', source: '',
        jours: { '1': r(0), '2': r(0), '3': r(0), '4': r(0), '5': r(0), '6': r(dimanche / 1000) },
      }) as SemaineVs
    const avant = new Date(2026, 11, 20, 2, 57).getTime()
    const apres = new Date(2026, 11, 20, 2, 58).getTime()
    expect(lundi.getDay()).toBe(1)
    expect(joursClos(s(avant))).toEqual([true, true, true, true, true, false])
    expect(joursClos(s(apres))).toEqual([true, true, true, true, true, true])
    const sansVendredi = s(avant)
    delete sansVendredi.jours['5']
    delete sansVendredi.jours['6']
    expect(joursClos(sansVendredi)).toEqual([true, true, true, false, false, false])
  })

  it('resserre les rangs de tous les classements', () => {
    const c = {
      vs: [
        { uid: 'a', nom: 'A', valeur: 3 },
        { uid: 'b', nom: 'B', valeur: 2 },
      ],
      dons: [{ uid: 'a', nom: 'A', valeur: 9 }],
      t1: [],
      thp: [],
    }
    const r = sansExclus(c, [{ uid: 'a', nom: 'A', jours: [] }])
    expect(r.vs).toEqual([{ uid: 'b', nom: 'B', valeur: 2 }])
    expect(r.dons).toEqual([])
  })
})

describe('le planning en texte', () => {
  const vs = Array.from({ length: 72 }, (_, i) => ({
    uid: 'u' + i,
    nom: 'Joueur au nom très long numéro ' + (i + 1),
    valeur: 100 - i,
  }))
  const cl = { vs, dons: [], t1: [], thp: [] }

  it('ne dépasse jamais 500 caractères, même avec des noms longs', () => {
    const t = planningTexte(
      'Trains S41 – Semaine 1 (21/12 au 27/12)',
      1,
      {
        horaires: ['12:00', '21:00'],
        cases: modeleVs(),
      },
      cl,
    )
    expect(t.length).toBeLessThanOrEqual(TEXTE_MAX)
    expect(t.split('\n')).toHaveLength(8)
    expect(t).toContain('Dim jeu')
  })

  it('garde les noms entiers quand ça tient', () => {
    const court = vs.map((x, i) => ({ ...x, nom: 'J' + (i + 1) }))
    const t = planningTexte(
      'T',
      1,
      { horaires: ['12:00', ''], cases: modeleVs() },
      {
        ...cl,
        vs: court,
      },
    )
    expect(t.split('\n')[1]).toBe('Lun 12:00 C J1 V J49 | H2 C J25 V J1')
  })
})
