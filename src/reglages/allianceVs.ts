/**
 * L'ALLIANCE QU'ON REGARDE DANS LE SUIVI VS — mémorisée par navigateur (CANA-79).
 *
 * ── POURQUOI CE RÉGLAGE EXISTE ──────────────────────────────────────────────────────
 *
 * Plusieurs bots publient dans `vs`, donc plusieurs alliances. Sans choix explicite,
 * l'écran ouvrirait la semaine la plus récente de la collection — qui peut très bien
 * appartenir à l'alliance d'en face. On ne s'en apercevrait pas : les deux documents ont
 * la même forme, le même numéro de semaine, et les mêmes joueurs à l'intérieur.
 *
 * ── MÊME MÉCANIQUE QUE L'UID ET LA BASCULE DÉMO/LIVE ────────────────────────────────
 *
 * `localStorage`, pas Firestore : la console est en lecture seule et il n'y a pas encore
 * d'authentification. Un réglage qui suit le navigateur est honnête tant que rien ne suit
 * l'utilisateur ; le jour où un compte existera, ce choix ira à côté de lui.
 *
 * Un stockage refusé (navigation privée stricte) ne lève jamais : le choix vaut alors pour
 * la session, et l'écran continue de fonctionner. Un réglage de confort ne doit pas
 * pouvoir casser l'écran qu'il sert.
 *
 * ⚠️ CE QUI EST MÉMORISÉ EST UNE **CLÉ D'ALLIANCE** (`allianceId`), pas un tag ni un nom.
 * Un tag se répète d'un royaume à l'autre : mémoriser « AZHO » rouvrirait demain sur une
 * autre alliance portant les mêmes quatre lettres, sans la moindre erreur visible.
 */

import { useCallback, useEffect, useState } from 'react'

const CLE = 'lwscout.vs.alliance'

/** Lit la mémoire. Un stockage refusé rend `''` — « aucun choix », pas une erreur. */
export function lisAllianceVs(): string {
  try {
    return window.localStorage.getItem(CLE) ?? ''
  } catch {
    return ''
  }
}

/**
 * Le hook de lecture/écriture du choix.
 *
 * `''` se lit « pas encore choisi », et l'écran ouvre alors l'alliance qui a publié la
 * semaine la plus récente. Ce n'est pas la même chose qu'un choix dont l'alliance a
 * disparu — ce cas-là est traité dans `vs.ts::allianceRetenue`, qui retombe sur le défaut
 * sans effacer la mémoire.
 */
export function useAllianceVs(): { choisie: string; memorise: (cle: string) => void } {
  const [choisie, setChoisie] = useState<string>(lisAllianceVs)

  // Deux onglets ouverts sur la console ne doivent pas regarder deux alliances
  // différentes sans que l'un des deux le sache.
  useEffect(() => {
    const surStockage = (e: StorageEvent) => {
      if (e.key === CLE) setChoisie(e.newValue ?? '')
    }
    window.addEventListener('storage', surStockage)
    return () => window.removeEventListener('storage', surStockage)
  }, [])

  const memorise = useCallback((cle: string) => {
    try {
      if (cle) window.localStorage.setItem(CLE, cle)
      else window.localStorage.removeItem(CLE)
    } catch {
      /* navigation privée stricte : le choix vaut pour la session */
    }
    setChoisie(cle)
  }, [])

  return { choisie, memorise }
}
