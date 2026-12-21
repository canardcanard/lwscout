import { describe, expect, it } from 'vitest'
import {
  membresDe,
  sansIneligibles,
  attribue,
  caseJeu,
  changeCase,
  forceCase,
  casesVsSansPersonne,
  classementDons,
  classementT1,
  classementThp,
  classementVs,
  cleCase,
  enParametrage,
  modeleVs,
  modeleWrgs,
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

  it('un joueur forcé par un R4 passe devant le rang, qui reste noté', () => {
    const c = forceCase({ type: 'vs', rang: 1 }, { uid: 'b', nom: 'B' })
    expect(c).toEqual({ type: 'vs', rang: 1, uid: 'b', nom: 'B' })
    expect(attribue(c, classements)).toEqual({ etat: 'joueur', uid: 'b', nom: 'B', valeur: 2, force: true })
    // Un joueur hors du classement : forcé quand même, valeur 0.
    expect(attribue(forceCase({ type: 't1', rang: 4 }, { uid: 'z', nom: 'Zoé' }), classements)).toMatchObject({ nom: 'Zoé', valeur: 0, force: true })
    // Retirer le forçage rend la case à son rang ; aucun champ `undefined` (Firestore).
    const rendue = forceCase(c, null)
    expect(rendue).toEqual({ type: 'vs', rang: 1 })
    expect(Object.values(rendue)).not.toContain(undefined)
    expect(attribue(rendue, classements)).toMatchObject({ uid: 'a' })
    // Sur une case « Jeu », c'est le joueur choisi, pas un forçage.
    expect(forceCase({ type: 'jeu', rang: null }, { uid: 'a', nom: 'A' })).toEqual(caseJeu({ uid: 'a', nom: 'A' }))
    expect(attribue(caseJeu({ uid: 'a', nom: 'A' }), classements)).not.toHaveProperty('force')
  })

  it('retoucher le rang en Personnalisation garde le forçage', () => {
    expect(changeCase({ type: 'vs', rang: 1, uid: 'b', nom: 'B' }, 'dons', 3)).toEqual({ type: 'dons', rang: 3, uid: 'b', nom: 'B' })
    expect(changeCase({ type: 'vs', rang: 1 }, 'vs', 2)).toEqual({ type: 'vs', rang: 2 })
    expect(changeCase(undefined, 'thp', null)).toEqual({ type: 'thp', rang: null })
  })

  it('le forçage survit à la relecture du document', () => {
    const p = enParametrage({ horaires: ['', ''], cases: { '1-0-0-c': { type: 'vs', rang: 2, uid: 'a', nom: 'A' } } })
    expect(p.cases['1-0-0-c']).toEqual({ type: 'vs', rang: 2, uid: 'a', nom: 'A' })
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
    expect(
      horsTrains([{ semaine: 1, clos: [true, true, true, false, false, false], lignes }]),
    ).toEqual([{ uid: 'a', nom: 'A', jours: ['S1 mardi'] }])
    expect(
      horsTrains([{ semaine: 1, clos: [true, true, true, true, false, false], lignes }]),
    ).toEqual([
      { uid: 'a', nom: 'A', jours: ['S1 mardi', 'S1 jeudi'] },
      { uid: 'b', nom: 'B', jours: ['S1 jeudi'] },
    ])
  })

  it('un jour est clos quand le suivant a des points ; le samedi au relevé du dimanche 2 h 58', () => {
    const r = (quand: number) => ({ jour: 1, type: 0, quand, somme: 10, joueurs: [] })
    const lundi = new Date(2026, 11, 14) // lundi 14/12/2026, semaine 2026-W51
    const s = (dimanche: number) =>
      ({
        id: 'x',
        semaineIso: '2026-W51',
        royaume: 1,
        allianceId: 'a',
        alliance: '',
        tag: '',
        publieAt: null,
        publiePar: '',
        source: '',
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

  it('resserre les rangs du classement VS, et de lui seul (comme la feuille)', () => {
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
    expect(r.dons).toEqual([{ uid: 'a', nom: 'A', valeur: 9 }])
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

/** Le paramétrage S40 de WarRogues, relu dans Firestore le 2026-12-17. */
const WRGS_S40: Record<string, { type: string; rang: number | null }> = {
  '1-0-0-c': { type: 'vs', rang: 1 },
  '1-0-0-v': { type: 'vs', rang: 49 },
  '1-0-1-c': { type: 'vs', rang: 25 },
  '1-0-1-v': { type: 'vs', rang: 1 },
  '1-1-0-c': { type: 'vs', rang: 2 },
  '1-1-0-v': { type: 'vs', rang: 50 },
  '1-1-1-c': { type: 'vs', rang: 26 },
  '1-1-1-v': { type: 'vs', rang: 2 },
  '1-2-0-c': { type: 'vs', rang: 3 },
  '1-2-0-v': { type: 'vs', rang: 51 },
  '1-2-1-c': { type: 'vs', rang: 27 },
  '1-2-1-v': { type: 'vs', rang: 3 },
  '1-3-0-c': { type: 'vs', rang: 4 },
  '1-3-0-v': { type: 'vs', rang: 52 },
  '1-3-1-c': { type: 'vs', rang: 28 },
  '1-3-1-v': { type: 'vs', rang: 4 },
  '1-4-0-c': { type: 'vs', rang: 5 },
  '1-4-0-v': { type: 'vs', rang: 53 },
  '1-4-1-c': { type: 'vs', rang: 29 },
  '1-4-1-v': { type: 'vs', rang: 5 },
  '1-5-0-c': { type: 'vs', rang: 6 },
  '1-5-0-v': { type: 'vs', rang: 54 },
  '1-5-1-c': { type: 'vs', rang: 30 },
  '1-5-1-v': { type: 'vs', rang: 6 },
  '1-6-0-c': { type: 'dons', rang: 1 },
  '1-6-0-v': { type: 'dons', rang: 9 },
  '1-6-1-c': { type: 'dons', rang: 2 },
  '1-6-1-v': { type: 'dons', rang: 10 },
  '2-0-0-c': { type: 'vs', rang: 7 },
  '2-0-0-v': { type: 'vs', rang: 55 },
  '2-0-1-c': { type: 'vs', rang: 31 },
  '2-0-1-v': { type: 'vs', rang: 7 },
  '2-1-0-c': { type: 'vs', rang: 8 },
  '2-1-0-v': { type: 'vs', rang: 56 },
  '2-1-1-c': { type: 'vs', rang: 32 },
  '2-1-1-v': { type: 'vs', rang: 8 },
  '2-2-0-c': { type: 'vs', rang: 9 },
  '2-2-0-v': { type: 'vs', rang: 57 },
  '2-2-1-c': { type: 'vs', rang: 33 },
  '2-2-1-v': { type: 'vs', rang: 9 },
  '2-3-0-c': { type: 'vs', rang: 10 },
  '2-3-0-v': { type: 'vs', rang: 58 },
  '2-3-1-c': { type: 'vs', rang: 34 },
  '2-3-1-v': { type: 'vs', rang: 10 },
  '2-4-0-c': { type: 'vs', rang: 11 },
  '2-4-0-v': { type: 'vs', rang: 59 },
  '2-4-1-c': { type: 'vs', rang: 35 },
  '2-4-1-v': { type: 'vs', rang: 11 },
  '2-5-0-c': { type: 'vs', rang: 12 },
  '2-5-0-v': { type: 'vs', rang: 60 },
  '2-5-1-c': { type: 'vs', rang: 36 },
  '2-5-1-v': { type: 'vs', rang: 12 },
  '2-6-0-c': { type: 'dons', rang: 3 },
  '2-6-0-v': { type: 'dons', rang: 11 },
  '2-6-1-c': { type: 'dons', rang: 4 },
  '2-6-1-v': { type: 'dons', rang: 12 },
  '3-0-0-c': { type: 'vs', rang: 13 },
  '3-0-0-v': { type: 'vs', rang: 61 },
  '3-0-1-c': { type: 'vs', rang: 37 },
  '3-0-1-v': { type: 'vs', rang: 13 },
  '3-1-0-c': { type: 'vs', rang: 14 },
  '3-1-0-v': { type: 'vs', rang: 62 },
  '3-1-1-c': { type: 'vs', rang: 38 },
  '3-1-1-v': { type: 'vs', rang: 14 },
  '3-2-0-c': { type: 'vs', rang: 15 },
  '3-2-0-v': { type: 'vs', rang: 63 },
  '3-2-1-c': { type: 'vs', rang: 39 },
  '3-2-1-v': { type: 'vs', rang: 15 },
  '3-3-0-c': { type: 'vs', rang: 16 },
  '3-3-0-v': { type: 'vs', rang: 64 },
  '3-3-1-c': { type: 'vs', rang: 40 },
  '3-3-1-v': { type: 'vs', rang: 16 },
  '3-4-0-c': { type: 'vs', rang: 17 },
  '3-4-0-v': { type: 'vs', rang: 65 },
  '3-4-1-c': { type: 'vs', rang: 41 },
  '3-4-1-v': { type: 'vs', rang: 17 },
  '3-5-0-c': { type: 'vs', rang: 18 },
  '3-5-0-v': { type: 'vs', rang: 66 },
  '3-5-1-c': { type: 'vs', rang: 42 },
  '3-5-1-v': { type: 'vs', rang: 18 },
  '3-6-0-c': { type: 'dons', rang: 5 },
  '3-6-0-v': { type: 'dons', rang: 13 },
  '3-6-1-c': { type: 'dons', rang: 6 },
  '3-6-1-v': { type: 'dons', rang: 14 },
  '4-0-0-c': { type: 'vs', rang: 19 },
  '4-0-0-v': { type: 'vs', rang: 67 },
  '4-0-1-c': { type: 'vs', rang: 43 },
  '4-0-1-v': { type: 'vs', rang: 19 },
  '4-1-0-c': { type: 'vs', rang: 20 },
  '4-1-0-v': { type: 'vs', rang: 68 },
  '4-1-1-c': { type: 'vs', rang: 44 },
  '4-1-1-v': { type: 'vs', rang: 20 },
  '4-2-0-c': { type: 'vs', rang: 21 },
  '4-2-0-v': { type: 'vs', rang: 69 },
  '4-2-1-c': { type: 'vs', rang: 45 },
  '4-2-1-v': { type: 'vs', rang: 21 },
  '4-3-0-c': { type: 'vs', rang: 22 },
  '4-3-0-v': { type: 'vs', rang: 70 },
  '4-3-1-c': { type: 'vs', rang: 46 },
  '4-3-1-v': { type: 'vs', rang: 22 },
  '4-4-0-c': { type: 'vs', rang: 23 },
  '4-4-0-v': { type: 'vs', rang: 71 },
  '4-4-1-c': { type: 'vs', rang: 47 },
  '4-4-1-v': { type: 'vs', rang: 23 },
  '4-5-0-c': { type: 'vs', rang: 24 },
  '4-5-0-v': { type: 'vs', rang: 72 },
  '4-5-1-c': { type: 'vs', rang: 48 },
  '4-5-1-v': { type: 'vs', rang: 24 },
  '4-6-0-c': { type: 'dons', rang: 7 },
  '4-6-0-v': { type: 'dons', rang: 15 },
  '4-6-1-c': { type: 'dons', rang: 8 },
  '4-6-1-v': { type: 'dons', rang: 16 },
}

describe('le modèle Défaut Wrgs', () => {
  it('reproduit exactement le paramétrage S40 de WarRogues', () => {
    expect(modeleWrgs()).toEqual(WRGS_S40)
  })
})

describe('les membres', () => {
  const c = {
    vs: [
      { uid: 'u2', nom: 'Zed', valeur: 9 },
      { uid: 'u1', nom: 'Alice', valeur: 5 },
    ],
    dons: [
      { uid: 'u3', nom: 'u3', valeur: 2 },
      { uid: 'u1', nom: 'Alice', valeur: 1 },
    ],
    t1: [{ uid: 'u3', nom: 'Bob', valeur: 1 }],
    thp: [],
  }

  it('réunit tous les classements, triés par nom, avec le meilleur nom connu', () => {
    expect(membresDe(c)).toEqual([
      { uid: 'u1', nom: 'Alice' },
      { uid: 'u3', nom: 'Bob' },
      { uid: 'u2', nom: 'Zed' },
    ])
  })

  it('un membre décoché sort de tous les classements, les rangs se resserrent', () => {
    const r = sansIneligibles(c, ['u2', 'u3'])
    expect(r.vs.map((x) => x.uid)).toEqual(['u1'])
    expect(r.dons.map((x) => x.uid)).toEqual(['u1'])
    expect(r.t1).toEqual([])
    expect(sansIneligibles(c, [])).toBe(c)
  })
})

describe('les cases Jeu attribuées à la main et l’alerte Vs (2026-12-20)', () => {
  const cl = (n: number): Classements => ({
    vs: Array.from({ length: n }, (_, i) => ({ uid: `u${i + 1}`, nom: `J${i + 1}`, valeur: 100 - i })),
    dons: [],
    t1: [],
    thp: [],
  })
  it('une case Jeu avec un joueur l’attribue, sans lui un « désigné dans le jeu »', () => {
    expect(attribue(caseJeu({ uid: 'u9', nom: 'Zoé' }), cl(0))).toEqual({ etat: 'joueur', uid: 'u9', nom: 'Zoé', valeur: 0 })
    expect(attribue(caseJeu(null), cl(0))).toEqual({ etat: 'jeu' })
    expect(Object.keys(caseJeu(null))).toEqual(['type', 'rang'])
  })
  it('la lecture garde le joueur d’une case Jeu, et le forçage d’une autre case (2026-12-21)', () => {
    const p = enParametrage({
      cases: {
        '1-6-0-c': { type: 'jeu', rang: null, uid: 'u9', nom: 'Zoé' },
        '1-0-0-c': { type: 'vs', rang: 2, uid: 'u9', nom: 'Zoé' },
      },
    })
    expect(p.cases['1-6-0-c']).toEqual({ type: 'jeu', rang: null, uid: 'u9', nom: 'Zoé' })
    expect(p.cases['1-0-0-c']).toEqual({ type: 'vs', rang: 2, uid: 'u9', nom: 'Zoé' })
  })
  it('liste les cases Vs dont le rang dépasse le classement Vs', () => {
    const p = { horaires: ['', ''], cases: modeleVs() }
    // 49 joueurs : les VIP de l'horaire 1 (#49 à #72) manquent dès le mardi de la semaine 1 (#50).
    const k = casesVsSansPersonne(p, cl(49))
    expect(k).toContain('1-1-0-v')
    expect(k).not.toContain('1-0-0-v')
    expect(k.every((x) => p.cases[x].type === 'vs')).toBe(true)
    expect(casesVsSansPersonne(p, cl(80))).toEqual([])
  })
})
