/**
 * LE SUIVI DE L'ALLIANCE — jours, totaux, évolution entre ligues et tri, vérifiés sur la
 * forme du contrat (SCHEMA.md §4 quinquies).
 *
 * Ce qui fait MENTIR un écran quand on se trompe :
 *   • prendre la date civile pour le jour de jeu (avant 03:00, c'est encore la veille) ;
 *   • écrire 0 pour un jour jamais relevé, ou une date de 1970 pour « aucun don » ;
 *   • afficher une évolution « 0 » quand la semaine de référence n'a pas de relevé.
 *
 * Les instants sont construits en heure LOCALE (`new Date(a, m, j, h)`) : le calcul du jour
 * de jeu est local, le test l'est aussi — il passe quel que soit le fuseau de la machine.
 */

import { describe, expect, it } from 'vitest'
import {
  alliancesDesDocs,
  allianceSuivieRetenue,
  cleTriDons,
  cleTriPuissance,
  jourDeJeu,
  joursDonsManquants,
  lignesDons,
  lignesPuissance,
  puissancesDe,
  semainesDonsDe,
  sommeDe,
  totalDe,
} from './membres'
import { PUISSANCES, SEMAINES_DONS } from './fixtures'
import { trie } from '../ui/tableau'
import type { PuissanceAlliance, SemaineDons } from './types'

const local = (j: number, h: number, m = 0) => new Date(2026, 11, j, h, m).getTime()

const FLO = '1205219259001524'
const GUE = '1133128001001524'
const NOUVEAU = '1299999999001524'

function semaine(over: Partial<SemaineDons> = {}): SemaineDons {
  return {
    id: 'ehpad-wrgs_2026_51',
    semaineIso: '2026-W51',
    annee: 2026,
    semaine: 51,
    allianceId: 'aid-epad',
    alliance: 'EHPAD WRGS',
    tag: 'EPAD',
    publieAt: local(15, 10, 44),
    publiePar: GUE,
    source: 'apk-passif',
    releveAt: Math.floor(local(15, 10, 42) / 1000),
    membres: {
      [FLO]: { uid: FLO, nom: 'Floflolerigolo', weekly: 11_400, weeklyDonateTime: local(15, 9, 12), rang: 4 },
      [GUE]: { uid: GUE, nom: 'Guevariño', weekly: 3_500, weeklyDonateTime: 0, rang: 1 },
    },
    jours: {
      '1': { [FLO]: 6_500, [GUE]: 0 },
      '2': { [FLO]: 4_900, [GUE]: 3_500 },
    },
    ...over,
  }
}

describe('le jour de jeu', () => {
  it('donne la semaine ISO et le jour (lundi = 1)', () => {
    expect(jourDeJeu(local(15, 12))).toEqual({ semaineIso: '2026-W51', jour: '2' })
    expect(jourDeJeu(local(20, 12))).toEqual({ semaineIso: '2026-W51', jour: '7' })
    expect(jourDeJeu(local(21, 12))).toEqual({ semaineIso: '2026-W52', jour: '1' })
  })

  it('compte encore la veille avant la bascule de 03:00', () => {
    expect(jourDeJeu(local(15, 2, 30)).jour).toBe('1')
    expect(jourDeJeu(local(15, 3, 30)).jour).toBe('2')
    // Lundi 01:00 appartient encore au dimanche de la semaine précédente.
    expect(jourDeJeu(local(14, 1))).toEqual({ semaineIso: '2026-W50', jour: '7' })
  })

  it('traverse le changement d’année selon ISO 8601', () => {
    // Le 1er janvier 2027 est un vendredi : il appartient à la semaine 53 de 2026.
    expect(jourDeJeu(new Date(2027, 0, 1, 12).getTime())).toEqual({ semaineIso: '2026-W53', jour: '5' })
    expect(jourDeJeu(new Date(2027, 0, 4, 12).getTime())).toEqual({ semaineIso: '2027-W01', jour: '1' })
  })
})

describe('les jours manquants', () => {
  it('nomme les jours PASSÉS sans relevé, jamais aujourd’hui ni demain', () => {
    const s = semaine({ jours: { '2': { [FLO]: 4_900 } } })
    expect(joursDonsManquants(s, local(15, 12))).toEqual(['1'])
    expect(joursDonsManquants(s, local(17, 12))).toEqual(['1', '3'])
    expect(joursDonsManquants(s, local(22, 12))).toEqual(['1', '3', '4', '5', '6', '7'])
  })
})

