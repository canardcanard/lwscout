/**
 * LA PAGE TRAIN — les formules du classeur « Vs - Suivi semaine » d'Anthony, vérifiées.
 */

import { describe, expect, it } from 'vitest'
import {
  OBJECTIFS_DEFAUT,
  plafonne,
  typeSemaine,
  gabaritT1,
  lignesTrainVs,
  lisCsv,
  lisImportT1,
  membresVs,
  nombreSaisi,
  objectifAtteint,
  reglageVide,
  scoreRetenu,
} from './train'
import type { JoueurVs, ReleveVs, SemaineVs } from './types'

const j = (uid: string, nom: string, score: number, aid = 'A'): JoueurVs => ({
  rang: 0,
  uid,
  nom,
  score,
  tag: aid === 'A' ? 'EPAD' : 'TOPG',
  alliance: aid === 'A' ? 'EHPAD' : 'ToPG',
  alliance_id: aid,
  serveur: 8193,
})
const releve = (joueurs: JoueurVs[]): ReleveVs => ({
  jour: 1,
  type: 0,
  quand: 1,
  somme: joueurs.reduce((t, x) => t + x.score, 0),
  joueurs,
})
const semaine = (jours: Record<string, ReleveVs>): SemaineVs => ({
  id: 'ehpad_2026_51',
  semaineIso: '2026-W51',
  royaume: 8193,
  allianceId: 'A',
  alliance: 'EHPAD',
  tag: 'EPAD',
  publieAt: null,
  publiePar: 'bot',
  source: 'apk',
  jours,
})

describe('le score retenu (règles 1 et 2)', () => {
  it('Normal laisse le score tel quel', () => {
    expect(scoreRetenu(9_000_000, 'normal', 7_200_000, false)).toBe(9_000_000)
  })
  it('Éco bloque le jour à 7,2 M, sans toucher un score plus bas', () => {
    expect(scoreRetenu(9_000_000, 'eco', null, false)).toBe(7_200_000)
    expect(scoreRetenu(5_000_000, 'eco', null, false)).toBe(5_000_000)
  })
  it('Push ajoute 10 %', () => {
    expect(scoreRetenu(1_000_000, 'push', null, false)).toBe(1_100_000)
  })
  it('la dérogation laisse le score tel qu’il est (2026-12-20)', () => {
    expect(scoreRetenu(3_000_000, 'eco', 7_200_000, true)).toBe(3_000_000)
    expect(scoreRetenu(9_000_000, 'normal', 6_000_000, true)).toBe(9_000_000)
    expect(scoreRetenu(9_000_000, 'push', 6_000_000, true)).toBe(9_900_000)
    expect(scoreRetenu(9_000_000, 'eco', 8_000_000, true)).toBe(7_200_000)
  })
  it('sans objectif, la dérogation ne s’applique pas', () => {
    expect(scoreRetenu(3_000_000, 'normal', null, true)).toBe(3_000_000)
  })
  it('un jour non relevé reste inconnu', () => {
    expect(scoreRetenu(null, 'normal', 7_200_000, true)).toBeNull()
  })
})

describe('l’objectif atteint (règle 3)', () => {
  it('se juge sur le score retenu', () => {
    expect(objectifAtteint(7_200_000, 7_200_000, 'eco', 7_200_000, false)).toBe(true)
    expect(objectifAtteint(5_000_000, 5_000_000, 'normal', 7_200_000, false)).toBe(false)
  })
  it('en Push, le +10 % ne compte pas : c’est le brut qui doit l’atteindre', () => {
    expect(objectifAtteint(7_000_000, 7_700_000, 'push', 7_200_000, false)).toBe(false)
  })
  it('une dérogation l’atteint toujours', () => {
    expect(objectifAtteint(0, 7_200_000, 'push', 7_200_000, true)).toBe(true)
  })
  it('ne juge rien sans objectif ni sans relevé', () => {
    expect(objectifAtteint(1, 1, 'normal', null, false)).toBeNull()
    expect(objectifAtteint(null, null, 'normal', 7_200_000, false)).toBeNull()
  })
})

