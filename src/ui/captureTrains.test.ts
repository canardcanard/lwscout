import { describe, expect, it } from 'vitest'
import { cleCase, type Classements, type ParametrageTrains } from '../data/flotte'
import { donneesCapture } from './captureTrains'

const classements: Classements = {
  vs: [
    { uid: 'a', nom: 'Alice', valeur: 3 },
    { uid: 'b', nom: 'Bob', valeur: 2 },
  ],
  dons: [],
  t1: [],
  thp: [],
}

describe('la capture des trains', () => {
  const p: ParametrageTrains = {
    horaires: ['12:00', ''],
    cases: {
      [cleCase(1, 0, 0, 'c')]: { type: 'vs', rang: 1 },
      [cleCase(1, 0, 0, 'v')]: { type: 'vs', rang: 1, uid: 'b', nom: 'Bob' },
      [cleCase(1, 2, 1, 'c')]: { type: 'vs', rang: 9 },
      // Une autre semaine : hors de l'image.
      [cleCase(2, 4, 0, 'c')]: { type: 'vs', rang: 1 },
    },
  }
  const d = donneesCapture({ titre: 'Train', sousTitre: 'S40', semaine: 1, p, classements, dateDe: (j) => `${14 + j} déc.` })

  it('ne garde que les jours qui portent une case (le recadrage)', () => {
    expect(d.jours.map((j) => j.nom)).toEqual(['Lundi', 'Mercredi'])
    expect(d.jours[0].date).toBe('14 déc.')
    expect(d.jours.every((j) => j.cellules.length === 4)).toBe(true)
  })

  it('dit le joueur, le forçage et ce qui manque', () => {
    const [c, v, c2, v2] = d.jours[0].cellules
    expect(c).toMatchObject({ tag: 'VS #1', nom: 'Alice', muet: false, force: false })
    expect(v).toMatchObject({ tag: 'VS #1', nom: 'Bob', force: true })
    expect(c2).toMatchObject({ tag: '', nom: '—', couleur: null })
    expect(v2.couleur).toBeNull()
    expect(d.jours[1].cellules[2]).toMatchObject({ tag: 'VS #9', nom: '—', muet: true })
    // Couleurs résolues : pas de variable CSS dans un canevas.
    expect(c.couleur).toBe('#34f5a4')
  })

  it('nomme les horaires', () => {
    expect(d.horaires[1]).toBe('Horaire 2')
    expect(d.horaires[0]).toMatch(/^\d{2}:00$/) // heure serveur affichée à l'heure de l'appareil
    expect(d.roles).toHaveLength(2)
  })
})

describe('le nom du fichier téléchargé', () => {
  it('dit l’alliance, la ligue et la semaine, sans caractère gênant', async () => {
    const { nomFichierTrains } = await import('./captureTrains')
    expect(nomFichierTrains('[Wrgs] WarRogues', '2026-W51')).toBe('Trains_Wrgs-WarRogues_S40_Semaine1.png')
    expect(nomFichierTrains('[EPAD] Ehpad Wrgs', '2027-W01')).toMatch(/^Trains_EPAD-Ehpad-Wrgs_S4\d_Semaine\d\.png$/)
    expect(nomFichierTrains('[Été] Âme/forte', '2026-W51')).toBe('Trains_Ete-Ame-forte_S40_Semaine1.png')
  })
})
