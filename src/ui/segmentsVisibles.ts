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
const precedenteD = new WeakMap<HTMLElement, number>()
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
    traverse(rangee, actif, avant, precedenteD.get(rangee) ?? avant, g, d)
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
  precedenteD.set(rangee, d)
  if (avant === undefined)
    requestAnimationFrame(() => requestAnimationFrame(() => rangee.classList.remove('pastille-immobile')))
}

/**
 * LES LIBELLÉS TRAVERSÉS (demande d'Anthony du 2026-12-18) : quand la pastille passe
 * par-dessus un choix qu'elle ne fait que traverser (« T1 » en allant de « Dons » à
 * « THP »), son libellé passe brièvement en sombre et en gras, comme s'il était un instant
 * dessous. La fenêtre suit les deux bords : elle s'ouvre quand le bord d'arrivée atteint le
 * libellé, et se ferme quand le bord de départ l'a quitté.
 *
 * Web Animations plutôt qu'une classe : on ne touche ni à `className` ni à `style` d'un
 * bouton que React gère, et l'animation disparaît d'elle-même à la fin. C'est un VRAI gras :
 * chaque bouton a reçu d'avance la largeur de son libellé en gras (`fixeLargeurs`), donc
 * rien ne bouge quand il s'épaissit.
 */
const SOMBRE = '#0d1117'

/** Les deux courbes de `theme.css` (`--gelee`, `--trainee`), pour savoir QUAND un bord passe. */
const GELEE: [number, number, number, number] = [0.3, 1.65, 0.55, 1]
const TRAINEE: [number, number, number, number] = [0.6, 0, 0.25, 1]

/** Le premier instant (0..1) où la courbe atteint la fraction de trajet `cible`. */
function instantOu([x1, y1, x2, y2]: [number, number, number, number], cible: number): number {
  const b = (t: number, a: number, c: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * c + t ** 3
  for (let k = 0; k <= 100; k++) {
    const t = k / 100
    if (b(t, y1, y2) >= cible) return b(t, x1, x2)
  }
  return 1
}

function traverse(
  rangee: HTMLElement,
  actif: HTMLElement,
  avantG: number,
  avantD: number,
  g: number,
  d: number,
): void {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const versDroite = g > avantG
  const rapide = parseFloat(RAPIDE) * 1000
  const lent = parseFloat(LENT) * 1000
  rangee.querySelectorAll<HTMLElement>('.segment').forEach((b) => {
    if (b === actif || b.getAttribute('aria-pressed') === 'true') return
    const bg = b.offsetLeft
    const bd = bg + b.offsetWidth
    // Le bord d'arrivée ATTEINT le libellé, le bord de départ le QUITTE.
    const fa = versDroite ? (bg + 8 - avantD) / (d - avantD) : (avantG - (bd - 8)) / (avantG - g)
    const fb = versDroite ? (bd - 8 - avantG) / (g - avantG) : (avantD - (bg + 8)) / (avantD - d)
    if (fa <= 0 || fa >= 1 || fb <= 0 || fb >= 1) return
    // Réglé à l'œil sur des captures image par image : la pastille peinte devance d'environ
    // une image le calcul théorique, d'où l'avance prise sur les deux instants.
    const entree = Math.max(0, instantOu(GELEE, fa) * rapide - 40)
    const sortie = 0.7 * (30 + instantOu(TRAINEE, fb) * lent)
    if (sortie <= entree) return
    b.animate?.(
      [
        { offset: 0, color: SOMBRE, fontWeight: '700' },
        { offset: 0.85, color: SOMBRE, fontWeight: '700' },
        { offset: 1 },
      ],
      { delay: entree, duration: sortie - entree + 60, easing: 'linear' },
    )
  })
}

/**
 * LA LARGEUR DE CHAQUE BOUTON EST FIXÉE D'AVANCE, sur son libellé EN GRAS (demande
 * d'Anthony du 2026-12-18). Le choix actif et les libellés traversés passent en gras ; sans
 * cette réserve, chaque changement de graisse élargirait le bouton et ferait glisser ses
 * voisins. Mesuré une fois par libellé : un texte qui change (« S40 ») est remesuré.
 *
 * `minWidth` est la seule propriété écrite sur un bouton géré par React, et aucun
 * composant ne la pose lui-même : React ne l'écrase donc pas.
 */
const mesures = new WeakMap<HTMLElement, string>()

function fixeLargeurs(rangee: HTMLElement): void {
  rangee.querySelectorAll<HTMLElement>('.segment').forEach((b) => {
    const texte = b.textContent ?? ''
    if (mesures.get(b) === texte) return
    b.style.minWidth = ''
    const graisse = b.style.fontWeight
    b.style.fontWeight = '700'
    // `offsetWidth` et non `getBoundingClientRect()` : le choix actif joue une animation
    // d'apparition (`scale(0.9)` → 1), et une mesure prise pendant ce rétrécissement
    // réservait 10 % de trop peu — le bouton « Vs », actif à l'ouverture, faisait alors
    // bouger toute la rangée. `offsetWidth` lit la mise en page, sans les transformations.
    const large = b.offsetWidth
    b.style.fontWeight = graisse
    if (large > 0) {
      // +1 px : la graisse 650 du choix actif peut arrondir au pixel du dessus.
      b.style.minWidth = `${Math.ceil(large) + 1}px`
      mesures.set(b, texte)
    }
  })
}

/** Branche l'observation sur tout le document. Rend la fonction qui la coupe. */
export function surveilleSegments(racine: HTMLElement = document.body): () => void {
  let attente = 0
  let premier = true
  const passe = () => {
    attente = 0
    racine.querySelectorAll<HTMLElement>(SELECTEUR).forEach((r) => {
      fixeLargeurs(r)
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
