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

describe('molette en bas de l’accueil', () => {
  it('un geste qui commence au bord et dépasse le seuil est pris', async () => {
    const { moletteAuBord, SEUIL_MOLETTE } = await import('./geste')
    const f = moletteAuBord()
    let pris = false
    for (let k = 0; k < 10 && !pris; k++) pris = f(SEUIL_MOLETTE / 4, 1000 + k * 16, true)
    expect(pris).toBe(true)
  })
  it('l’inertie qui amène la page en bas ne déclenche rien, un nouveau geste oui', async () => {
    const { moletteAuBord } = await import('./geste')
    const f = moletteAuBord()
    // Défilement continu : pas au bord, puis au bord sans pause.
    for (let k = 0; k < 10; k++) expect(f(50, k * 16, false)).toBe(false)
    for (let k = 10; k < 40; k++) expect(f(50, k * 16, true)).toBe(false)
    // Pause, puis nouveau geste au bord.
    let pris = false
    for (let k = 0; k < 10 && !pris; k++) pris = f(50, 2000 + k * 16, true)
    expect(pris).toBe(true)
  })
  it('vers le haut, rien', async () => {
    const { moletteAuBord } = await import('./geste')
    const f = moletteAuBord()
    for (let k = 0; k < 20; k++) expect(f(-50, k * 16, true)).toBe(false)
  })
})
