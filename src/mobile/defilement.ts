/**
 * LE DÉFILEMENT BORNÉ D'UNE PAGE DE CLASSEMENT (téléphone, demande d'Anthony du 2026-12-20).
 *
 * La page défile jusqu'à ce que la carte `ancre` (« Pouls de la semaine », « Total de la
 * semaine ») touche le haut de l'écran, et pas plus loin : en dessous, le classement
 * défile DANS sa section.
 *
 * Mécanique : la `section` reçoit exactement la hauteur qui fait que le défilement maximal
 * de la page pose l'ancre en haut. Tant que la page n'est pas arrivée en butée, la liste ne
 * défile pas (un doigt posé dessus fait monter la page) ; en butée, elle prend la main, et
 * revenue en haut de liste, le geste repart sur la page.
 */

import { useLayoutEffect, type RefObject } from 'react'

const MARGE_HAUT = 8
const HAUTEUR_MIN = 260

export function useDefilementBorne(
  ancre: RefObject<HTMLElement | null>,
  section: RefObject<HTMLElement | null>,
  liste: RefObject<HTMLElement | null>,
  actif = true,
): void {
  useLayoutEffect(() => {
    const a = ancre.current
    const s = section.current
    const l = liste.current
    const pg = s?.closest<HTMLElement>('.pg')
    if (!actif || !a || !s || !l || !pg) return

    let hauteur = 0
    const ajuste = () => {
      const rPg = pg.getBoundingClientRect()
      const rA = a.getBoundingClientRect()
      const rS = s.getBoundingClientRect()
      const apres = pg.scrollHeight - (rS.bottom - rPg.top + pg.scrollTop)
      const h = Math.max(HAUTEUR_MIN, Math.floor(pg.clientHeight - MARGE_HAUT - (rS.top - rA.top) - apres))
      if (Math.abs(h - hauteur) > 1) {
        hauteur = h
        s.style.height = `${h}px`
      }
      verrou()
    }
    const verrou = () => {
      const butee = pg.scrollTop >= pg.scrollHeight - pg.clientHeight - 2
      l.style.overflowY = butee ? 'auto' : 'hidden'
    }

    ajuste()
    const ro = new ResizeObserver(ajuste)
    ro.observe(pg)
    ro.observe(a)
    pg.addEventListener('scroll', verrou, { passive: true })
    return () => {
      ro.disconnect()
      pg.removeEventListener('scroll', verrou)
      s.style.height = ''
      l.style.overflowY = ''
    }
  }, [ancre, section, liste, actif])
}
