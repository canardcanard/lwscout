/**
 * LE DRAPEAU DES PAGES — ce que « désactivée » veut dire, vérifié plutôt que raconté.
 *
 * La mise en sommeil des quatre pages de scan est une décision produit (Canard,
 * 2026-12-13), pas un refactor : ce test est là pour qu'un rallumage reste un changement
 * de `false` en `true`, et pour qu'un ajout de page ne puisse pas se glisser dans la barre
 * sans que quelqu'un ait écrit son drapeau.
 */

import { describe, expect, it } from 'vitest'
import { PAGES_ACTIVES, PAGE_DEFAUT, VUES, estActive, pagesDeLaBarre, renduDe, titreDe } from './pages'

describe('la mise en sommeil décidée par Canard', () => {
  it('éteint les quatre pages de scan, et seulement celles-là', () => {
    expect(PAGES_ACTIVES.joueurs).toBe(false)
    expect(PAGES_ACTIVES.boucliers).toBe(false)
    expect(PAGES_ACTIVES.chasse).toBe(false)
    expect(PAGES_ACTIVES.taches).toBe(false)
    expect(PAGES_ACTIVES.vs).toBe(true)
  })

  it('garde l’état du bot et les Réglages : sans eux, la bascule Démo/Live est inatteignable', () => {
    expect(PAGES_ACTIVES.bot).toBe(true)
    expect(PAGES_ACTIVES.reglages).toBe(true)
  })

  it('ne laisse que VS, Dons, Puissance, Train et Événements dans la barre de navigation', () => {
    expect(pagesDeLaBarre()).toEqual(['vs', 'dons', 'puissance', 'train', 'evenements'])
  })

  it('sert les deux pages du suivi de l’alliance (2026-12-15)', () => {
    expect(PAGES_ACTIVES.dons).toBe(true)
    expect(PAGES_ACTIVES.puissance).toBe(true)
    expect(estActive('dons')).toBe(true)
    expect(estActive('puissance')).toBe(true)
  })

  it('ouvre le site sur la page d’accueil (2026-12-20)', () => {
    expect(PAGE_DEFAUT).toBe('accueil')
    expect(PAGES_ACTIVES[PAGE_DEFAUT]).toBe(true)
  })
})

describe('les routes éteintes ne mènent plus nulle part', () => {
  it('refuse une page désactivée, un hash inconnu et un hash vide', () => {
    expect(estActive('joueurs')).toBe(false)
    expect(estActive('boucliers')).toBe(false)
    expect(estActive('nimportequoi')).toBe(false)
    expect(estActive('')).toBe(false)
  })

  it('accepte les pages actives', () => {
    expect(estActive('vs')).toBe(true)
    expect(estActive('reglages')).toBe(true)
  })

  it('ne se fait pas passer un héritage d’`Object` pour une page', () => {
    // `'constructor' in PAGES_ACTIVES` serait vrai sans le `hasOwnProperty` : une adresse
    // `#toString` ouvrirait alors un composant inexistant.
    expect(estActive('constructor')).toBe(false)
    expect(estActive('toString')).toBe(false)
  })
})

describe('le code des pages éteintes est GARDÉ, pas effacé', () => {
  it('garde les treize vues dans la table, drapeau ou pas', () => {
    expect(VUES.map((v) => v.cle).sort()).toEqual(
      ['accueil', 'bot', 'boucliers', 'chasse', 'dons', 'evenements', 'joueurs', 'notes', 'puissance', 'reglages', 'taches', 'train', 'vs'].sort(),
    )
  })

  it('sait encore rendre une page éteinte le jour où son drapeau repasse à `true`', () => {
    for (const v of VUES) {
      expect(typeof renduDe(v.cle)).toBe('function')
      expect(titreDe(v.cle).length).toBeGreaterThan(0)
    }
  })

  it('porte un drapeau pour chaque vue — aucune page ne peut être ajoutée sans décision', () => {
    for (const v of VUES) {
      expect(typeof PAGES_ACTIVES[v.cle]).toBe('boolean')
    }
    expect(Object.keys(PAGES_ACTIVES).length).toBe(VUES.length)
  })
})
