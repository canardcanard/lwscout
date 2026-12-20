/**
 * LE CHAMP D'HEURE, au format de la LANGUE DU SITE (demande d'Anthony, 2026-12-20).
 *
 * `<input type="time">` suit la langue du système, pas celle du site : un Français dont
 * Windows est en anglais voyait « 09:00 PM ». Ici deux listes — heures, minutes — en 24 h,
 * sauf pour les langues qui comptent en 12 h (l'anglais), où l'heure se lit « 9 PM ».
 * La valeur reste toujours « HH:MM » sur 24 h.
 */

import { useMemo, type FocusEvent, type KeyboardEvent } from 'react'
import { locale } from '../i18n'
import './champHeure.css'

const deux = (n: number) => String(n).padStart(2, '0')

/**
 * Vrai si la langue du site lit l'heure sur 12 h. L'anglais (le site parle en « en-GB »,
 * qu'`Intl` met en 24 h) est forcé en AM / PM, comme le coréen et le chinois qui le sont
 * déjà ; toutes les autres langues restent en 24 h.
 */
export function douzeHeures(loc: string = locale()): boolean {
  if (loc.startsWith('en')) return true
  const cycle = new Intl.DateTimeFormat(loc, { hour: 'numeric' }).resolvedOptions().hourCycle
  return cycle === 'h12' || cycle === 'h11'
}

/** Le libellé d'une heure (0-23) dans la liste : « 21 », « 9 PM », « 오후 9시 ». */
export function libelleHeure(h: number, loc: string = locale()): string {
  if (!douzeHeures(loc)) return deux(h)
  return new Intl.DateTimeFormat(loc.startsWith('en') ? 'en-US' : loc, { hour: 'numeric', hour12: true, timeZone: 'UTC' }).format(
    Date.UTC(2020, 0, 1, h),
  )
}

export function ChampHeure({
  valeur,
  surChange,
  libelle,
  className,
  autoFocus,
  surSortie,
  surTouche,
}: {
  /** « HH:MM », ou `''` si rien n'est choisi. */
  valeur: string
  surChange: (v: string) => void
  libelle: string
  className?: string
  autoFocus?: boolean
  /** Appelé quand le focus quitte le champ entier (pas en passant d'une liste à l'autre). */
  surSortie?: () => void
  surTouche?: (e: KeyboardEvent) => void
}) {
  const loc = locale()
  const heures = useMemo(() => Array.from({ length: 24 }, (_, h) => libelleHeure(h, loc)), [loc])
  const m = /^(\d{2}):(\d{2})$/.exec(valeur)
  const h = m ? Number(m[1]) : null
  const mi = m ? Number(m[2]) : null
  const minutes = Array.from({ length: 12 }, (_, i) => i * 5)
  if (mi !== null && !minutes.includes(mi)) minutes.push(mi), minutes.sort((a, b) => a - b)

  const sortie = (e: FocusEvent<HTMLSpanElement>) => {
    if (surSortie && !e.currentTarget.contains(e.relatedTarget as Node | null)) surSortie()
  }

  return (
    <span className={`champ-heure ${className ?? ''}`} role="group" aria-label={libelle} onBlur={sortie} onKeyDown={surTouche}>
      <select
        className="champ-heure-h"
        value={h ?? ''}
        autoFocus={autoFocus}
        aria-label={`${libelle} (h)`}
        onChange={(e) => surChange(e.target.value === '' ? '' : `${deux(Number(e.target.value))}:${deux(mi ?? 0)}`)}
      >
        <option value="">--</option>
        {heures.map((l, i) => (
          <option key={i} value={i}>
            {l}
          </option>
        ))}
      </select>
      <span className="champ-heure-sep" aria-hidden="true">:</span>
      <select
        className="champ-heure-m"
        value={mi ?? ''}
        aria-label={`${libelle} (min)`}
        onChange={(e) => surChange(e.target.value === '' ? '' : `${deux(h ?? 0)}:${deux(Number(e.target.value))}`)}
      >
        <option value="">--</option>
        {minutes.map((x) => (
          <option key={x} value={x}>
            {deux(x)}
          </option>
        ))}
      </select>
    </span>
  )
}