describe('les lignes de dons', () => {
  it('reprend le total de `membres`, et le détail des 7 jours', () => {
    const l = lignesDons(semaine()).find((x) => x.uid === FLO)!
    expect(l.weekly).toBe(11_400)
    expect(l.jours).toEqual([6_500, 4_900, null, null, null, null, null])
  })

  it('« aucun don » (0) n’est pas une date', () => {
    const gue = lignesDons(semaine()).find((x) => x.uid === GUE)!
    expect(gue.dernierDon).toBeNull()
    const flo = lignesDons(semaine()).find((x) => x.uid === FLO)!
    expect(flo.dernierDon).toBe(local(15, 9, 12))
  })

  it('n’écarte pas un uid présent dans un jour mais absent de `membres`', () => {
    const s = semaine({ jours: { '2': { [FLO]: 4_900, [NOUVEAU]: 700 } } })
    const n = lignesDons(s).find((x) => x.uid === NOUVEAU)!
    expect(n.nom).toBe(NOUVEAU)
    expect(n.jours[1]).toBe(700)
    expect(n.weekly).toBe(0)
  })

  it('vaut 0 pour un membre absent d’un jour relevé, « — » pour un jour jamais relevé', () => {
    const gue = lignesDons(semaine({ jours: { '1': { [FLO]: 6_500 } } })).find((x) => x.uid === GUE)!
    expect(gue.jours).toEqual([0, null, null, null, null, null, null])
  })

  it('totalise un jour, et rend « — » pour un jour jamais relevé', () => {
    expect(totalDe([4_900, 3_500, null])).toBe(8_400)
    expect(totalDe([null, null])).toBeNull()
    expect(totalDe([0, null])).toBe(0)
  })

  it('somme une colonne en ignorant les cases inconnues', () => {
    expect(sommeDe([1, null, 2])).toBe(3)
  })
})

describe('le tri des dons', () => {
  const lignes = lignesDons(SEMAINES_DONS[0])

  it('trie par total décroissant par défaut : Floflolerigolo en tête', () => {
    const t = trie(lignes, (l) => cleTriDons(l, 'weekly'), 'desc')
    expect(t.map((l) => l.nom).slice(0, 4)).toEqual([
      'Floflolerigolo',
      'Saliberne 2',
      'XVI Tolveik',
      'Boubou Scuba 2',
    ])
    expect(t[0].weekly).toBe(11_400)
  })

  it('trie un jour (mardi) : Floflo 4 900, Guevariño 3 500, Saliberne 2 200', () => {
    const t = trie(lignes, (l) => cleTriDons(l, '2'), 'desc')
    expect(t.slice(0, 3).map((l) => [l.nom, l.jours[1]])).toEqual([
      ['Floflolerigolo', 4_900],
      ['Guevariño', 3_500],
      ['Saliberne 2', 2_200],
    ])
  })

  it('trie les noms sans tenir compte des accents ni de la casse', () => {
    const t = trie(lignes, (l) => cleTriDons(l, 'nom'), 'asc')
    expect(t[0].nom).toBe('allmighty78')
  })
})

// ───────────────────────────────────────────────────────────────── la puissance

const membre = (uid: string, heroPower: number | null) => ({
  uid,
  nom: uid === FLO ? 'Floflolerigolo' : 'Guevariño',
  heroPower,
  armyPower: uid === FLO ? 36_057_950 : null,
  power: null,
  lv: 30,
})

function puissanceDoc(
  semaineIso: string,
  flo: number | null,
  over: Partial<PuissanceAlliance> = {},
): PuissanceAlliance {
  return {
    id: `ehpad-wrgs_${semaineIso}`,
    semaineIso,
    allianceId: 'aid-epad',
    alliance: 'EHPAD WRGS',
    tag: 'EPAD',
    publieAt: local(15, 10, 44),
    publiePar: GUE,
    source: 'apk-passif',
    releveAt: Math.floor(local(15, 10, 41) / 1000),
    membres: { [FLO]: membre(FLO, flo), [GUE]: membre(GUE, 21_874_300) },
    jours: {},
    ...over,
  }
}

