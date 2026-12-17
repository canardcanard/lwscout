import { describe, expect, it } from 'vitest'
import { adoucit, valeurA } from './ChiffreAnime'

describe('ChiffreAnime — la courbe', () => {
  it('part de 0 et finit à 1, sans dépasser', () => {
    expect(adoucit(0)).toBe(0)
    expect(adoucit(1)).toBe(1)
    expect(adoucit(2)).toBe(1)
    expect(adoucit(-1)).toBe(0)
  })

  it('est monotone : un chiffre qui monte ne redescend jamais en route', () => {
    let avant = -1
    for (let i = 0; i <= 100; i++) {
      const v = valeurA(0, 2_582_311_603, i / 100)
      expect(v).toBeGreaterThanOrEqual(avant)
      avant = v
    }
  })

  it('se pose EXACTEMENT sur la valeur à la fin, dans les deux sens', () => {
    expect(valeurA(0, 655_001_215, 1)).toBe(655_001_215)
    expect(valeurA(900, 120, 1.4)).toBe(120)
    expect(valeurA(5, 5, 0.5)).toBe(5)
  })
})
