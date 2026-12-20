/**
 * LE SCORE D'UN JOUR, page Train > Vs > Semaines (demande d'Anthony du 2026-12-20).
 *
 *   • score à l'objectif (ou jour non jugé) : le nombre seul ;
 *   • score SOUS l'objectif : un bouton entouré, une croix rouge à gauche dans le bouton —
 *     il y a une action possible ;
 *   • dérogation posée : la coche remplace la croix, le contenu passe au vert, et un crayon
 *     blanc apparaît À L'EXTÉRIEUR gauche du bouton.
 *
 * Le nombre ne bouge pas d'un état à l'autre : toutes les variantes ont la même marge droite
 * et la même bordure (transparente pour le nombre seul), et le crayon est posé en absolu.
 * Les classes `sc-*` sont définies dans les deux feuilles (`.lwd` et `.lw`).
 */

import type { CaseJour } from '../data/train'
import { nombre } from '../data/format'

const Croix = () => (
  <svg className="sc-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden="true">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
)
const Coche = () => (
  <svg className="sc-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12l5 5L20 7" />
  </svg>
)
const Crayon = () => (
  <svg className="sc-crayon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
)

export function ScoreDerog({
  c,
  modifiable,
  title,
  label,
  surClic,
}: {
  c: CaseJour
  /** R4/R5, jour relevé, objectif fixé. */
  modifiable: boolean
  title?: string
  label: string
  surClic: () => void
}) {
  const texte = c.retenu === null ? '—' : nombre(c.retenu)
  const action = c.derogation || c.atteint === false
  if (!action)
    return (
      <span className={`mono sc ${c.atteint ? 'ok' : ''}`} title={title} style={c.atteint === null ? { color: 'var(--mu)' } : undefined}>
        {texte}
      </span>
    )
  const classe = `mono sc sc-action ${c.derogation ? 'sc-derog ok' : 'sc-manque ko'}`
  const contenu = (
    <>
      {c.derogation && <Crayon />}
      {c.derogation ? <Coche /> : <Croix />}
      {texte}
    </>
  )
  if (!modifiable)
    return (
      <span className={classe} title={title}>
        {contenu}
      </span>
    )
  return (
    <button type="button" className={`${classe} sc-btn`} title={title} aria-label={label} aria-pressed={c.derogation} onClick={surClic}>
      {contenu}
    </button>
  )
}
