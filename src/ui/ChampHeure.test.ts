import { describe, expect, it } from 'vitest'
import { douzeHeures, libelleHeure } from './ChampHeure'

describe('le champ d’heure suit la langue du site', () => {
  it('24 h en français et en allemand, 12 h en anglais', () => {
    expect(douzeHeures('fr-FR')).toBe(false)
    expect(douzeHeures('de-DE')).toBe(false)
    expect(douzeHeures('en-US')).toBe(true)
    expect(douzeHeures('en-GB')).toBe(true)
    expect(douzeHeures('ja-JP')).toBe(false)
  })
  it('écrit l’heure dans le format de la langue', () => {
    expect(libelleHeure(21, 'fr-FR')).toBe('21')
    expect(libelleHeure(21, 'en-GB')).toMatch(/^9\s?PM$/)
    expect(libelleHeure(0, 'fr-FR')).toBe('00')
  })
})
