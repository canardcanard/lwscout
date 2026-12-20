/**
 * LE GESTE VERTICAL ENTRE L'ACCUEIL ET LES DÉTAILS (téléphone, demande d'Anthony du
 * 2026-12-20) :
 *   • sur l'accueil, une fois TOUT le contenu défilé, glisser du bas vers le haut ouvre
 *     les détails ;
 *   • sur une page de détail, quand elle est tout en haut, glisser du haut vers le bas
 *     ramène à l'accueil.
 *
 * Le geste ne part que s'il COMMENCE au bord : un doigt qui défile la page et arrive au
 * bord en cours de route ne déclenche rien (il faut relâcher, puis tirer à nouveau). Un
 * défileur imbriqué (liste des événements, tableau) qui n'est pas lui-même au bord garde
 * la main. Pendant la traction, le contenu suit le doigt avec une résistance, et revient
 * en place si le seuil n'est pas atteint.
 */

import { useEffect, useRef } from 'react'

export type Sens = 'haut' | 'bas'

/** Traction (px) au-delà de laquelle le geste est pris. */
export const SEUIL = 72
const RESISTANCE = 0.4
const MAX = 90

/** Le défileur est-il au bord que le geste demande ? */
export function auBord(el: Element, sens: Sens): boolean {
  if (sens === 'bas') return el.scrollTop <= 1
  return el.scrollTop + el.clientHeight >= el.scrollHeight - 2
}

function defileVerticalement(el: Element): boolean {
  if (el.scrollHeight <= el.clientHeight + 1) return false
  const o = getComputedStyle(el).overflowY
  return o === 'auto' || o === 'scroll'
}

/** Tous les défileurs entre le doigt et la zone du geste sont-ils au bord ? */
export function toutAuBord(cible: Element | null, zone: Element, sens: Sens): boolean {
  for (let el: Element | null = cible; el; el = el.parentElement) {
    if (defileVerticalement(el) && !auBord(el, sens)) return false
    if (el === zone) return true
  }
  return true
}

/** Déplacement retenu pour la traction : vers le bas (`sens = 'bas'`) ou le haut, amorti. */
export function traction(dy: number, sens: Sens): number {
  const utile = sens === 'bas' ? dy : -dy
  if (utile <= 0) return 0
  return Math.min(MAX, utile * RESISTANCE) * (sens === 'bas' ? 1 : -1)
}

/**
 * Attache le geste à la zone que rend `zone()` (relue quand `cle` change). `suit()` rend
 * l'élément qui suit le doigt (ou `null`), `actif()` dit si le geste est permis maintenant.
 */
export function useGlisserVertical(
  zone: () => HTMLElement | null,
  cle: unknown,
  sens: Sens,
  action: () => void,
  suit: () => HTMLElement | null,
  actif: () => boolean = () => true,
) {
  const rappels = useRef({ zone, action, suit, actif })
  rappels.current = { zone, action, suit, actif }
  useEffect(() => {
    const z = rappels.current.zone()
    if (!z) return
    const actif = () => rappels.current.actif()
    const suit = () => rappels.current.suit()
    const action = () => rappels.current.action()
    let x0 = 0
    let y0 = 0
    let arme = false
    let pris = false
    let el: HTMLElement | null = null

    const relache = (anime: boolean) => {
      if (el) {
        el.style.transition = anime ? 'transform .25s ease' : ''
        el.style.transform = ''
        const e = el
        if (anime) window.setTimeout(() => (e.style.transition = ''), 260)
      }
      el = null
    }

    const debut = (e: TouchEvent) => {
      arme = false
      pris = false
      if (e.touches.length !== 1 || !actif()) return
      const t = e.touches[0]
      x0 = t.clientX
      y0 = t.clientY
      arme = toutAuBord(e.target as Element, z, sens)
    }
    const bouge = (e: TouchEvent) => {
      if (!arme) return
      const t = e.touches[0]
      const dx = t.clientX - x0
      const dy = t.clientY - y0
      // Un glissement horizontal (changer de page) ne devient jamais un geste vertical.
      if (!pris && Math.abs(dx) > Math.abs(dy)) {
        if (Math.abs(dx) > 10) arme = false
        return
      }
      const d = traction(dy, sens)
      if (!pris && d === 0) {
        // Le doigt part dans l'autre sens : c'est un défilement ordinaire.
        if (Math.abs(dy) > 10) arme = false
        return
      }
      pris = true
      el = el ?? suit()
      if (el) {
        el.style.transition = 'none'
        el.style.transform = `translateY(${d}px)`
      }
    }
    const fin = (e: TouchEvent) => {
      if (!arme || !pris) return relache(false)
      const t = e.changedTouches[0]
      const passe = Math.abs(traction(t.clientY - y0, sens)) / RESISTANCE >= SEUIL
      arme = false
      pris = false
      if (passe) {
        const garde = el
        el = null
        action()
        // L'élément est peut-être démonté ; sinon il revient en place sous l'animation.
        if (garde) window.setTimeout(() => (garde.style.transform = ''), 320)
      } else relache(true)
    }
    const annule = () => {
      arme = false
      pris = false
      relache(true)
    }

    z.addEventListener('touchstart', debut, { passive: true })
    z.addEventListener('touchmove', bouge, { passive: true })
    z.addEventListener('touchend', fin, { passive: true })
    z.addEventListener('touchcancel', annule, { passive: true })
    return () => {
      z.removeEventListener('touchstart', debut)
      z.removeEventListener('touchmove', bouge)
      z.removeEventListener('touchend', fin)
      z.removeEventListener('touchcancel', annule)
    }
  }, [cle, sens])
}

/** Défilement (px de molette) à cumuler au bord pour que le geste soit pris. */
export const SEUIL_MOLETTE = 160
/** Un silence plus long que ça entre deux crans = un nouveau geste. */
const PAUSE_MOLETTE = 250

/**
 * LA MOLETTE (ordinateur, demande d'Anthony du 2026-12-20) : en bas de l'accueil, continuer
 * à faire défiler vers le bas ouvre les détails.
 *
 * Seul un geste qui COMMENCE au bord compte : l'inertie d'un pavé tactile qui vient d'amener
 * la page en bas arrive sans pause et ne déclenche donc rien ; il faut relâcher puis
 * redéfiler. Rend un état pur pour être testé sans navigateur.
 */
export function moletteAuBord() {
  let dernier = -Infinity
  let arme = false
  let cumul = 0
  return (dy: number, quand: number, bord: boolean): boolean => {
    const nouveau = quand - dernier > PAUSE_MOLETTE
    dernier = quand
    if (nouveau) {
      arme = bord
      cumul = 0
    }
    if (!arme || !bord || dy <= 0) {
      if (!bord || dy < 0) arme = false
      return false
    }
    cumul += dy
    if (cumul < SEUIL_MOLETTE) return false
    arme = false
    return true
  }
}

export function useMoletteVersBas(zone: () => HTMLElement | null, cle: unknown, action: () => void) {
  const rappels = useRef({ zone, action })
  rappels.current = { zone, action }
  useEffect(() => {
    const z = rappels.current.zone()
    if (!z) return
    const suit = moletteAuBord()
    const surMolette = (e: WheelEvent) => {
      if (e.ctrlKey) return // zoom
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * z.clientHeight : e.deltaY
      if (suit(dy, e.timeStamp, auBord(z, 'haut'))) rappels.current.action()
    }
    z.addEventListener('wheel', surMolette, { passive: true })
    return () => z.removeEventListener('wheel', surMolette)
  }, [cle])
}
