import { heureLocale } from '../data/evenements'
import { describe, expect, it } from 'vitest'
import { cleCase, type Classements, type ParametrageTrains } from '../data/flotte'
import { isoDeLigue } from '../data/ligue'
import { reglageVide } from '../data/train'
import type { SemaineVs } from '../data/types'
import {
  creneauxDuJoueur,
  heureDe,
  icsDuTrain,
  lienReveilAndroid,
  prochainTrain,
  duelParJour,
  resumeVs,
  topSemaine,
  trainsDuJour,
} from './accueil'

const classements: Classements = {
  vs: [
    { uid: 'A', nom: 'Alice', valeur: 30 },
    { uid: 'B', nom: 'Bob', valeur: 20 },
  ],
  dons: [{ uid: 'B', nom: 'Bob', valeur: 9 }],
  t1: [],
  thp: [],
}

const flotte = (): ParametrageTrains => ({
  horaires: ['12:00', '21h30'],
  cases: {
    [cleCase(1, 0, 0, 'c')]: { type: 'vs', rang: 1 }, // lundi S1 12:00, Alice conductrice
    [cleCase(1, 0, 0, 'v')]: { type: 'vs', rang: 2 }, // lundi S1 12:00, Bob VIP
    [cleCase(2, 6, 1, 'c')]: { type: 'dons', rang: 1 }, // dimanche S2 21:30, Bob
    [cleCase(3, 2, 1, 'c')]: { type: 'jeu', rang: null },
  },
})

/** Minuit local du jour `j` de la semaine `s` de la ligue 40 (lundi 14/12/2026). */
const jourLocal = (s: number, j: number, h = 0, m = 0) =>
  new Date(2026, 11, 14 + (s - 1) * 7 + j, h, m).getTime()

describe('heureDe', () => {
  it('lit les écritures courantes', () => {
    expect(heureDe('12:00')).toEqual({ h: 12, m: 0 })
    expect(heureDe('21h30')).toEqual({ h: 21, m: 30 })
    expect(heureDe('9h')).toEqual({ h: 9, m: 0 })
    expect(heureDe(' 20 h 15 ')).toEqual({ h: 20, m: 15 })
  })
  it('refuse ce qui n’est pas une heure', () => {
    expect(heureDe('')).toBeNull()
    expect(heureDe('midi')).toBeNull()
    expect(heureDe('25:00')).toBeNull()
  })
})

describe('les trains du joueur', () => {
  it('trouve ses postes, « HH:MM » à l’heure serveur, un libellé libre à l’heure locale', () => {
    const c = creneauxDuJoueur(flotte(), classements, 'B', 40)
    expect(c.map((x) => [x.semaine, x.jour, x.role])).toEqual([
      [1, 0, 'v'],
      [2, 6, 'c'],
    ])
    // « 12:00 » est l'heure SERVEUR (UTC−2) : 14:00 UTC le lundi 14 décembre.
    expect(c[0].debut).toBe(Date.UTC(2026, 11, 14, 14))
    expect(c[1].debut).toBe(jourLocal(2, 6, 21, 30))
  })

  it('sans UID, aucun poste', () => {
    expect(creneauxDuJoueur(flotte(), classements, '', 40)).toEqual([])
  })

  it('dit le prochain, puis « déjà eu », puis « aucun »', () => {
    const c = creneauxDuJoueur(flotte(), classements, 'B', 40)
    const p = prochainTrain(c, jourLocal(1, 3))
    expect(p.etat).toBe('prochain')
    expect(p.etat === 'prochain' && p.creneau.jour).toBe(6)
    expect(prochainTrain(c, jourLocal(4, 0)).etat).toBe('passe')
    expect(prochainTrain([], 0).etat).toBe('aucun')
  })

  it('une heure illisible garde le train jusqu’à la fin du jour', () => {
    const p = flotte()
    p.horaires = ['midi', '']
    const c = creneauxDuJoueur(p, classements, 'A', 40)
    expect(c[0].heureConnue).toBe(false)
    expect(prochainTrain(c, jourLocal(1, 0, 23)).etat).toBe('prochain')
    expect(prochainTrain(c, jourLocal(1, 1, 0, 1)).etat).toBe('passe')
  })

  it('liste les trains d’un jour, horaire par horaire', () => {
    const t = trainsDuJour(flotte(), classements, 1, 0)
    expect(t).toHaveLength(1)
    // Affiché à l'heure de l'appareil.
    expect(t[0].libelle).toBe(heureLocale(Date.UTC(2026, 11, 20, 14)))
    expect(t[0].postes.map((x) => x.attribution?.etat === 'joueur' && x.attribution.nom)).toEqual(['Alice', 'Bob'])
    expect(trainsDuJour(flotte(), classements, 1, 1)).toEqual([])
  })
})

