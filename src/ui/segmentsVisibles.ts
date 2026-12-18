/**
 * SUR TÉLÉPHONE, UNE RANGÉE DE SEGMENTS DÉFILE AU LIEU DE PASSER À LA LIGNE — et le
 * segment actif doit rester À L'ÉCRAN (demande d'Anthony du 2026-12-18 : « les sliders
 * reviennent à la ligne »).
 *
 * La convention retenue est celle des onglets défilants d'Android et des barres de
 * filtres des applis mobiles : une seule ligne, qu'on fait glisser au doigt (CSS,
 * `@media (max-width: 760px)` dans `theme.css`). Son seul piège : un choix actif tout au
 * bout (« Total », « Semaine 4 », « Samedi ») peut s'ouvrir HORS de l'écran, et l'on
 * croirait alors que rien n'est choisi. Ce module le ramène dans la vue.
 *
 * Il observe le DOM plutôt que d'être appelé par chaque rangée : une dizaine de rangées
 * `.segments` sont écrites à la main dans les vues, et une règle qu'il faut se rappeler
 * d'appliquer à chaque nouvelle rangée finit oubliée. Il ne touche qu'à `scrollLeft`
 * d'une rangée qui déborde — jamais au défilement de la page.
 */

const SELECTEUR = '.segments'
const ACTIF = '[aria-pressed="true"]'

export function rameneActif(rangee: HTMLElement, doux: boolean): void {
  if (rangee.scrollWidth <= rangee.clientWidth + 1) return
  const actif = rangee.querySelector<HTMLElement>(ACTIF)
  if (!actif) return
  // `.segments` est positionné (`position: relative`) : offsetLeft se lit dans la rangée.
  const g = actif.offsetLeft
  const d = g + actif.offsetWidth
  const marge = 24
  let cible: number | null = null
  if (g - marge < rangee.scrollLeft) cible = Math.max(0, g - marge)
  else if (d + marge > rangee.scrollLeft + rangee.clientWidth)
    cible = d + marge - rangee.clientWidth
  if (cible !== null) rangee.scrollTo({ left: cible, behavior: doux ? 'smooth' : 'auto' })
}

/** Branche l'observation sur tout le document. Rend la fonction qui la coupe. */
export function surveilleSegments(racine: HTMLElement = document.body): () => void {
  let attente = 0
  let premier = true
  const passe = () => {
    attente = 0
    racine.querySelectorAll<HTMLElement>(SELECTEUR).forEach((r) => rameneActif(r, !premier))
    premier = false
  }
  const planifie = () => {
    if (!attente) attente = requestAnimationFrame(passe)
  }
  const obs = new MutationObserver(planifie)
  obs.observe(racine, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['aria-pressed'],
  })
  window.addEventListener('resize', planifie)
  planifie()
  return () => {
    obs.disconnect()
    window.removeEventListener('resize', planifie)
    if (attente) cancelAnimationFrame(attente)
  }
}