describe('le tableau de la semaine', () => {
  const s = semaine({
    '1': releve([j('u1', 'Zoé', 9_000_000), j('u2', 'adam', 4_000_000), j('x', 'Ennemi', 1, 'B')]),
    '2': releve([j('u1', 'Zoé', 1_000_000)]),
    total: releve([j('u3', 'Bob', 0)]),
  })

  it('ne garde que notre alliance, par alliance_id, triée par nom', () => {
    expect(membresVs(s).map((m) => m.nom)).toEqual(['adam', 'Bob', 'Zoé'])
  })

  it('applique modes, dérogations et objectifs, et laisse les jours non relevés à « — »', () => {
    const r = reglageVide()
    r.modes[0] = 'eco'
    r.derogations.u2 = [true, false, false, false, false, false]
    const lignes = lignesTrainVs(s, r, OBJECTIFS_DEFAUT)
    const zoe = lignes.find((l) => l.uid === 'u1')!
    const adam = lignes.find((l) => l.uid === 'u2')!
    expect(zoe.jours[0]).toMatchObject({ brut: 9_000_000, retenu: 7_200_000, atteint: true })
    expect(zoe.jours[1]).toMatchObject({ brut: 1_000_000, retenu: 1_000_000, atteint: false })
    expect(zoe.jours[2]).toMatchObject({ brut: null, retenu: null, atteint: null })
    expect(zoe.total).toBe(8_200_000)
    expect(zoe.somme).toBe(8_200_000)
    // Absent d'un jour relevé : il a marqué 0.
    expect(adam.jours[1]).toMatchObject({ brut: 0, atteint: false })
    // Dérogation : le jour compte comme atteint, le score reste le sien.
    expect(adam.jours[0]).toMatchObject({ retenu: 4_000_000, atteint: true, derogation: true })
  })

  it('l’économie de la semaine plafonne le TOTAL, et rien quand elle est vide', () => {
    const r = reglageVide()
    expect(lignesTrainVs(s, r, OBJECTIFS_DEFAUT).find((l) => l.uid === 'u1')!.total).toBe(
      10_000_000,
    )
    r.eco = 8_000_000
    const zoe = lignesTrainVs(s, r, OBJECTIFS_DEFAUT).find((l) => l.uid === 'u1')!
    expect(zoe.somme).toBe(10_000_000)
    expect(zoe.total).toBe(8_000_000)
  })

  it('juge aussi le samedi, et pas un samedi laissé sans objectif', () => {
    const s2 = semaine({ '6': releve([j('u1', 'Zoé', 10)]) })
    expect(lignesTrainVs(s2, reglageVide(), OBJECTIFS_DEFAUT)[0].jours[5].atteint).toBe(false)
    const sansSamedi = [...OBJECTIFS_DEFAUT.slice(0, 5), null]
    expect(lignesTrainVs(s2, reglageVide(), sansSamedi)[0].jours[5].atteint).toBeNull()
  })

  it('ne devine pas nos joueurs sans allianceId', () => {
    expect(membresVs({ ...s, allianceId: '' })).toEqual([])
  })
})

describe('les nombres saisis', () => {
  it.each([
    ['7 200 000', 7_200_000],
    ['7200000', 7_200_000],
    ['7.200.000', 7_200_000],
    ['7,2M', 7_200_000],
    ['850k', 850_000],
    ['1,5 Md', 1_500_000_000],
    ['1234,5', 1235],
  ])('%s → %d', (t, v) => expect(nombreSaisi(t)).toBe(v))

  it('un vide ou un texte n’est pas un zéro', () => {
    expect(nombreSaisi('')).toBeNull()
    expect(nombreSaisi('beaucoup')).toBeNull()
  })
})

describe('le gabarit T1', () => {
  const membres = [
    { uid: 'u1', nom: 'Zoé' },
    { uid: 'u2', nom: 'Le "Duc"; 2' },
  ]

  it('exporte Pseudo / Puissance T1, prérempli, lisible par Excel', () => {
    const csv = gabaritT1(membres, { u1: 42 })
    expect(csv.startsWith('﻿Pseudo;Puissance T1\r\n')).toBe(true)
    expect(csv).toContain('Zoé;42\r\n')
    expect(csv).toContain('"Le ""Duc""; 2";\r\n')
  })

  it('relit son propre gabarit rempli', () => {
    const csv = gabaritT1(membres, { u1: 42 }).replace('; 2";', '; 2";1,5M')
    const r = lisImportT1(csv, membres)
    expect(r.valeurs).toEqual({ u1: 42, u2: 1_500_000 })
  })

  it('reconnaît les noms sans la casse, et nomme les inconnus, illisibles et vides', () => {
    const r = lisImportT1('Joueur,T1\nzoé ,100\nInconnu,5\nPersonne,\nZoé,abc\n', [
      ...membres,
      { uid: 'u3', nom: 'Personne' },
    ])
    expect(r.valeurs).toEqual({ u1: 100 })
    expect(r.inconnus).toEqual(['Inconnu'])
    expect(r.illisibles).toEqual(['Zoé'])
    expect(r.vides).toBe(1)
  })

  it('relit encore un ancien gabarit Joueur / T1, et les colonnes dans l’autre ordre', () => {
    expect(lisImportT1('Joueur;T1\nZoé;7\n', membres).valeurs).toEqual({ u1: 7 })
    expect(lisImportT1('Puissance T1;Pseudo\n8;Zoé\n', membres).valeurs).toEqual({ u1: 8 })
  })

  it('lit un collage tabulé depuis un tableur', () => {
    expect(lisCsv('Joueur\tT1\nZoé\t1 000\n')).toEqual([
      ['Joueur', 'T1'],
      ['Zoé', '1 000'],
    ])
  })
})

describe('typeSemaine et plafonne (2026-12-20)', () => {
  it('le plafond prime, puis un jour Push, sinon Normale', () => {
    const r = reglageVide()
    expect(typeSemaine(r)).toBe('normale')
    expect(typeSemaine({ ...r, modes: ['normal', 'push', 'normal', 'normal', 'normal', 'normal'] })).toBe('push')
    expect(typeSemaine({ ...r, eco: 100_000_000, modes: ['push', 'push', 'push', 'push', 'push', 'push'] })).toBe('eco')
    expect(typeSemaine(null)).toBe('normale')
  })
  it('plafonne garde le score exact à côté du score affiché', () => {
    expect(plafonne(259_466_316, 100_000_000)).toEqual({ affiche: 100_000_000, exact: 259_466_316, plafonne: true })
    expect(plafonne(80_000_000, 100_000_000)).toEqual({ affiche: 80_000_000, exact: 80_000_000, plafonne: false })
    expect(plafonne(80_000_000, null).plafonne).toBe(false)
  })
})