describe('l’évolution de la puissance héros', () => {
  it('compare à la semaine de référence, membre par membre', () => {
    const ref = puissanceDoc('2026-W50', 79_000_000)
    const flo = lignesPuissance(puissanceDoc('2026-W51', 80_111_650), ref).find((l) => l.uid === FLO)!
    expect(flo.evolution).toBe(1_111_650)
  })

  it('rend « — » sans relevé de référence, jamais 0', () => {
    const l = lignesPuissance(puissanceDoc('2026-W51', 80_111_650), undefined)
    expect(l.every((x) => x.evolution === null)).toBe(true)
    expect(totalDe(l.map((x) => x.evolution))).toBeNull()
  })

  it('rend « — » pour un membre absent, ou sans puissance, dans la référence', () => {
    const p = puissanceDoc('2026-W51', 80_111_650)
    const sansFlo = puissanceDoc('2026-W50', 1, { membres: { [GUE]: membre(GUE, 20_000_000) } })
    const l = lignesPuissance(p, sansFlo)
    expect(l.find((x) => x.uid === FLO)!.evolution).toBeNull()
    expect(l.find((x) => x.uid === GUE)!.evolution).toBe(1_874_300)
    expect(lignesPuissance(p, puissanceDoc('2026-W50', null)).find((x) => x.uid === FLO)!.evolution).toBeNull()
  })

  it('sur les fixtures : Ondine77, arrivée après la référence, n’a pas d’évolution', () => {
    const l = lignesPuissance(PUISSANCES[0], PUISSANCES[1])
    expect(l.find((x) => x.nom === 'Ondine77')!.evolution).toBeNull()
    expect(l.find((x) => x.nom === 'Floflolerigolo')!.evolution).toBeGreaterThan(0)
  })
})

describe('un relevé de puissance par semaine', () => {
  const ancien = puissanceDoc('', 1, { id: 'ehpad-wrgs' })

  it('range l’ancien document unique dans la semaine de son relevé', () => {
    expect([...puissancesDe([ancien], 'aid-epad').keys()]).toEqual(['2026-W51'])
  })

  it('le document par semaine l’emporte sur l’ancien, même publié avant lui', () => {
    const neuf = puissanceDoc('2026-W51', 2, { publieAt: 1 })
    expect(puissancesDe([ancien, neuf], 'aid-epad').get('2026-W51')).toBe(neuf)
  })

  it('ne mélange pas les alliances', () => {
    const autre = puissanceDoc('2026-W50', 3, { allianceId: 'aid-autre' })
    expect([...puissancesDe([autre, ancien], 'aid-epad').keys()]).toEqual(['2026-W51'])
  })
})

describe('le tri de la puissance', () => {
  it('trie par puissance héros décroissante par défaut', () => {
    const l = lignesPuissance(PUISSANCES[0], PUISSANCES[1])
    const t = trie(l, (x) => cleTriPuissance(x, 'heroPower'), 'desc')
    expect(t[0].nom).toBe('Kalimera')
    expect(t[1].nom).toBe('Floflolerigolo')
    expect(t[1].heroPower).toBe(80_111_650)
  })

  it('range une puissance inconnue en bas, jamais en tête d’un tri croissant', () => {
    const p = puissanceDoc('2026-W51', 1)
    const t = trie(lignesPuissance(p, undefined), (x) => cleTriPuissance(x, 'armyPower'), 'asc')
    expect(t[t.length - 1].armyPower).toBeNull()
  })

  it('range une évolution inconnue en bas', () => {
    const l = lignesPuissance(PUISSANCES[0], PUISSANCES[1])
    const t = trie(l, (x) => cleTriPuissance(x, 'evolution'), 'desc')
    expect(t[t.length - 1].evolution).toBeNull()
  })
})

describe('quelle alliance on regarde', () => {
  const autre: SemaineDons = semaine({ id: 'autre_2026_51', allianceId: 'aid-autre', alliance: 'Autre', tag: 'AUT', publieAt: 1 })

  it('groupe par allianceId, la plus fraîchement publiée d’abord', () => {
    const a = alliancesDesDocs([autre, semaine(), semaine({ id: 'ehpad-wrgs_2026_50', semaineIso: '2026-W50' })])
    expect(a.map((x) => x.cle)).toEqual(['aid-epad', 'aid-autre'])
    expect(a[0].documents).toBe(2)
  })

  it('retombe sur la première alliance quand le choix mémorisé ne publie plus', () => {
    const a = alliancesDesDocs([semaine(), autre])
    expect(allianceSuivieRetenue(a, 'aid-autre')!.cle).toBe('aid-autre')
    expect(allianceSuivieRetenue(a, 'aid-disparue')!.cle).toBe('aid-epad')
    expect(allianceSuivieRetenue([], '')).toBeNull()
  })

  it('liste les semaines d’une alliance, la plus récente d’abord', () => {
    const s = semainesDonsDe([semaine({ id: 'x_2026_50', semaineIso: '2026-W50' }), semaine(), autre], 'aid-epad')
    expect(s.map((x) => x.semaineIso)).toEqual(['2026-W51', '2026-W50'])
  })
})
