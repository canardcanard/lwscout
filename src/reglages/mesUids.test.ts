import { describe, expect, it } from 'vitest'
import { premierDeMesUids } from './uid'

const L = (uid: string, score: number) => ({ uid, score })

describe('premierDeMesUids — « le joueur » avec plusieurs UID', () => {
  const lignes = [L('a', 0), L('b', 120), L('c', 50)]

  it('retient le premier de mes UID qui a un score, dans l’ordre de MA liste', () => {
    expect(premierDeMesUids(['a', 'c', 'b'], lignes, (l) => l.score)?.uid).toBe('c')
  })
  it('à défaut de score, le premier qui figure', () => {
    expect(premierDeMesUids(['z', 'a'], lignes, (l) => l.score)?.uid).toBe('a')
  })
  it('aucun de mes UID dans le classement : rien', () => {
    expect(premierDeMesUids(['z'], lignes, (l) => l.score)).toBeUndefined()
    expect(premierDeMesUids([], lignes)).toBeUndefined()
  })
  it('sans fonction de score, le premier qui figure', () => {
    expect(premierDeMesUids(['c', 'b'], lignes)?.uid).toBe('c')
  })
})
