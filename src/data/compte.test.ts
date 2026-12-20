import { describe, expect, it } from 'vitest'
import { classementCompte, compteSemaine } from './compte'
import { reglageVide, type ReglageSemaine } from './train'
import type { JoueurVs, ReleveVs, SemaineVs } from './types'

const j = (uid: string, score: number, aid = 'A', rang = 0): JoueurVs => ({
  rang,
  uid,
  nom: uid,
  score,
  tag: aid,
  alliance: aid,
  alliance_id: aid,
  serveur: 1,
})
const releve = (joueurs: JoueurVs[]): ReleveVs => ({ jour: 1, type: 0, quand: 1, somme: joueurs.reduce((t, x) => t + x.score, 0), joueurs })
const semaine = (jours: Record<string, ReleveVs>): SemaineVs => ({
  id: 'x',
  semaineIso: '2026-W48',
  royaume: 1,
  allianceId: 'A',
  alliance: 'A',
  tag: 'A',
  publieAt: null,
  publiePar: 'bot',
  source: 'apk',
  jours,
})
const eco = (jours: number[], plafond: number | null = null): ReglageSemaine => ({
  ...reglageVide(),
  eco: plafond,
  modes: reglageVide().modes.map((_, i) => (jours.includes(i) ? 'eco' : 'normal')),
})

// Lundi en Éco : « barista » dépasse les 7,2 M, « deroza » s'arrête au blocage.
const s = semaine({
  '1': releve([j('barista', 9_000_000), j('deroza', 7_200_000), j('ennemi', 9_500_000, 'B')]),
  '2': releve([j('barista', 1_000_000), j('deroza', 2_000_000)]),
  total: releve([j('barista', 10_000_000, 'A', 1), j('deroza', 9_200_000, 'A', 2), j('ennemi', 9_500_000, 'B', 3)]),
})

describe('les points comptés', () => {
  it("retire l'excédent des jours Éco du cumul de la semaine", () => {
    expect(compteSemaine(10_000_000, s, 'barista', eco([0]))).toBe(8_200_000)
    expect(compteSemaine(9_200_000, s, 'deroza', eco([0]))).toBe(9_200_000)
  })
  it("plafonne ensuite à l'économie de la semaine", () => {
    expect(compteSemaine(10_000_000, s, 'barista', eco([0], 8_000_000))).toBe(8_000_000)
  })
  it('classe sur les points RÉELS, les points comptés ne servent qu’à l’affichage', () => {
    const c = classementCompte(s.jours.total, 'A', 'A', 'total', s, eco([0]))
    expect(c.map((x) => [x.uid, x.score, x.compte, x.rang])).toEqual([
      ['barista', 10_000_000, 8_200_000, 1],
      ['deroza', 9_200_000, 9_200_000, 2],
    ])
  })
  it("ne touche pas l'adversaire, et bloque le jour Éco lui-même", () => {
    const c = classementCompte(s.jours['1'], '', 'A', '1', s, eco([0]))
    expect(c.map((x) => [x.uid, x.compte])).toEqual([
      ['ennemi', 9_500_000],
      ['barista', 7_200_000],
      ['deroza', 7_200_000],
    ])
  })
  it('sans règle, le classement du jeu est gardé tel quel', () => {
    const c = classementCompte(s.jours.total, 'A', 'A', 'total', s, reglageVide())
    expect(c.map((x) => [x.uid, x.rang])).toEqual([
      ['barista', 1],
      ['deroza', 2],
    ])
  })
})
