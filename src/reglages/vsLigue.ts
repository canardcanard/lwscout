/**
 * LE TOTAL VS IMPORTÉ D'UNE LIGUE, DANS REACT — lu une fois par visite, jamais écrit ici.
 * Une lecture refusée (règles pas encore déployées) ou absente rend un dossier vide : la
 * page Train retombe alors sur ce qu'elle faisait avant.
 */

import { useEffect, useSyncExternalStore } from 'react'
import { dossierVsLigueVide, lisVsLigue, type DossierVsLigue } from '../data/vsLigueFirestore'

let etat: Record<string, DossierVsLigue> = {}
const abonnes = new Set<() => void>()
const demandes = new Set<string>()
const VIDE = dossierVsLigueVide()

const cleDe = (alliance: string, ligue: number) => `${alliance}|${ligue}`

const abonne = (f: () => void) => {
  abonnes.add(f)
  return () => {
    abonnes.delete(f)
  }
}

function charge(alliance: string, ligue: number) {
  const k = cleDe(alliance, ligue)
  if (demandes.has(k)) return
  demandes.add(k)
  lisVsLigue(alliance, ligue)
    .then((d) => {
      if (!d) return
      etat = { ...etat, [k]: d }
      for (const f of abonnes) f()
    })
    .catch(() => demandes.delete(k))
}

export function useVsLigue(alliance: string, ligue: number): DossierVsLigue {
  const k = cleDe(alliance, ligue)
  const d = useSyncExternalStore(abonne, () => etat[k])
  useEffect(() => {
    if (alliance && ligue > 0) charge(alliance, ligue)
  }, [alliance, ligue])
  return d ?? VIDE
}
