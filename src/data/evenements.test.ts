import { describe, expect, it } from 'vitest'
import {
  avecEvenement,
  basculeAnnulation,
  dateServeurDe,
  aVenir,
  duJour,
  erreurEvenement,
  evenementVide,
  instantServeur,
  jourDeLaDate,
  normalise,
  occurrences,
  semaineAgenda,
  versLocale,
  versServeur,
  type Evenement,
} from './evenements'
import { lundiDe } from './ligue'

// L'agenda se lit à l'heure LOCALE : le banc se place à Paris (UTC+1 en décembre).
process.env.TZ = 'Europe/Paris'

const ev = (sur: Partial<Evenement>): Evenement => ({ ...evenementVide('a1'), ...sur })

describe('les deux horloges', () => {
  it('20:00 serveur (UTC−2) = 22:00 UTC = 23:00 à Paris', () => {
    const t = instantServeur('2026-12-21', '20:00')
    expect(new Date(t).toISOString()).toBe('2026-12-21T22:00:00.000Z')
    expect(new Date(t).getHours()).toBe(23)
  })
  it('le jour de jeu bascule à 02:00 UTC', () => {
    expect(dateServeurDe(Date.UTC(2026, 11, 21, 1, 59))).toBe('2026-12-20')
    expect(dateServeurDe(Date.UTC(2026, 11, 21, 2, 0))).toBe('2026-12-21')
  })
  it('lundi = 0, dimanche = 6', () => {
    expect(jourDeLaDate('2026-12-21')).toBe(0)
    expect(jourDeLaDate('2026-12-27')).toBe(6)
  })
})

describe('normalise', () => {
  it('garde les entrées lisibles, ignore le reste', () => {
    const l = normalise([
      { id: 'a', type: 'tempete', heure: '20:00', jours: [3, 1, 1, 9], date: '', note: ' A ', annules: ['2026-12-22', 'x'] },
      { id: 'b', type: 'autre', nom: '', heure: '10:00', jours: [1] },
      { id: 'c', type: 'marechal', heure: '25:00', jours: [1] },
      { id: 'd', type: 'zombie', heure: '12:00', jours: [] },
      { id: 'a', type: 'zombie', heure: '12:00', jours: [2] },
      { id: 'e', type: 'inconnu', nom: 'Capitole', heure: '12:00', date: '2026-12-24', jours: [2] },
      null,
    ])
    expect(l.map((e) => e.id)).toEqual(['a', 'e'])
    expect(l[0].jours).toEqual([1, 3])
    expect(l[0].note).toBe('A')
    expect(l[0].annules).toEqual(['2026-12-22'])
    expect(l[1]).toMatchObject({ type: 'autre', date: '2026-12-24', jours: [] })
  })
  it('un document absent est un agenda vide', () => expect(normalise(undefined)).toEqual([]))
})

describe('erreurEvenement', () => {
  it('nom, heure, quand', () => {
    expect(erreurEvenement(ev({ type: 'autre', nom: ' ', jours: [1] }))).toBe('evenements.err-nom')
    expect(erreurEvenement(ev({ heure: '8:00', jours: [1] }))).toBe('evenements.err-heure')
    expect(erreurEvenement(ev({ jours: [] }))).toBe('evenements.err-quand')
    expect(erreurEvenement(ev({ jours: [2] }))).toBeNull()
    expect(erreurEvenement(ev({ date: '2026-12-24' }))).toBeNull()
  })
})

