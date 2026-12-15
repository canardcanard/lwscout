/**
 * LE SUIVI DE L'ALLIANCE — Daily, Weekly, évolution sur 7 jours et tri, vérifiés sur la
 * forme du contrat (SCHEMA.md §4 quinquies).
 *
 * Ce qui fait MENTIR un écran quand on se trompe :
 *   • lire le Daily d'aujourd'hui sur une semaine passée ;
 *   • prendre la date civile pour le jour de jeu (avant 03:00, c'est encore la veille) ;
 *   • écrire 0 pour un jour jamais relevé, ou une date de 1970 pour « aucun don » ;
 *   • comparer la puissance à elle-même (aucun historique antérieur ⇒ évolution « 0 »).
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
  dateReference,
  ecartJours,
  jourDaily,
  jourDeJeu,
  libelleRang,
  lignesDons,
  lignesPuissance,
  semainesDonsDe,
  sommeDe,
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

describe('le Daily', () => {
  it('lit le jour de jeu courant sur la semaine courante', () => {
    const s = semaine()
    expect(jourDaily(s, local(15, 12))).toEqual({ cle: '2', aujourdhui: true })
    const l = lignesDons(s, local(15, 12)).find((x) => x.uid === FLO)!
    expect(l.daily).toBe(4_900)
  })

  it('retombe sur le dernier jour présent quand la semaine n’est pas la courante', () => {
    const s = semaine()
    // Mardi de la semaine suivante : la W51 n'a pas de « jour courant ».
    expect(jourDaily(s, local(22, 12))).toEqual({ cle: '2', aujourdhui: false })
    expect(lignesDons(s, local(22, 12)).find((x) => x.uid === GUE)!.daily).toBe(3_500)
  })

  it('retombe aussi sur le dernier jour présent si aujourd’hui n’est pas encore relevé', () => {
    // Mercredi de la W51, mais le document s'arrête à mardi.
    expect(jourDaily(semaine(), local(16, 12))).toEqual({ cle: '2', aujourdhui: false })
  })

  it('vaut 0 pour un membre absent d’un jour relevé, et rien sans aucun jour', () => {
    const s = semaine({ jours: { '1': { [FLO]: 6_500 } } })
    const gue = lignesDons(s, local(15, 12)).find((x) => x.uid === GUE)!
    expect(gue.daily).toBe(0)
    const vide = lignesDons(semaine({ jours: {} }), local(15, 12))
    expect(vide.every((l) => l.daily === null)).toBe(true)
  })
})

describe('les lignes de dons', () => {
  it('reprend Weekly et rang de `membres`, et le détail des 7 jours', () => {
    const l = lignesDons(semaine(), local(15, 12)).find((x) => x.uid === FLO)!
    expect(l.weekly).toBe(11_400)
    expect(l.rang).toBe(4)
    expect(l.jours).toEqual([6_500, 4_900, null, null, null, null, null])
  })

  it('« aucun don » (0) n’est pas une date', () => {
    const gue = lignesDons(semaine(), local(15, 12)).find((x) => x.uid === GUE)!
    expect(gue.dernierDon).toBeNull()
    const flo = lignesDons(semaine(), local(15, 12)).find((x) => x.uid === FLO)!
    expect(flo.dernierDon).toBe(local(15, 9, 12))
  })

  it('n’écarte pas un uid présent dans un jour mais absent de `membres`', () => {
    const s = semaine({ jours: { '2': { [FLO]: 4_900, [NOUVEAU]: 700 } } })
    const n = lignesDons(s, local(15, 12)).find((x) => x.uid === NOUVEAU)!
    expect(n.nom).toBe(NOUVEAU)
    expect(n.daily).toBe(700)
    expect(n.weekly).toBe(0)
  })

  it('libelle les rangs R1…R5 et rien d’autre', () => {
    expect(libelleRang(1)).toBe('R1')
    expect(libelleRang(5)).toBe('R5')
    expect(libelleRang(0)).toBe('—')
    expect(libelleRang(6)).toBe('—')
  })

  it('somme une colonne en ignorant les cases inconnues', () => {
    expect(sommeDe([1, null, 2])).toBe(3)
  })
})

describe('le tri des dons', () => {
  const lignes = lignesDons(SEMAINES_DONS[0], local(15, 12))

  it('trie par Weekly décroissant par défaut : Floflolerigolo en tête', () => {
    const t = trie(lignes, (l) => cleTriDons(l, 'weekly'), 'desc')
    expect(t.map((l) => l.nom).slice(0, 4)).toEqual([
      'Floflolerigolo',
      'Saliberne 2',
      'XVI Tolveik',
      'Boubou Scuba 2',
    ])
    expect(t[0].weekly).toBe(11_400)
  })

  it('trie le Daily du jour (mardi) : Floflo 4 900, Guevariño 3 500, Saliberne 2 200', () => {
    const t = trie(lignes, (l) => cleTriDons(l, 'daily'), 'desc')
    expect(t.slice(0, 3).map((l) => [l.nom, l.daily])).toEqual([
      ['Floflolerigolo', 4_900],
      ['Guevariño', 3_500],
      ['Saliberne 2', 2_200],
    ])
  })

  it('range « aucun don » et « rang inconnu » en bas, dans les deux sens', () => {
    const asc = trie(lignes, (l) => cleTriDons(l, 'dernierDon'), 'asc')
    const desc = trie(lignes, (l) => cleTriDons(l, 'dernierDon'), 'desc')
    expect(asc[asc.length - 1].dernierDon).toBeNull()
    expect(desc[desc.length - 1].dernierDon).toBeNull()
    expect(desc[0].dernierDon).toBeGreaterThan(desc[1].dernierDon!)
  })

  it('trie les noms sans tenir compte des accents ni de la casse', () => {
    const t = trie(lignes, (l) => cleTriDons(l, 'nom'), 'asc')
    expect(t[0].nom).toBe('allmighty78')
  })
})

// ───────────────────────────────────────────────────────────────── la puissance

function puissanceDoc(jours: Record<string, Record<string, number>>, over: Partial<PuissanceAlliance> = {}): PuissanceAlliance {
  return {
    id: 'ehpad-wrgs',
    allianceId: 'aid-epad',
    alliance: 'EHPAD WRGS',
    tag: 'EPAD',
    publieAt: local(15, 10, 44),
    publiePar: GUE,
    source: 'apk-passif',
    releveAt: Math.floor(local(15, 10, 41) / 1000),
    membres: {
      [FLO]: { uid: FLO, nom: 'Floflolerigolo', heroPower: 80_111_650, armyPower: 36_057_950, power: 138_950_290, lv: 30 },
      [GUE]: { uid: GUE, nom: 'Guevariño', heroPower: 21_874_300, armyPower: null, power: null, lv: 22 },
    },
    jours,
    ...over,
  }
}

describe('l’évolution sur 7 jours', () => {
  it('compte les jours entre deux dates', () => {
    expect(ecartJours('2026-12-08', '2026-12-15')).toBe(7)
    expect(ecartJours('2026-11-30', '2026-12-02')).toBe(2)
  })

  it('compare au relevé d’il y a exactement 7 jours quand il existe', () => {
    const p = puissanceDoc({
      '2026-12-07': { [FLO]: 70_000_000 },
      '2026-12-08': { [FLO]: 79_000_000 },
      '2026-12-15': { [FLO]: 80_111_650 },
    })
    expect(dateReference(p, local(15, 12))).toBe('2026-12-08')
    const flo = lignesPuissance(p, local(15, 12)).find((l) => l.uid === FLO)!
    expect(flo.evolution).toBe(1_111_650)
  })

  it('prend la date la plus proche d’il y a 7 jours, la plus ancienne à égalité', () => {
    const p = puissanceDoc({ '2026-12-06': {}, '2026-12-10': {}, '2026-12-15': {} })
    // Cible le 08 : le 06 et le 10 sont à 2 jours, on garde le 06.
    expect(dateReference(p, local(15, 12))).toBe('2026-12-06')
    const q = puissanceDoc({ '2026-12-11': {}, '2026-12-13': {} })
    expect(dateReference(q, local(15, 12))).toBe('2026-12-11')
  })

  it('ne compare jamais au relevé courant lui-même : sans antériorité, « — »', () => {
    const p = puissanceDoc({ '2026-12-15': { [FLO]: 80_111_650 } })
    expect(dateReference(p, local(15, 12))).toBeNull()
    expect(lignesPuissance(p, local(15, 12)).every((l) => l.evolution === null)).toBe(true)
  })

  it('rend « — » pour un membre absent du jour de référence', () => {
    const p = puissanceDoc({ '2026-12-08': { [FLO]: 79_000_000 } })
    const gue = lignesPuissance(p, local(15, 12)).find((l) => l.uid === GUE)!
    expect(gue.evolution).toBeNull()
  })

  it('se cale sur la date du relevé (`releveAt`), pas sur l’horloge de qui regarde', () => {
    const p = puissanceDoc({ '2026-12-08': { [FLO]: 79_000_000 }, '2026-12-15': {} })
    // Regardé le 30 décembre : la référence reste le 08, sept jours avant le relevé du 15.
    expect(dateReference(p, local(30, 12))).toBe('2026-12-08')
  })

  it('sur les fixtures : Ondine77, arrivée le jour du relevé, n’a pas d’évolution', () => {
    const l = lignesPuissance(PUISSANCES[0], local(15, 12))
    expect(l.find((x) => x.nom === 'Ondine77')!.evolution).toBeNull()
    expect(l.find((x) => x.nom === 'Floflolerigolo')!.evolution).toBeGreaterThan(0)
  })
})

describe('le tri de la puissance', () => {
  it('trie par puissance héros décroissante par défaut', () => {
    const l = lignesPuissance(PUISSANCES[0], local(15, 12))
    const t = trie(l, (x) => cleTriPuissance(x, 'heroPower'), 'desc')
    expect(t[0].nom).toBe('Kalimera')
    expect(t[1].nom).toBe('Floflolerigolo')
    expect(t[1].heroPower).toBe(80_111_650)
  })

  it('range une puissance inconnue en bas, jamais en tête d’un tri croissant', () => {
    const p = puissanceDoc({})
    const t = trie(lignesPuissance(p, local(15, 12)), (x) => cleTriPuissance(x, 'armyPower'), 'asc')
    expect(t[t.length - 1].armyPower).toBeNull()
  })

  it('range une évolution inconnue en bas', () => {
    const l = lignesPuissance(PUISSANCES[0], local(15, 12))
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
