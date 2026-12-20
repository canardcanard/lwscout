import { describe, expect, it } from 'vitest'
import { fixeHoraire, horairesAlliance } from './train'

describe('les horaires de la flotte appartiennent à l’alliance', () => {
  it('renommer depuis une ligue vaut pour toutes les ligues de l’alliance', () => {
    fixeHoraire('al-a', 39, 0, '12:00')
    expect(horairesAlliance('al-a')).toEqual(['12:00', ''])
    fixeHoraire('al-a', 40, 1, '21:00')
    expect(horairesAlliance('al-a')).toEqual(['12:00', '21:00'])
  })

  it('une autre alliance garde les siens', () => {
    expect(horairesAlliance('al-b')).toEqual(['', ''])
  })

  it('le libellé est borné à 20 caractères', () => {
    fixeHoraire('al-c', 39, 0, 'x'.repeat(40))
    expect(horairesAlliance('al-c')[0]).toHaveLength(20)
  })
})
