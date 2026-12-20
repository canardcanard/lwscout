import { describe, expect, it } from 'vitest'
import { afficheHeure, douzeHeures, lisHeure } from './ChampHeure'

describe('le champ d’heure suit la langue du site', () => {
  it('24 h en français, allemand, japonais ; 12 h en anglais', () => {
    expect(douzeHeures('fr-FR')).toBe(false)
    expect(douzeHeures('de-DE')).toBe(false)
    expect(douzeHeures('ja-JP')).toBe(false)
    expect(douzeHeures('en-GB')).toBe(true)
  })
  it('affiche « 21:30 » ou « 9:30 PM »', () => {
    expect(afficheHeure('21:30', 'fr-FR')).toBe('21:30')
    expect(afficheHeure('21:30', 'en-GB')).toBe('9:30 PM')
    expect(afficheHeure('00:15', 'en-GB')).toBe('12:15 AM')
    expect(afficheHeure('12:00', 'en-GB')).toBe('12:00 PM')
  })
})

describe('lire ce qu’on tape', () => {
  it.each([
    ['2130', '21:30'], ['930', '09:30'], ['21', '21:00'], ['9', '09:00'], ['21h', '21:00'],
    ['21h30', '21:30'], ['21:30', '21:30'], ['21.30', '21:30'], ['0:05', '00:05'],
    ['9:30 pm', '21:30'], ['9pm', '21:00'], ['12am', '00:00'], ['12 PM', '12:00'], ['오후 9:30', '21:30'],
  ])('« %s » → %s', (s, v) => expect(lisHeure(s)).toBe(v))
  it.each(['', 'midi', '25:00', '21:60', '13pm', '2:3', '12345'])('« %s » est illisible', (s) => expect(lisHeure(s)).toBeNull())
})
