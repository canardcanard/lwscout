/**
 * L'ACCÈS PAR UID — ce qui ferait mentir le site si on se trompait :
 *   • ouvrir une alliance sans UID, ou celle d'en face du duel ;
 *   • garder l'ancienne alliance d'un joueur qui a changé ;
 *   • ouvrir l'administration à un R3, ou la fermer à un R4.
 */

import { describe, expect, it } from 'vitest'
import { accesDe, estR4R5, libelleRang, peutAdministrer } from './acces'
import type { SemaineDons, SemaineVs } from './types'

const R4 = '1205219259001524'
const R3 = '1133128001001524'
const ADVERSE = '1777777777001524'
const INCONNU = '1299999999001524'

function dons(over: Partial<SemaineDons> = {}): SemaineDons {
  return {
    id: 'ehpad-wrgs_2026_51',
    semaineIso: '2026-W51',
    annee: 2026,
    semaine: 51,
    allianceId: 'aid-epad',
    alliance: 'EHPAD WRGS',
    tag: 'EPAD',
    publieAt: 1_000,
    publiePar: R3,
    source: 'apk-passif',
    releveAt: null,
    membres: {
      [R4]: { uid: R4, nom: 'Floflolerigolo', weekly: 0, weeklyDonateTime: 0, rang: 4 },
      [R3]: { uid: R3, nom: 'Guevariño', weekly: 0, weeklyDonateTime: 0, rang: 3 },
    },
    jours: {},
    ...over,
  }
}

function vs(over: Partial<SemaineVs> = {}): SemaineVs {
  return {
    id: 'ehpad-wrgs_2026_51',
    semaineIso: '2026-W51',
    royaume: 8193,
    allianceId: 'aid-epad',
    alliance: 'EHPAD WRGS',
    tag: 'EPAD',
    publieAt: 1_000,
    publiePar: R3,
    source: 'apk-archive',
    jours: {
      total: {
        jour: null,
        type: 1,
        quand: null,
        somme: 10,
        joueurs: [
          { rang: 1, uid: R3, nom: 'Guevariño', score: 5, tag: 'EPAD', alliance: 'EHPAD WRGS', alliance_id: 'aid-epad', serveur: 1524 },
          { rang: 2, uid: ADVERSE, nom: 'Adverse', score: 5, tag: 'ToPG', alliance: 'ToPG', alliance_id: 'aid-topg', serveur: 1524 },
        ],
      },
    },
    ...over,
  } as SemaineVs
}

describe('l’alliance ouverte par un UID', () => {
  it('par défaut, aucune', () => {
    expect(accesDe('', [dons()], [vs()]).etat).toBe('sans-uid')
    expect(accesDe('123', [dons()], [vs()]).etat).toBe('invalide')
  })

  it('un UID publié ouvre son alliance, avec son rang', () => {
    const a = accesDe(R4, [dons()], [vs()])
    expect(a).toMatchObject({ etat: 'membre', cle: 'aid-epad', rang: 4, donsDoc: 'ehpad-wrgs_2026_51' })
  })

  it('un UID absent n’ouvre rien — « chargement » tant que les flux ne sont pas prêts', () => {
    expect(accesDe(INCONNU, [dons()], [vs()]).etat).toBe('introuvable')
    expect(accesDe(INCONNU, [], [], true).etat).toBe('chargement')
  })

  it('l’adversaire du duel ouvre SA propre alliance, pas la nôtre', () => {
    const a = accesDe(ADVERSE, [dons()], [vs()])
    expect(a).toMatchObject({ etat: 'membre', cle: 'aid-topg', rang: 0, donsDoc: null })
  })

  it('le document le plus récent gagne : un changement d’alliance ferme l’ancienne', () => {
    const avant = dons({ id: 'old_2026_50', semaineIso: '2026-W50' })
    const apres = dons({
      id: 'neuve_2026_51',
      allianceId: 'aid-neuve',
      membres: { [R4]: { uid: R4, nom: 'Flo', weekly: 0, weeklyDonateTime: 0, rang: 2 } },
    })
    expect(accesDe(R4, [avant, apres], [])).toMatchObject({ cle: 'aid-neuve', rang: 2 })
  })

  it('trouvé en VS d’abord, le rang est repris des dons de la même alliance', () => {
    const vieuxDons = dons({ id: 'ehpad-wrgs_2026_50', semaineIso: '2026-W50' })
    const a = accesDe(R3, [vieuxDons], [vs({ semaineIso: '2026-W52' })])
    expect(a).toMatchObject({ cle: 'aid-epad', rang: 3, donsDoc: 'ehpad-wrgs_2026_50' })
  })

  it('un rang hors 1..5 est « inconnu »', () => {
    const d = dons({ membres: { [R4]: { uid: R4, nom: 'x', weekly: 0, weeklyDonateTime: 0, rang: 9 } } })
    expect(accesDe(R4, [d], [])).toMatchObject({ rang: 0 })
  })
})

describe('l’administration', () => {
  it('s’ouvre aux R4 et R5 sans mot de passe', () => {
    expect(peutAdministrer(accesDe(R4, [dons()], []), false)).toBe(true)
    expect(estR4R5(accesDe(R3, [dons()], []))).toBe(false)
  })

  it('reste fermée à un R3, et à un rang inconnu', () => {
    expect(peutAdministrer(accesDe(R3, [dons()], []), false)).toBe(false)
    expect(peutAdministrer(accesDe(ADVERSE, [dons()], [vs()]), false)).toBe(false)
  })

  it('le mot de passe l’ouvre à tous', () => {
    expect(peutAdministrer(accesDe(R3, [dons()], []), true)).toBe(true)
    expect(peutAdministrer({ etat: 'sans-uid' }, true)).toBe(true)
  })

  it('libellé du rang', () => {
    expect(libelleRang(5)).toBe('R5')
    expect(libelleRang(0)).toBe('rang inconnu')
  })
})

describe('le super-utilisateur', () => {
  it('administre sans être trouvé dans aucun relevé', () => {
    expect(peutAdministrer(accesDe('1105227670001524', [], []), false)).toBe(true)
  })
})
