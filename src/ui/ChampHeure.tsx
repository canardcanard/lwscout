/**
 * LE CHAMP D'HEURE, en UN SEUL champ, au format de la LANGUE DU SITE (demandes d'Anthony,
 * 2026-12-20).
 *
 * `<input type="time">` suit la langue du système, pas celle du site : un Français dont
 * Windows est en anglais voyait « 09:00 PM ». Ici un champ texte qui comprend ce qu'on
 * tape — « 2130 », « 21h30 », « 21:30 », « 9:30 pm », « 9pm » — et le remet en forme en
 * quittant le champ : « 21:30 » en 24 h, « 9:30 PM » pour les langues en 12 h (anglais,
 * coréen, chinois). La valeur rendue reste toujours « HH:MM » sur 24 h.
 */

import { useEffect, useState, type KeyboardEvent } from 'react'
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

/** « HH:MM » (24 h) → ce que le champ affiche : « 21:30 » ou « 9:30 PM ». */
export function afficheHeure(v: string, loc: string = locale()): string {
  const m = /^(\d{2}):(\d{2})$/.exec(v)
  if (!m) return v
  const h = Number(m[1])
  if (!douzeHeures(loc)) return v
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`
}

/**
 * Ce qu'on a tapé → « HH:MM » (24 h), ou `null` si c'est illisible. Comprend « 2130 »,
 * « 930 », « 21 », « 21h », « 21h30 », « 21:30 », « 21.30 », « 9:30 pm », « 9pm »,
 * « 오후 9:30 », « 下午9:30 ».
 */
export function lisHeure(saisie: string): string | null {
  let s = saisie.trim().toLowerCase().replace(/\s+/g, '')
  if (!s) return null
  let apres: boolean | null = null
  const pm = /(pm|p\.m\.|오후|下午)/
  const am = /(am|a\.m\.|오전|上午)/
  if (pm.test(s)) apres = true
  else if (am.test(s)) apres = false
  s = s.replace(pm, '').replace(am, '')
  let h: number
  let mi: number
  const sep = /^(\d{1,2})[:h.](\d{0,2})$/.exec(s)
  if (sep) {
    h = Number(sep[1])
    mi = sep[2] ? Number(sep[2]) : 0
    if (sep[2] && sep[2].length === 1) return null
  } else if (/^\d{1,4}$/.test(s)) {
    if (s.length <= 2) {
      h = Number(s)
      mi = 0
    } else {
      h = Number(s.slice(0, -2))
      mi = Number(s.slice(-2))
    }
  } else return null
  if (apres !== null) {
    if (h < 1 || h > 12) return null
    h = (h % 12) + (apres ? 12 : 0)
  }
  if (h > 23 || mi > 59) return null
  return `${deux(h)}:${deux(mi)}`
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
  /** « HH:MM », ou `''` si rien n'est choisi (ou si la saisie est illisible). */
  valeur: string
  surChange: (v: string) => void
  libelle: string
  className?: string
  autoFocus?: boolean
  surSortie?: () => void
  surTouche?: (e: KeyboardEvent) => void
}) {
  const loc = locale()
  const [texte, setTexte] = useState(() => afficheHeure(valeur, loc))
  const [focus, setFocus] = useState(false)
  // Une valeur qui change de l'extérieur (pas pendant la frappe) se réaffiche.
  useEffect(() => {
    if (!focus) setTexte(afficheHeure(valeur, loc))
  }, [valeur, loc, focus])

  const illisible = texte.trim() !== '' && lisHeure(texte) === null
  return (
    <input
      type="text"
      className={`champ-heure${illisible ? ' illisible' : ''} ${className ?? ''}`}
      value={texte}
      autoFocus={autoFocus}
      aria-label={libelle}
      aria-invalid={illisible || undefined}
      placeholder={douzeHeures(loc) ? '9:00 PM' : '21:00'}
      inputMode={douzeHeures(loc) ? 'text' : 'numeric'}
      autoComplete="off"
      maxLength={12}
      onFocus={(e) => {
        setFocus(true)
        e.currentTarget.select()
      }}
      onChange={(e) => {
        setTexte(e.target.value)
        surChange(lisHeure(e.target.value) ?? '')
      }}
      onBlur={() => {
        setFocus(false)
        const v = lisHeure(texte)
        if (v) setTexte(afficheHeure(v, loc))
        surSortie?.()
      }}
      onKeyDown={surTouche}
    />
  )
}
