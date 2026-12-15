import { describe, expect, it } from 'vitest'
import {
  datesDe,
  isoDeLigue,
  libelleLigue,
  ligueDe,
  liguesProposees,
  lundiDe,
  referenceDe,
  semaineOuverte,
} from './ligue'

describe('la ligue d’une semaine ISO', () => {
  it('respecte les deux repères du jeu', () => {
    expect(libelleLigue('2026-W51')).toBe('S40 – Semaine 1')
    expect(libelleLigue('2026-W50')).toBe('S39 – Semaine 4')
  })

  it('compte quatre semaines par ligue, dans les deux sens', () => {
    expect(ligueDe('2026-W47')).toEqual({ ligue: 39, semaine: 1 })
    expect(ligueDe('2026-W46')).toEqual({ ligue: 38, semaine: 4 })
  })

  it('traverse l’année : 2026 a une semaine 53', () => {
    expect(libelleLigue('2026-W53')).toBe('S40 – Semaine 3')
    expect(libelleLigue('2027-W01')).toBe('S40 – Semaine 4')
    expect(libelleLigue('2027-W02')).toBe('S41 – Semaine 1')
  })

  it('l’aller-retour est exact sur dix ans', () => {
    for (let n = -200; n < 320; n++) {
      const ligue = 40 + Math.floor(n / 4)
      const semaine = (((n % 4) + 4) % 4) + 1
      const iso = isoDeLigue(ligue, semaine)
      expect(lundiDe(iso)).toBe(Date.UTC(2026, 11, 14) + n * 7 * 86_400_000)
      expect(ligueDe(iso)).toEqual({ ligue, semaine })
    }
  })

  it('rend une semaine mal formée telle quelle', () => {
    expect(ligueDe('n’importe quoi')).toBeNull()
    expect(libelleLigue('')).toBe('(semaine inconnue)')
    expect(datesDe('x')).toBe('')
  })

  it('donne les dates, du lundi au dimanche', () => {
    expect(datesDe('2026-W51')).toBe('14/12 au 20/12')
    expect(datesDe('2026-W53')).toBe('28/12 au 03/01')
  })
})

describe('la semaine de référence de l’évolution', () => {
  it('est la semaine 4 de la ligue précédente, pour les quatre semaines', () => {
    for (const iso of ['2026-W51', '2026-W52', '2026-W53', '2027-W01']) {
      expect(referenceDe(iso)).toBe('2026-W50')
    }
    expect(referenceDe('2027-W02')).toBe('2027-W01')
    expect(referenceDe('2026-W50')).toBe('2026-W46')
  })
})

describe('le sélecteur', () => {
  it('propose toutes les ligues, sans trou, la plus récente d’abord', () => {
    expect(liguesProposees(['2026-W51', '2026-W40'])).toEqual([40, 39, 38, 37])
    expect(liguesProposees([])).toEqual([])
  })

  it('ouvre la semaine en cours, sinon la dernière publiée', () => {
    expect(semaineOuverte(null, ['2026-W50', '2026-W51'], '2026-W51')).toBe('2026-W51')
    expect(semaineOuverte(null, ['2026-W49', '2026-W50'], '2026-W51')).toBe('2026-W50')
    expect(semaineOuverte(null, [], '2026-W51')).toBe('2026-W51')
    expect(semaineOuverte('2026-W47', ['2026-W51'], '2026-W51')).toBe('2026-W47')
  })
})