describe('les occurrences', () => {
  const lundi = lundiDe('2026-W52')! // lundi 21 décembre 2026
  it('un récurrent mardi/jeudi tombe deux fois dans la semaine', () => {
    const s = semaineAgenda([ev({ jours: [1, 3] })], lundi)
    expect(s.map((j) => j.occurrences.length)).toEqual([0, 1, 0, 1, 0, 0, 0])
  })
  it('23:00 serveur se range LE LENDEMAIN à Paris (02:00)', () => {
    const s = semaineAgenda([ev({ heure: '23:00', jours: [0] })], lundi)
    expect(s[0].occurrences).toHaveLength(0)
    expect(s[1].occurrences).toHaveLength(1)
    expect(new Date(s[1].occurrences[0].debut).getHours()).toBe(2)
    expect(s[1].occurrences[0].dateServeur).toBe('2026-12-21')
  })
  it('le dimanche serveur 23:00 de la semaine précédente arrive le lundi local', () => {
    const s = semaineAgenda([ev({ heure: '23:00', jours: [6] })], lundi)
    expect(s[0].occurrences.map((o) => o.dateServeur)).toEqual(['2026-12-20'])
  })
  it('un ponctuel tombe une seule fois', () => {
    const l = [ev({ date: '2026-12-24', heure: '12:00' })]
    expect(occurrences(l, lundi - 30 * 86_400_000, lundi + 30 * 86_400_000)).toHaveLength(1)
  })
  it('une annulation ne vise qu’un jour', () => {
    const s = semaineAgenda([ev({ jours: [1, 3], annules: ['2026-12-22'] })], lundi)
    expect(s[1].occurrences[0].annulee).toBe(true)
    expect(s[3].occurrences[0].annulee).toBe(false)
  })
  it('du jour : dans l’ordre des heures', () => {
    const l = [ev({ id: 'b', heure: '18:00', jours: [0] }), ev({ id: 'a', heure: '08:00', jours: [0] })]
    expect(duJour(l, new Date(2026, 11, 21, 15).getTime()).map((o) => o.ev.id)).toEqual(['a', 'b'])
  })
  it('à venir : aujourd’hui et les 6 jours suivants, jours vides omis', () => {
    const l = [
      ev({ id: 'quotidien', heure: '12:00', jours: [0, 1, 2, 3, 4, 5, 6] }),
      ev({ id: 'jeudi', heure: '18:00', jours: [3] }),
      ev({ id: 'loin', date: '2026-12-29', heure: '12:00' }),
      ev({ id: 'hier', date: '2026-12-20', heure: '12:00' }),
    ]
    // Lundi 21 décembre, 15 h locales : du lundi 21 au dimanche 27 compris.
    const jours = aVenir(l, new Date(2026, 11, 21, 15).getTime())
    expect(jours).toHaveLength(7)
    expect(jours[0].minuit).toBe(new Date(2026, 11, 21).getTime())
    expect(jours[6].minuit).toBe(new Date(2026, 11, 27).getTime())
    expect(jours.map((j) => j.jour)).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(jours[3].occurrences.map((o) => o.ev.id)).toEqual(['quotidien', 'jeudi'])
    const ids = jours.flatMap((j) => j.occurrences.map((o) => o.ev.id))
    expect(ids).not.toContain('loin')
    expect(ids).not.toContain('hier')
    // L'événement de midi aujourd'hui est passé, mais reste : la carte le grise.
    expect(jours[0].occurrences.map((o) => o.ev.id)).toEqual(['quotidien'])
  })
  it('à venir : un jour sans événement n’est pas rendu', () => {
    const jours = aVenir([ev({ id: 'jeudi', heure: '18:00', jours: [3] })], new Date(2026, 11, 21, 15).getTime())
    expect(jours.map((j) => j.jour)).toEqual([3])
  })
})

describe('les modifications', () => {
  it('ajoute puis remplace ; un ponctuel perd jours et annulations', () => {
    let l = avecEvenement([], ev({ jours: [1] }))
    l = avecEvenement(l, ev({ date: '2026-12-24', jours: [1], annules: ['2026-12-22'] }))
    expect(l).toHaveLength(1)
    expect(l[0]).toMatchObject({ date: '2026-12-24', jours: [], annules: [] })
  })
  it('annuler puis rétablir ; les annulations passées sont oubliées', () => {
    const maintenant = Date.UTC(2026, 11, 21, 12)
    let l = [ev({ jours: [1], annules: ['2026-11-03'] })]
    l = basculeAnnulation(l, 'a1', '2026-12-22', maintenant)
    expect(l[0].annules).toEqual(['2026-12-22'])
    l = basculeAnnulation(l, 'a1', '2026-12-22', maintenant)
    expect(l[0].annules).toEqual([])
  })
})

describe('saisie à l’heure de l’appareil', () => {
  // Lundi 21 décembre 2026, 12:00 à Paris (UTC+1).
  const midi = Date.parse('2026-12-21T11:00:00Z')

  it('convertit une heure locale en heure serveur (Paris 21:00 → 18:00 serveur)', () => {
    expect(versServeur({ heure: '21:00', jours: [0, 3], date: '' }, midi)).toEqual({ heure: '18:00', jours: [0, 3], date: '' })
  })

  it('décale les jours qui passent minuit (mardi 01:00 Paris → lundi 22:00 serveur)', () => {
    expect(versServeur({ heure: '01:00', jours: [1, 6], date: '' }, midi)).toEqual({ heure: '22:00', jours: [0, 5], date: '' })
  })

  it('convertit une date ponctuelle', () => {
    expect(versServeur({ heure: '02:30', jours: [], date: '2026-12-27' }, midi)).toEqual({ heure: '23:30', jours: [], date: '2026-12-26' })
  })

  it('revient à l’identique dans l’autre sens', () => {
    for (const s of [
      { heure: '21:00', jours: [0, 3], date: '' },
      { heure: '01:00', jours: [1, 6], date: '' },
      { heure: '00:15', jours: [0], date: '' },
      { heure: '02:30', jours: [], date: '2026-12-27' },
    ]) {
      expect(versLocale(versServeur(s, midi), midi)).toEqual(s)
    }
  })

  it('laisse passer une heure illisible, pour que la validation la refuse', () => {
    expect(versServeur({ heure: '', jours: [2], date: '' }, midi)).toEqual({ heure: '', jours: [2], date: '' })
  })
})
