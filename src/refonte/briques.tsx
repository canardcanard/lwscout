/** Les briques des pages Réglages et Bots de la refonte : carte titrée, alerte, icônes. */

import type { ReactNode } from 'react'

export function Carte({
  titre,
  sous,
  icone,
  large,
  children,
}: {
  titre?: string
  sous?: ReactNode
  icone?: ReactNode
  large?: boolean
  children: ReactNode
}) {
  return (
    <section className={`card${large ? ' rf-large' : ''}`}>
      {titre && (
        <div className="rf-tete">
          {icone && <span className="rf-icone">{icone}</span>}
          <div style={{ minWidth: 0 }}>
            <h2 className="rf-titre">{titre}</h2>
            {sous && <p className="rf-sous">{sous}</p>}
          </div>
        </div>
      )}
      {children}
    </section>
  )
}

export function Alerte({ ton, icone, children }: { ton: 'ambre' | 'rouge' | 'vert'; icone?: ReactNode; children: ReactNode }) {
  return (
    <div className={`rf-alerte ${ton}`} role={ton === 'rouge' ? 'alert' : undefined}>
      {icone}
      <div>{children}</div>
    </div>
  )
}

const svg = (d: ReactNode) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
)

export const IconeAlerte = () =>
  svg(
    <>
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
      <path d="M12 9v4M12 17h.01" />
    </>,
  )
export const IconeId = () =>
  svg(
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <circle cx="9" cy="12" r="2.5" />
      <path d="M14 10h4M14 14h3" />
    </>,
  )
export const IconeGlobe = () =>
  svg(
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </>,
  )
export const IconeCadenas = () =>
  svg(
    <>
      <rect x="4" y="11" width="16" height="10" rx="2.5" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </>,
  )
export const IconeEquipe = () =>
  svg(
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" />
    </>,
  )
export const IconeBase = () =>
  svg(
    <>
      <ellipse cx="12" cy="6" rx="8" ry="3" />
      <path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
    </>,
  )
export const IconeCible = () =>
  svg(
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4" />
      <path d="M12 1v4M12 19v4M1 12h4M19 12h4" />
    </>,
  )
