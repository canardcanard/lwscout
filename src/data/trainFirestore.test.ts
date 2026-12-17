/**
 * LA SAUVEGARDE TRAIN — l'id du document et l'aller-retour d'un dossier, sans Firestore.
 */

import { describe, expect, it } from 'vitest'
import {
  corpsDossier,
  enDossier,
  idDossier,
  resultatsDe,
  type DossierLigue,
} from './trainFirestore'
import { reglageVide } from './train'

describe('l’id du document', () => {
  it('prend l’allianceId et la ligue', () => {
    expect(idDossier('016c26894efd43b3bcb70f18bfc05696', 40)).toBe(
      '016c26894efd43b3bcb70f18bfc05696_S40',
    )
  })
  it('réduit un nom d’alliance, sans se confondre avec un identifiant', () => {
    expect(idDossier('nom:EHPAD Wrgs à Paris', 40)).toBe('nom-ehpad-wrgs-a-paris_S40')
  })
})

describe('l’aller-retour d’un dossier', () => {
  const r = reglageVide()
  r.eco = 40_000_000
  r.modes[2] = 'push'
  r.derogations.u1 = [false, true, false, false, false, false]
  const d: DossierLigue = {
    objectifs: [7_200_000, null, 7_200_000, 7_200_000, 7_200_000, 5_000_000],
    semaines: { '2026-W51': r },
    trains: { horaires: ['12:00', ''], cases: { '1-0-0-c': { type: 'vs', rang: 1 } } },
    ineligibles: ['u9'],
  }

  it('relit exactement ce qu’il écrit', () => {
    const corps = corpsDossier('A', 40, d, {})
    expect(enDossier({ ...corps, enregistreAt: { toMillis: () => 42 } })).toEqual({
      dossier: d,
      enregistreAt: 42,
    })
  })

  it('retombe sur le défaut quand un champ est illisible, sans lever', () => {
    const lu = enDossier({
      objectifs: 'x',
      semaines: { w: { modes: ['turbo'], eco: 'beaucoup' } },
      t1: { u: 'abc' },
    })
    expect(lu.dossier.objectifs).toEqual([null, null, null, null, null, null])
    expect(lu.dossier.semaines.w.modes[0]).toBe('normal')
    expect(lu.dossier.semaines.w.eco).toBeNull()
    expect(lu.dossier).not.toHaveProperty('t1')
    expect(lu.dossier.ineligibles).toEqual([])
  })

  it('garde les inéligibles, sans doublon ni valeur qui ne soit pas un uid', () => {
    const lu = enDossier({ ineligibles: ['u1', 'u1', 3, 'u2'] })
    expect(lu.dossier.ineligibles).toEqual(['u1', 'u2'])
  })
})

describe('les résultats figés', () => {
  it('gardent le score retenu de chaque jour et le total plafonné', () => {
    const res = resultatsDe({
      '2026-W51': [
        {
          uid: 'u1',
          nom: 'Zoé',
          somme: 10,
          total: 8,
          jours: [{ brut: 10, retenu: 10, atteint: null, derogation: false }],
        },
      ],
    })
    expect(res).toEqual({ '2026-W51': { u1: { nom: 'Zoé', jours: [10], total: 8 } } })
  })
})
