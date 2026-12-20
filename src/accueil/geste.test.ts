import { describe, expect, it } from 'vitest'
import { auBord, SEUIL, traction } from './geste'

const el = (scrollTop: number, clientHeight: number, scrollHeight: number) =>
  ({ scrollTop, clientHeight, scrollHeight }) as unknown as Element

describe('geste vertical accueil ↔ détails', () => {
  it('ne part qu’au bord demandé', () => {
    expect(auBord(el(0, 500, 1200), 'bas')).toBe(true)
    expect(auBord(el(40, 500, 1200), 'bas')).toBe(false)
    expect(auBord(el(700, 500, 1200), 'haut')).toBe(true)
    expect(auBord(el(600, 500, 1200), 'haut')).toBe(false)
  })
  it('amortit la traction, dans le bon sens seulement', () => {
    expect(traction(100, 'bas')).toBeCloseTo(40)
    expect(traction(-100, 'bas')).toBe(0)
    expect(traction(-100, 'haut')).toBeCloseTo(-40)
    expect(traction(100, 'haut')).toBe(0)
    expect(Math.abs(traction(-1000, 'haut'))).toBe(90)
    expect(SEUIL).toBeGreaterThan(40)
  })
})