describe('le rappel', () => {
  const c = creneauxDuJoueur(flotte(), classements, 'B', 40)[0]
  it('écrit un événement d’agenda avec une alerte', () => {
    const ics = icsDuTrain(c, 'Train ; VIP', 'Ligue 40', 0)
    expect(ics).toContain('BEGIN:VEVENT')
    expect(ics).toContain('TRIGGER:-PT10M')
    expect(ics).toContain('SUMMARY:Train \\; VIP')
  })
  it('ne propose le réveil que dans les 24 h', () => {
    expect(lienReveilAndroid(c, 'Train', c.debut - 2 * 3_600_000)).toContain(`alarm.HOUR=${new Date(c.debut - 600_000).getHours()};`)
    expect(lienReveilAndroid(c, 'Train', c.debut - 2 * 86_400_000)).toBeNull()
    expect(lienReveilAndroid(c, 'Train', c.debut + 1)).toBeNull()
  })
})

describe('le VS en une carte', () => {
  const j = (uid: string, score: number, aid: string) => ({
    rang: 0,
    uid,
    nom: uid,
    score,
    tag: aid,
    alliance: aid,
    alliance_id: aid,
    serveur: 1,
  })
  const releve = (joueurs: ReturnType<typeof j>[], jour: number | null) => ({
    jour,
    type: jour === null ? 1 : 0,
    quand: null,
    somme: joueurs.reduce((s, x) => s + x.score, 0),
    joueurs,
  })
  const semaine: SemaineVs = {
    id: 'x',
    semaineIso: isoDeLigue(40, 1),
    royaume: 1,
    allianceId: 'N',
    alliance: 'Nous',
    tag: 'N',
    publieAt: null,
    publiePar: '',
    jours: {
      '1': releve([j('A', 8_000_000, 'N'), j('B', 5_000_000, 'N'), j('Z', 9_000_000, 'E')], 1),
      total: releve([j('A', 120_000_000, 'N'), j('B', 5_000_000, 'N'), j('Z', 90_000_000, 'E')], null),
    },
  } as unknown as SemaineVs

  it('met notre alliance face à l’adverse, et le joueur à son rang', () => {
    const r = resumeVs(semaine, 'B', reglageVide(), [7_200_000], 0)
    expect(r.notre?.total).toBe(125_000_000)
    expect(r.adverse?.total).toBe(90_000_000)
    expect(r.joueur).toMatchObject({ exact: 5_000_000, compte: 5_000_000, plafonne: false, rang: 2, effectif: 2 })
    expect(r.objectif).toEqual({ valeur: 7_200_000, brut: 5_000_000, atteint: false })
  })

  it('plafonne les points d’une semaine Éco, sans perdre les exacts', () => {
    const r = resumeVs(semaine, 'A', { ...reglageVide(), eco: 100_000_000 }, [7_200_000], 0)
    expect(r.joueur).toMatchObject({ exact: 120_000_000, compte: 100_000_000, plafonne: true, rang: 1 })
    expect(r.objectif?.atteint).toBe(true)
  })

  it('le jour sans relevé ne juge pas, le dimanche n’a pas d’objectif', () => {
    expect(resumeVs(semaine, 'A', reglageVide(), [7_200_000, 7_200_000], 1).objectif).toEqual({
      valeur: 7_200_000,
      brut: null,
      atteint: null,
    })
    expect(resumeVs(semaine, 'A', reglageVide(), [7_200_000], 6).objectif).toBeNull()
  })

  it('sans semaine publiée, rien', () => {
    expect(resumeVs(undefined, 'A', reglageVide(), [], 0).origine).toBe('absent')
  })

  it('le duel jour par jour : lundi joué, le reste à venir', () => {
    const d = duelParJour(semaine)
    expect(d).toHaveLength(6)
    expect(d[0]).toEqual({ jour: 1, joue: true, nous: 13_000_000, eux: 9_000_000 })
    expect(d.slice(1).every((x) => !x.joue)).toBe(true)
  })

  it('le top de la semaine ne garde que NOTRE alliance, classé sur les points comptés', () => {
    expect(topSemaine(semaine, reglageVide())?.joueurs).toEqual([
      { uid: 'A', nom: 'A', compte: 120_000_000, exact: 120_000_000 },
      { uid: 'B', nom: 'B', compte: 5_000_000, exact: 5_000_000 },
    ])
    const eco = topSemaine(semaine, { ...reglageVide(), eco: 100_000_000 })
    expect(eco?.joueurs[0]).toEqual({ uid: 'A', nom: 'A', compte: 100_000_000, exact: 120_000_000 })
    expect(topSemaine(undefined, reglageVide())).toBeNull()
  })
})
