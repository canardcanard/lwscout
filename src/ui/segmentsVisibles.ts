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

/**
 * LA PASTILLE LIQUIDE (demande d'Anthony du 2026-12-18 : « un genre de déplacement
 * liquide »). Le fond vert du segment actif n'est plus peint par le bouton : c'est un
 * `::before` de la rangée, placé par quatre variables CSS, qui GLISSE d'un choix à l'autre.
 *
 * L'effet liquide tient à un détail : les deux bords ne partent pas ensemble. Le bord
 * d'arrivée file en premier (courbe rapide), le bord de départ suit plus lentement : la
 * pastille s'étire vers sa cible comme une goutte, puis se resserre en se posant. Les deux
 * durées sont échangées selon le sens du déplacement (`--seg-t-g` / `--seg-t-d`), et la
 * couleur de chaque bord voyage avec lui (dégradé de la couleur A vers la couleur B).
 *
 * Aucun nœud n'est ajouté dans le DOM que React gère : tout passe par le style de la
 * rangée. Sans JavaScript, ou avant la première mesure, le bouton actif garde son propre
 * fond (`.segments:not(.avec-pastille)`), donc on sait toujours ce qui est choisi.
 */
const precedente = new WeakMap<HTMLElement, number>()
const minuteries = new WeakMap<HTMLElement, number>()
/** Le bord d'arrivée : vite, et il dépasse un peu sa cible avant de revenir (`--gelee`). */
const RAPIDE = '0.24s'
/** Le bord de départ : il décolle un instant après, et traîne (`--trainee`). */
const LENT = '0.42s'

export function placePastille(rangee: HTMLElement): void {
  const actif = rangee.querySelector<HTMLElement>(ACTIF)
  if (!actif) {
    rangee.classList.remove('avec-pastille')
    precedente.delete(rangee)
    return
  }
  const g = actif.offsetLeft
  const d = g + actif.offsetWidth
  const avant = precedente.get(rangee)
  const st = rangee.style
  if (avant === undefined) {
    // Première pose : sans animation, la pastille apparaît déjà sous le bon choix.
    rangee.classList.add('pastille-immobile')
  } else if (avant !== g) {
    rangee.classList.remove('pastille-immobile')
    const versDroite = g > avant
    // Chaque bord a sa durée, sa courbe et son délai ; la COULEUR de chaque bord suit le
    // même rythme que lui, donc pendant le trajet la pastille est un dégradé de l'ancienne
    // couleur (côté qui traîne) vers la nouvelle (côté qui arrive).
    st.setProperty('--seg-t-g', versDroite ? LENT : RAPIDE)
    st.setProperty('--seg-t-d', versDroite ? RAPIDE : LENT)
    st.setProperty('--seg-e-g', versDroite ? 'var(--trainee)' : 'var(--gelee)')
    st.setProperty('--seg-e-d', versDroite ? 'var(--gelee)' : 'var(--trainee)')
    st.setProperty('--seg-r-g', versDroite ? '0.03s' : '0s')
    st.setProperty('--seg-r-d', versDroite ? '0s' : '0.03s')
    // La goutte s'amincit pendant qu'elle s'étire, puis reprend son épaisseur en se posant.
    rangee.classList.add('pastille-en-route')
    clearTimeout(minuteries.get(rangee))
    minuteries.set(
      rangee,
      window.setTimeout(() => rangee.classList.remove('pastille-en-route'), 120),
    )
  }
  // La couleur du choix : `data-couleur` sur le bouton (les classements de la flotte),
  // sinon le vert de l'accent.
  const couleur = actif.dataset.couleur
  if (couleur) st.setProperty('--seg-c', couleur)
  else st.removeProperty('--seg-c')
  st.setProperty('--seg-g', `${g}px`)
  // `right` se compte depuis le bord droit VISIBLE de la rangée (sa boîte de remplissage),
  // même quand le contenu défile : il peut donc être négatif, et c'est voulu.
  st.setProperty('--seg-d', `${rangee.clientWidth - d}px`)
  st.setProperty('--seg-h', `${actif.offsetTop}px`)
  st.setProperty('--seg-b', `${rangee.clientHeight - actif.offsetTop - actif.offsetHeight}px`)
  rangee.classList.add('avec-pastille')
  precedente.set(rangee, g)
  if (avant === undefined)
    requestAnimationFrame(() => requestAnimationFrame(() => rangee.classList.remove('pastille-immobile')))
}

/** Branche l'observation sur tout le document. Rend la fonction qui la coupe. */
export function surveilleSegments(racine: HTMLElement = document.body): () => void {
  let attente = 0
  let premier = true
  const passe = () => {
    attente = 0
    racine.querySelectorAll<HTMLElement>(SELECTEUR).forEach((r) => {
      placePastille(r)
      rameneActif(r, !premier)
    })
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
    attributeFilter: ['aria-pressed', 'data-couleur'],
  })
  window.addEventListener('resize', planifie)
  planifie()
  return () => {
    obs.disconnect()
    window.removeEventListener('resize', planifie)
    if (attente) cancelAnimationFrame(attente)
  }
}
