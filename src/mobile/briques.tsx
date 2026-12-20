/**
 * Les briques communes de la console téléphone : segments à pastille glissante, état vide,
 * champ de recherche, compteur qui défile, et les animations d'entrée des lignes.
 */

import type React from 'react'

import { useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { datesDe, datesLigue, lundiDe } from '../data/ligue'
import { formatDate, t } from '../i18n'
import { Ctx } from './selection'

/** L'utilisateur a demandé moins de mouvement : on pose les valeurs sans les animer. */
export const reduit = (): boolean =>
  typeof window !== 'undefined' &&
  !!window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * L'ENTRÉE D'UNE LIGNE : un simple fondu, court, rejoué seulement quand la SÉLECTION change
 * (`ep`), jamais en changeant de page. Pas de glissé vers le haut ni de mise à l'échelle :
 * cent lignes qui montent ensemble faisaient saccader le téléphone. Au-delà de ~300 ms de
 * retard (les lignes sous le pli), plus d'animation du tout : la ligne est simplement là.
 */
export const entree = (actif: boolean, ep: number, retardMs: number): CSSProperties =>
  actif && ep > 0 && retardMs <= 300
    ? { animation: `rowIn${ep % 2} .32s ease-out ${Math.round(retardMs * 0.5)}ms both` }
    : {}

/** Une barre qui pousse depuis la gauche — mêmes bornes que `entree`. */
export const pousse = (actif: boolean, ep: number, retardMs: number): string =>
  actif && ep > 0 && retardMs <= 300 ? `growX${ep % 2} .6s cubic-bezier(.22,1,.36,1) ${Math.round(retardMs * 0.5)}ms both` : 'none'

/**
 * UN CHIFFRE QUI DÉFILE de sa valeur précédente à la nouvelle (0,7 s), seulement quand la
 * valeur ou `cle` change sur la page affichée. Arriver sur une page ne rejoue RIEN : le
 * chiffre est déjà juste, et il le reste.
 */
export function useCompte(cible: number, actif: boolean, cle: string): number {
  const [v, setV] = useState(cible)
  const courant = useRef(cible)
  const actifRef = useRef(actif)
  actifRef.current = actif
  useEffect(() => {
    const de = courant.current
    if (!actifRef.current || reduit() || de === cible) {
      courant.current = cible
      setV(cible)
      return
    }
    const t0 = performance.now()
    let raf = 0
    const pas = (now: number) => {
      const k = Math.min(1, (now - t0) / 700)
      const e = k === 1 ? 1 : 1 - Math.pow(2, -10 * k)
      courant.current = de + (cible - de) * e
      setV(courant.current)
      if (k < 1) raf = requestAnimationFrame(pas)
    }
    raf = requestAnimationFrame(pas)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cible, cle])
  return v
}

/** Un groupe de boutons à pastille glissante (le « segmented control »). */
export function Seg<T extends string | number>({
  label,
  options,
  valeur,
  surChoix,
  couleur,
  mono,
  taille,
  role = 'group',
  glisse,
}: {
  label: string
  options: [T, string][]
  valeur: T
  surChoix: (v: T) => void
  couleur?: string
  mono?: boolean
  taille?: number
  role?: 'group' | 'tablist'
  /** Position de la pastille pilotée par le défilement (variable CSS), au lieu de `valeur`. */
  glisse?: string
}) {
  const n = options.length
  const i = Math.max(0, options.findIndex(([v]) => v === valeur))
  return (
    <div className="seg" role={role} aria-label={label} style={{ gridTemplateColumns: `repeat(${n},1fr)` }}>
      <span
        className={`ind${glisse ? ' m-live' : ''}`}
        aria-hidden="true"
        style={{
          width: `calc((100% - 8px) / ${n})`,
          transform: glisse ? `translateX(calc(var(${glisse},0) * 100%))` : `translateX(${i * 100}%)`,
          ...(couleur ? { background: couleur } : {}),
        }}
      />
      {options.map(([v, lib]) => (
        <button
          key={String(v)}
          type="button"
          role={role === 'tablist' ? 'tab' : undefined}
          aria-selected={role === 'tablist' ? v === valeur : undefined}
          aria-pressed={role === 'tablist' ? undefined : v === valeur}
          className={`segb${mono ? ' mono' : ''}${v === valeur ? ' on' : ''}`}
          style={taille ? { fontSize: taille, padding: 0 } : { padding: 0 }}
          onClick={() => surChoix(v)}
        >
          {lib}
        </button>
      ))}
    </div>
  )
}

/** L'état vide : deux anneaux qui respirent, un titre, une phrase. */
export function Vide({ titre, texte }: { titre: string; texte: ReactNode }) {
  return (
    <section className="card m-vide">
      <div className="m-vide-anneaux" aria-hidden="true">
        <span />
        <span />
      </div>
      <div className="m-vide-titre">{titre}</div>
      <div className="m-vide-texte">{texte}</div>
    </section>
  )
}

export function Recherche({
  valeur,
  surSaisie,
  libelle,
}: {
  valeur: string
  surSaisie: (v: string) => void
  libelle: string
}) {
  return (
    <label className="recherche">
      <span className="masque">{libelle}</span>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input type="text" value={valeur} onChange={(e) => surSaisie(e.target.value)} placeholder={libelle} />
    </label>
  )
}

/** En-tête de page : grand titre et une phrase. */
/** Sous le sous-titre : les dates de la semaine ouverte (ou de la ligue, sur « Total »). */
function DatesTete({ total }: { total?: boolean }) {
  const ctx = useContext(Ctx)
  if (!ctx || ctx.ligue <= 0) return null
  const texte =
    total
      ? `${datesLigue(ctx.ligue)} · ${t('bureau.toute-la-ligue', { l: ctx.ligue })}`
      : `${datesDe(ctx.ouverte)}${ctx.ouverte === ctx.courante ? ` · ${t('bureau.semaine-en-cours')}` : ''}`
  return <p className="dates-tete">{texte}</p>
}

export function Tete({ titre, sous, action, total }: { titre: string; sous: string; action?: React.ReactNode; total?: boolean }) {
  return (
    <div className="hd">
      <div className="hd-ligne">
        <h1 className="titre">{titre}</h1>
        {action}
      </div>
      <p className="sous">{sous}</p>
      <DatesTete total={total} />
    </div>
  )
}

/** Sans accents ni casse : « eloise » trouve « Éloïse ». */
export const plie = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

// ──────────────────────────────────────────────────────────────── dates

const JOUR = 86_400_000

/** « 14 → 20 déc. », « 28 déc. → 3 janv. » */
export function datesCourtes(iso: string): string {
  const l = lundiDe(iso)
  if (l === null) return ''
  const d = new Date(l)
  const f = new Date(l + 6 * JOUR)
  const memeMois = d.getUTCMonth() === f.getUTCMonth()
  const a = formatDate(d, memeMois ? { day: 'numeric', timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const b = formatDate(f, { day: 'numeric', month: 'short', timeZone: 'UTC' })
  return `${a} → ${b}`
}

/** Le jour `i` (0 = lundi) de la semaine ISO, en « 14 déc. ». */
export function dateDuJour(iso: string, i: number): string {
  const l = lundiDe(iso)
  return l === null ? '' : formatDate(new Date(l + i * JOUR), { day: 'numeric', month: 'short', timeZone: 'UTC' })
}
