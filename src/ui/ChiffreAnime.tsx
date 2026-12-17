/**
 * UN CHIFFRE QUI MONTE JUSQU'À SA VALEUR — une fois, à l'arrivée, puis il se tient tranquille.
 *
 * Le site restait figé ; on lui donne du mouvement (demande d'Anthony, 2026-12-17). La
 * règle qui encadre ce mouvement : un chiffre ne bouge QUE quand il change (ouverture de
 * la page, changement de jour, nouveau relevé), il atteint sa valeur en moins d'une
 * seconde, et il ne bouge plus ensuite. On ne lit jamais un nombre qui défile.
 *
 * Sous `prefers-reduced-motion`, aucune animation : la valeur s'affiche telle quelle.
 */

import { useEffect, useRef, useState } from 'react'

/** Ralenti de fin : rapide au départ, se pose doucement sur la valeur. */
export function adoucit(t: number): number {
  const x = Math.min(1, Math.max(0, t))
  return 1 - Math.pow(1 - x, 3)
}

/** La valeur à l'instant `t` (0 → 1) d'un passage de `depart` à `arrivee`, arrondie. */
export function valeurA(depart: number, arrivee: number, t: number): number {
  if (t >= 1) return arrivee
  return Math.round(depart + (arrivee - depart) * adoucit(t))
}

function mouvementReduit(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function ChiffreAnime({
  valeur,
  format,
  duree = 900,
}: {
  valeur: number
  format: (n: number) => string
  duree?: number
}) {
  const [affiche, setAffiche] = useState(() => (mouvementReduit() ? valeur : 0))
  const courant = useRef(affiche)

  useEffect(() => {
    const depart = courant.current
    if (depart === valeur || mouvementReduit() || typeof requestAnimationFrame !== 'function') {
      courant.current = valeur
      setAffiche(valeur)
      return
    }
    let image = 0
    const debut = performance.now()
    const pas = (maintenant: number) => {
      const v = valeurA(depart, valeur, (maintenant - debut) / duree)
      courant.current = v
      setAffiche(v)
      if (v !== valeur) image = requestAnimationFrame(pas)
    }
    image = requestAnimationFrame(pas)
    return () => cancelAnimationFrame(image)
  }, [valeur, duree])

  return <>{format(affiche)}</>
}
