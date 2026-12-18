import { describe, expect, it } from 'vitest'
import { enDossierVsLigue, idVsLigue } from './vsLigueFirestore'
import { classementT1 } from './flotte'

describe('vsLigue — le total VS importé d’une ligue', () => {
  it('même id que train et t1', () => {
    expect(idVsLigue('58d3aa0d34b74f4aabe7e81005ed02d1', 39)).toBe(
      '58d3aa0d34b74f4aabe7e81005ed02d1_S39',
    )
  })
  it('ignore ce qui est illisible', () => {
    const d = enDossierVsLigue({
      valeurs: { a: 640903867, b: 'x', c: Number.NaN },
      noms: { a: 'ray78', b: 3 },
    })
    expect(d.valeurs).toEqual({ a: 640903867 })
    expect(d.noms).toEqual({ a: 'ray78' })
    expect(d.importeAt).toBeNull()
  })
  it('se classe par points décroissants', () => {
    const d = enDossierVsLigue({ valeurs: { a: 1, b: 3, c: 2 }, noms: { a: 'A', b: 'B', c: 'C' } })
    expect(classementT1(d.valeurs, d.noms).map((x) => x.nom)).toEqual(['B', 'C', 'A'])
  })
})
