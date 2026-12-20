import { afterEach, describe, expect, it } from 'vitest'
import {
  choisisLangue,
  DICTIONNAIRES,
  emojiDrapeau,
  fixeLangueCourante,
  LANGUES,
  langueDuNavigateur,
  langueDuPays,
  nomDuJour,
  t,
} from '.'
import { fr } from './dictionnaires/fr'

afterEach(() => fixeLangueCourante('fr'))

describe('choix de la langue', () => {
  it('le drapeau du joueur donne la langue', () => {
    expect(langueDuPays('FR')).toBe('fr')
    expect(langueDuPays('br')).toBe('pt')
    expect(langueDuPays('TW')).toBe('zh')
    expect(langueDuPays('MX')).toBe('es')
    expect(langueDuPays('XX')).toBeNull()
    expect(langueDuPays('')).toBeNull()
  })

  it('le navigateur sert de repli, sous-région ignorée', () => {
    expect(langueDuNavigateur(['pl-PL', 'pt-PT'])).toBe('pt')
    expect(langueDuNavigateur(['pl'])).toBeNull()
  })

  it('ordre : manuel, navigateur, drapeau, anglais', () => {
    expect(choisisLangue({ manuel: 'ja', pays: 'FR', navigateur: ['de'] })).toEqual({ langue: 'ja', origine: 'manuel' })
    expect(choisisLangue({ manuel: null, pays: 'KR', navigateur: ['de'] })).toEqual({ langue: 'de', origine: 'navigateur' })
    expect(choisisLangue({ manuel: null, pays: 'KR', navigateur: ['pl'] })).toEqual({ langue: 'ko', origine: 'drapeau' })
    expect(choisisLangue({ manuel: null, pays: 'XX', navigateur: ['de'] })).toEqual({
      langue: 'de',
      origine: 'navigateur',
    })
    expect(choisisLangue({ manuel: null, pays: null, navigateur: ['pl'] })).toEqual({ langue: 'en', origine: 'defaut' })
  })

  it('emoji du drapeau', () => {
    expect(emojiDrapeau('fr')).toBe('🇫🇷')
    expect(emojiDrapeau('EU1')).toBe('')
  })
})

describe('dictionnaires', () => {
  const cles = Object.keys(fr)

  it('douze langues', () => {
    expect(LANGUES).toHaveLength(12)
    expect(Object.keys(DICTIONNAIRES)).toHaveLength(12)
  })

  for (const { code } of LANGUES) {
    it(`${code} : toutes les clés, mêmes variables`, () => {
      const d = DICTIONNAIRES[code]
      expect(Object.keys(d).sort()).toEqual([...cles].sort())
      for (const c of cles) {
        const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort()
        expect(vars(d[c as keyof typeof fr]), `${code} ${c}`).toEqual(vars(fr[c as keyof typeof fr]))
      }
    })
  }

  it('aucune langue étrangère ne recopie le français mot pour mot sur les phrases', () => {
    for (const { code } of LANGUES) {
      if (code === 'fr') continue
      const recopies = Object.entries(fr).filter(
        ([c, v]) => v.length > 25 && DICTIONNAIRES[code][c as keyof typeof fr] === v,
      )
      expect(recopies.map(([c]) => c), code).toEqual([])
    }
  })
})

describe('t()', () => {
  it('français par défaut, interpolation', () => {
    expect(t('ligue.libelle', { l: 40, s: 1 })).toBe('S40 – Semaine 1')
  })

  it('suit la langue courante', () => {
    fixeLangueCourante('en')
    expect(t('ligue.libelle', { l: 40, s: 1 })).toBe('S40 – Week 1')
    expect(nomDuJour(0)).toBe('Monday')
  })
})
