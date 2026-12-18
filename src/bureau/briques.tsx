/** Les briques de la console d'ordinateur : segments, en-têtes triables, recherche, état vide. */

import type { CSSProperties, ReactNode } from 'react'
import { reduit } from '../mobile/briques'

/** L'entrée d'une ligne, rejouée à chaque `ep`. */
export const entreeB = (ep: number, retardMs: number): CSSProperties =>
  reduit() ? {} : { animation: `lwd-rowIn${ep % 2} .6s cubic-bezier(.22,1,.36,1) ${retardMs}ms both` }

/** L'apparition d'un bloc. */
export const apparait = (retard: number): CSSProperties => ({ animation: `lwd-pageIn .7s cubic-bezier(.22,1,.36,1) ${retard}s both` })

/** La lueur qui suit la souris sur une carte. */
export const lueur = (e: React.MouseEvent<HTMLElement>) => {
  const el = e.currentTarget
  const r = el.getBoundingClientRect()
  el.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`)
  el.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`)
}

export function SegB<T extends string | number>({
  label,
  options,
  valeur,
  surChoix,
  mono,
  largeur,
  couleur,
  role = 'group',
  className,
}: {
  label: string
  options: [T, string, boolean?][]
  valeur: T
  surChoix: (v: T) => void
  mono?: boolean
  largeur?: number | string
  couleur?: string
  role?: 'group' | 'tablist'
  className?: string
}) {
  const n = options.length
  const i = Math.max(0, options.findIndex(([v]) => v === valeur))
  return (
    <div
      className={`seg${className ? ` ${className}` : ''}`}
      role={role}
      aria-label={label}
      style={{ gridTemplateColumns: `repeat(${n},1fr)`, ...(largeur !== undefined ? { width: largeur } : {}) }}
    >
      <span
        className="ind"
        aria-hidden="true"
        style={{ width: `calc((100% - 8px) / ${n})`, transform: `translateX(${i * 100}%)`, ...(couleur ? { background: couleur } : {}) }}
      />
      {options.map(([v, lib, off]) => (
        <button
          key={String(v)}
          type="button"
          role={role === 'tablist' ? 'tab' : undefined}
          aria-selected={role === 'tablist' ? v === valeur : undefined}
          aria-pressed={role === 'tablist' ? undefined : v === valeur}
          className={`segb${mono ? ' mono' : ''}${v === valeur ? ' on' : ''}${off ? ' off' : ''}`}
          onClick={() => surChoix(v)}
        >
          {lib}
        </button>
      ))}
    </div>
  )
}

/** Un en-tête de colonne triable : la flèche dit le sens, pâle quand la colonne ne trie pas. */
export function EnteteTri({ actif, sens, surClic, children }: { actif: boolean; sens: 1 | -1; surClic: () => void; children: ReactNode }) {
  return (
    <button type="button" className="hb" onClick={surClic}>
      {children}
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ opacity: actif ? 1 : 0.28, transform: `rotate(${actif && sens === -1 ? 180 : 0}deg)` }}>
        <path d="m6 15 6-6 6 6" />
      </svg>
    </button>
  )
}

export function RechercheB({ valeur, surSaisie, libelle, max = 380 }: { valeur: string; surSaisie: (v: string) => void; libelle: string; max?: number }) {
  return (
    <label style={{ position: 'relative', display: 'block', flex: 1, minWidth: 220, maxWidth: max }}>
      <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{libelle}</span>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={{ position: 'absolute', left: 14, top: 13, color: 'var(--mu)' }}>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input type="text" className="rech" value={valeur} onChange={(e) => surSaisie(e.target.value)} placeholder={libelle} />
    </label>
  )
}

/** L'état vide : un anneau qui respire, un titre, une phrase. */
export function VideB({ titre, texte }: { titre: string; texte: ReactNode }) {
  return (
    <section className="card" style={{ padding: '72px 32px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, textAlign: 'center', ...apparait(0) }}>
      <div aria-hidden="true" style={{ position: 'relative', width: 96, height: 96, display: 'grid', placeItems: 'center' }}>
        <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '2px solid var(--ac)', opacity: 0.35, animation: 'lwd-breathe 3.6s ease-in-out infinite' }} />
        <span style={{ position: 'absolute', inset: 16, borderRadius: '50%', background: 'color-mix(in srgb,var(--ac) 22%,transparent)', animation: 'lwd-breathe 3.6s ease-in-out infinite .5s' }} />
        <span style={{ width: 12, height: 12, borderRadius: '50%', background: 'var(--ac)' }} />
      </div>
      <div className="disp" style={{ fontSize: 24, fontWeight: 600 }}>
        {titre}
      </div>
      <div style={{ fontSize: 15, color: 'var(--mu)', maxWidth: 420, lineHeight: 1.5 }}>{texte}</div>
    </section>
  )
}
