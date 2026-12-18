import { describe, expect, it } from 'vitest'
import { cumulLigue } from './vs'
import type { JoueurVs, SemaineVs } from './types'

const j = (uid: string, score: number, aid = 'A', nom = uid): JoueurVs => ({
  rang: 0, uid, nom, score, tag: aid, alliance: aid, alliance_id: aid, serveur: 1,
})
const sem = (iso: string, total: JoueurVs[] | null, jours: Record<string, JoueurVs[]> = {}): SemaineVs => ({
  id: iso, semaineIso: iso, royaume: 1, allianceId: 'A', alliance: 'A', tag: 'A', publieAt: null,
  publiePar: '', source: '',
  jours: Object.fromEntries([
    ...Object.entries(jours).map(([k, js]) => [k, { jour: Number(k), type: 0, quand: null, somme: js.reduce((s, x) => s + x.score, 0), joueurs: js }]),
    ...(total ? [['total', { jour: null, type: 1, quand: null, somme: total.reduce((s, x) => s + x.score, 0), joueurs: total }]] : []),
  ]),
})

describe('cumulLigue', () => {
  it('additionne les cumuls de semaine de notre alliance, sans l’adversaire', () => {
    const r = cumulLigue([
      { semaine: sem('w1', [j('u1', 10), j('u2', 5), j('x', 99, 'B')]), rangDansLigue: 1 },
      { semaine: sem('w3', [j('u2', 20, 'A', 'U2 renommé')]), rangDansLigue: 3 },
    ])
    expect(r.map((l) => [l.uid, l.total, l.rang])).toEqual([['u2', 25, 1], ['u1', 10, 2]])
    expect(r[0].semaines).toEqual([5, null, 20, null])
    expect(r[0].nom).toBe('U2 renommé')
  })
  it('retombe sur la somme des jours quand la semaine n’a pas de cumul', () => {
    const r = cumulLigue([{ semaine: sem('w2', null, { '1': [j('u1', 3)], '2': [j('u1', 4)] }), rangDansLigue: 2 }])
    expect(r[0].semaines).toEqual([null, 7, null, null])
  })
})
