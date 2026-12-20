/**
 * MA LIGNE — la place de l'utilisateur, collée en bas de la page, sur toutes les pages qui
 * affichent un classement (demande d'Anthony du 2026-12-20).
 *
 * L'utilisateur est reconnu par son UID (`reglages/uid.ts`). Sans UID, ou absent du
 * classement : rien. Un clic ramène au tableau et y centre sa ligne — les lignes portent
 * `data-ligne={uid}`, et `scrollIntoView` fait défiler la page ET la zone du tableau.
 *
 * Trois présentations sont proposées (`VARIANTES`). La retenue est `VARIANTE_DEFAUT` ;
 * `localStorage['lwscout.ma-ligne']` permet d'essayer les autres sans recompiler.
 */

import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { t } from '../i18n'
import './maLigne.css'

export const VARIANTES = ['carte', 'bandeau', 'tableau'] as const
export type VarianteMaLigne = (typeof VARIANTES)[number]
export const VARIANTE_DEFAUT: VarianteMaLigne = 'tableau'

function variante(): VarianteMaLigne {
  try {
    const v = window.localStorage.getItem('lwscout.ma-ligne')
    return (VARIANTES as readonly string[]).includes(v ?? '') ? (v as VarianteMaLigne) : VARIANTE_DEFAUT
  } catch {
    return VARIANTE_DEFAUT
  }
}

/** Fait défiler jusqu'à la ligne `uid` d'un classement et la centre dans son tableau. */
export function allerALaLigne(uid: string): boolean {
  const el = document.querySelector<HTMLElement>(`[data-ligne="${CSS.escape(uid)}"]`)
  if (!el) return false
  el.scrollIntoView({ block: 'center', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  el.classList.remove('ligne-trouvee')
  void el.offsetWidth
  el.classList.add('ligne-trouvee')
  return true
}

export function MaLigne({
  uid,
  rang,
  tag,
  nom,
  part,
  valeur,
  couleur = 'var(--ac)',
  avant,
}: {
  uid: string
  rang: number | null
  tag?: string
  nom: string
  /** Une colonne de plus, au besoin (« 38,6 % »). */
  part?: string
  valeur: ReactNode
  couleur?: string
  /** Appelé avant de chercher la ligne : vider une recherche ou un filtre qui la cache. */
  avant?: () => void
}) {
  const [racine, setRacine] = useState<Element | null>(null)
  useEffect(() => setRacine(document.querySelector('.lw, .lwd') ?? document.body), [])
  if (!racine) return null
  const v = variante()
  const medaille = rang !== null && rang <= 3
  const clic = () => {
    if (allerALaLigne(uid)) return
    avant?.()
    window.setTimeout(() => allerALaLigne(uid), 80)
  }
  return createPortal(
    <button type="button" className={`ma-ligne ma-ligne--${v}`} onClick={clic} aria-label={t('ma-ligne.aller', { nom })} style={{ ['--ml' as string]: couleur }}>
      <span className="ml-rang">{rang === null ? '—' : medaille ? <span className={`medal m${rang}`}>{rang}</span> : rang}</span>
      {tag !== undefined ? <span className="ml-tag">{tag || '—'}</span> : <span />}
      <span className="ml-id">
        <span className="ml-sur">{t('ma-ligne.ta-place')}</span>
        <span className="ml-nom" dir="auto">
          {nom}
        </span>
      </span>
      {part !== undefined ? <span className="ml-part mono">{part}</span> : <span className="ml-part" />}
      <span className="ml-val mono">{valeur}</span>
      <svg className="ml-fleche" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m6 15 6-6 6 6" />
      </svg>
    </button>,
    racine,
  )
}

/** La place réservée en bas de page, pour que la barre ne cache jamais la fin du tableau. */
export const EspaceMaLigne = () => <div className="ma-ligne-espace" aria-hidden="true" />
