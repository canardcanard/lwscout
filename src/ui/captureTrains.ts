/**
 * LA CAPTURE DES TRAINS (demande d'Anthony du 2026-12-21 : « un bouton copier et ça ressort
 * un PNG déjà crop comme il faut pour afficher les trains »).
 *
 * ── UNE IMAGE DESSINÉE, PAS UNE PHOTO DE L'ÉCRAN ────────────────────────────────────
 *
 * Photographier la grille de la page embarquerait ce qui l'entoure (crayons, survols,
 * animations d'entrée, barre du haut) et changerait d'allure entre téléphone et ordinateur.
 * L'image est donc REDESSINÉE dans un canevas, toujours au même gabarit : un titre (alliance,
 * ligue, dates), les deux horaires, puis une ligne par jour qui porte au moins une case. Les
 * jours vides ne sont pas dessinés : c'est le recadrage.
 *
 * ── COPIER, SINON PARTAGER, SINON TÉLÉCHARGER ───────────────────────────────────────
 *
 * Le presse-papier reçoit le PNG quand le navigateur le permet (`ClipboardItem`, qu'on lui
 * passe sous forme de promesse : Safari refuse une écriture qui n'est pas lancée pendant le
 * clic). Sinon, la feuille de partage du téléphone, sinon un fichier téléchargé.
 */

import { attribue, cleCase, HORAIRES_FLOTTE, JOURS_FLOTTE, ROLES, type Classements, type ParametrageTrains } from '../data/flotte'
import { horaireLocal } from '../data/evenements'
import { majuscule, nomDuJour, t, type Cle } from '../i18n'
import { ligueDe } from '../data/ligue'
import { dit, info, libType } from '../mobile/PageTrain'

export interface CelluleCapture {
  /** « VS #3 », « JEU » ; vide pour une case non posée. */
  tag: string
  nom: string
  /** Couleur du classement ; `null` pour une case non posée. */
  couleur: string | null
  /** Le nom n'est pas un joueur (« désigné en jeu », « personne »…) : écrit en gris. */
  muet: boolean
  /** Joueur forcé par un R4. */
  force: boolean
}

export interface DonneesCapture {
  titre: string
  sousTitre: string
  horaires: string[]
  roles: string[]
  /** Les jours qui portent au moins une case ; quatre cellules chacun (H1 C, H1 V, H2 C, H2 V). */
  jours: { nom: string; date: string; cellules: CelluleCapture[] }[]
}

/** Les couleurs du site, sans variables CSS (un canevas ne les lit pas). */
const COULEURS: Record<string, string> = { 'var(--ac)': '#34f5a4', 'var(--am)': '#ffc857' }
const couleur = (c: string) => COULEURS[c] ?? c

/** Ce que montre l'image : la semaine `semaine` (1-4) de la flotte, telle que l'Attribution la lit. */
export function donneesCapture({
  titre,
  sousTitre,
  semaine,
  p,
  classements,
  dateDe,
}: {
  titre: string
  sousTitre: string
  semaine: number
  p: ParametrageTrains
  classements: Classements
  /** La date courte du jour `j` (0 = lundi). */
  dateDe: (j: number) => string
}): DonneesCapture {
  const jours: DonneesCapture['jours'] = []
  JOURS_FLOTTE.forEach((_, j) => {
    const cellules: CelluleCapture[] = []
    let posees = 0
    for (let h = 0; h < HORAIRES_FLOTTE; h++)
      for (const r of ROLES) {
        const c = p.cases[cleCase(semaine, j, h, r.cle)]
        if (!c) {
          cellules.push({ tag: '', nom: '—', couleur: null, muet: true, force: false })
          continue
        }
        posees++
        const a = attribue(c, classements)
        cellules.push({
          tag: `${libType(c.type).toUpperCase()}${c.rang !== null ? ` #${c.rang}` : ''}`,
          // « personne (15 classés) » ne tient pas dans une case d'image : un tiret suffit.
          nom: a.etat === 'hors-classement' ? '—' : dit(a, c),
          couleur: couleur(info(c.type).couleur),
          muet: a.etat !== 'joueur',
          force: a.etat === 'joueur' && a.force === true,
        })
      }
    if (posees > 0) jours.push({ nom: majuscule(nomDuJour(j)), date: dateDe(j), cellules })
  })
  return {
    titre,
    sousTitre,
    horaires: Array.from({ length: HORAIRES_FLOTTE }, (_, h) => horaireLocal(p.horaires[h] ?? '') || t('bureau.horaire', { n: h + 1 })),
    roles: ROLES.map((r) => t(`role.${r.cle}` as Cle)),
    jours,
  }
}

// ──────────────────────────────────────────────────────────────── le dessin

const FOND = '#0b0f16'
const TX = '#eef2f7'
const MU = '#9aa6b8'
const LN = 'rgba(255,255,255,.10)'
const GROTESK = "'LW Grotesk','LW Inter',system-ui,sans-serif"
const INTER = "'LW Inter',Inter,system-ui,sans-serif"
const MONO = "'LW Mono',ui-monospace,monospace"

const MARGE = 28
const COL_JOUR = 132
const COL = 186
const ECART = 8
const ECART_HORAIRE = 22
const LIGNE = 64
const ESPACE_LIGNE = 8

/** Les polices du site, chargées avant de dessiner (sinon le canevas prend celles du système). */
async function polices(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return
  await Promise.all(
    [`700 26px ${GROTESK}`, `600 16px ${GROTESK}`, `600 15px ${INTER}`, `400 13px ${INTER}`, `600 11px ${MONO}`].map((f) =>
      document.fonts.load(f).catch(() => []),
    ),
  )
}

function rect(ctx: CanvasRenderingContext2D, x: number, y: number, l: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + l, y, x + l, y + h, r)
  ctx.arcTo(x + l, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + l, y, r)
  ctx.closePath()
}

/** Coupe un texte trop long d'une ellipse, à la largeur donnée. */
function ajuste(ctx: CanvasRenderingContext2D, texte: string, largeur: number): string {
  if (ctx.measureText(texte).width <= largeur) return texte
  let s = texte
  while (s.length > 1 && ctx.measureText(`${s}…`).width > largeur) s = s.slice(0, -1)
  return `${s}…`
}

/** Mélange une couleur hexadécimale avec le fond, à `p` (0-1). */
function teinte(hex: string, p: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex)
  if (!m) return `rgba(255,255,255,${p})`
  const n = parseInt(m[1], 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${p})`
}

/** Dessine l'image (échelle 2 : nette sur un écran dense et dans le chat). */
export function dessineTrains(d: DonneesCapture, echelle = 2): HTMLCanvasElement {
  const largeurHoraire = 2 * COL + ECART
  const largeur = MARGE * 2 + COL_JOUR + HORAIRES_FLOTTE * largeurHoraire + (HORAIRES_FLOTTE - 1) * ECART_HORAIRE
  const hautTitre = 78
  const hautTete = 46
  const corps = Math.max(1, d.jours.length) * (LIGNE + ESPACE_LIGNE) - ESPACE_LIGNE
  const hauteur = MARGE + hautTitre + hautTete + corps + 40 + MARGE / 2

  const canevas = document.createElement('canvas')
  canevas.width = Math.round(largeur * echelle)
  canevas.height = Math.round(hauteur * echelle)
  const ctx = canevas.getContext('2d')
  if (!ctx) return canevas
  ctx.scale(echelle, echelle)
  ctx.textBaseline = 'alphabetic'

  ctx.fillStyle = FOND
  ctx.fillRect(0, 0, largeur, hauteur)

  // Titre
  let y = MARGE + 26
  ctx.fillStyle = TX
  ctx.font = `700 26px ${GROTESK}`
  ctx.fillText(ajuste(ctx, d.titre, largeur - 2 * MARGE), MARGE, y)
  y += 26
  ctx.fillStyle = MU
  ctx.font = `400 14px ${INTER}`
  ctx.fillText(ajuste(ctx, d.sousTitre, largeur - 2 * MARGE), MARGE, y)

  // En-tête : horaires puis rôles
  y = MARGE + hautTitre
  const xHoraire = (h: number) => MARGE + COL_JOUR + h * (largeurHoraire + ECART_HORAIRE)
  for (let h = 0; h < HORAIRES_FLOTTE; h++) {
    const x = xHoraire(h)
    ctx.fillStyle = TX
    ctx.font = `600 16px ${GROTESK}`
    ctx.fillText(ajuste(ctx, d.horaires[h] ?? '', largeurHoraire), x, y + 14)
    ctx.fillStyle = MU
    ctx.font = `600 11px ${INTER}`
    d.roles.forEach((r, k) => ctx.fillText(ajuste(ctx, r.toUpperCase(), COL - 8), x + k * (COL + ECART) + 4, y + 36))
  }

  // Jours
  y = MARGE + hautTitre + hautTete
  if (d.jours.length === 0) {
    ctx.fillStyle = MU
    ctx.font = `400 15px ${INTER}`
    ctx.fillText(t('capture.vide'), MARGE, y + 24)
  }
  for (const jour of d.jours) {
    ctx.fillStyle = 'rgba(255,255,255,.04)'
    rect(ctx, MARGE - 10, y - 4, largeur - 2 * MARGE + 20, LIGNE + 8, 16)
    ctx.fill()
    ctx.strokeStyle = LN
    ctx.lineWidth = 1
    ctx.stroke()

    ctx.fillStyle = TX
    ctx.font = `600 17px ${GROTESK}`
    ctx.fillText(ajuste(ctx, jour.nom, COL_JOUR - 16), MARGE + 4, y + LIGNE / 2 - 1)
    ctx.fillStyle = MU
    ctx.font = `400 12px ${INTER}`
    ctx.fillText(ajuste(ctx, jour.date, COL_JOUR - 16), MARGE + 4, y + LIGNE / 2 + 16)

    jour.cellules.forEach((c, i) => {
      const h = Math.floor(i / 2)
      const x = xHoraire(h) + (i % 2) * (COL + ECART)
      ctx.fillStyle = c.couleur ? teinte(c.couleur, 0.13) : 'rgba(255,255,255,.04)'
      rect(ctx, x, y + 4, COL, LIGNE - 8, 12)
      ctx.fill()
      ctx.fillStyle = c.couleur ?? MU
      ctx.font = `600 11px ${MONO}`
      // Un joueur forcé s'y lit comme les autres : l'image se partage, le forçage est une affaire de R4.
      ctx.fillText(ajuste(ctx, c.tag, COL - 24), x + 12, y + 24)
      ctx.fillStyle = c.muet ? MU : TX
      ctx.font = `600 15px ${INTER}`
      ctx.fillText(ajuste(ctx, c.nom, COL - 24), x + 12, y + 45)
    })
    y += LIGNE + ESPACE_LIGNE
  }

  // Pied
  ctx.fillStyle = 'rgba(154,166,184,.6)'
  ctx.font = `600 11px ${MONO}`
  ctx.textAlign = 'right'
  ctx.fillText('LWSCOUT', largeur - MARGE, hauteur - MARGE / 2 - 4)
  ctx.textAlign = 'left'
  return canevas
}

/** Le PNG de l'image, polices chargées. */
export async function pngTrains(d: DonneesCapture): Promise<Blob> {
  await polices()
  const c = dessineTrains(d)
  return new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('toBlob'))), 'image/png'))
}

export type IssueCapture = 'copie' | 'partage' | 'telecharge' | 'annule' | 'echec'

/**
 * Copie le PNG ; sinon le partage ; sinon le télécharge. À appeler PENDANT le clic, sans
 * `await` avant : la promesse du PNG part telle quelle dans le presse-papier.
 */
export async function copieImage(png: Promise<Blob>, nomFichier: string): Promise<IssueCapture> {
  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
      return 'copie'
    }
  } catch {
    /* presse-papier refusé : on passe au partage */
  }
  let blob: Blob
  try {
    blob = await png
  } catch {
    return 'echec'
  }
  const fichier = new File([blob], nomFichier, { type: 'image/png' })
  if (navigator.canShare?.({ files: [fichier] })) {
    try {
      await navigator.share({ files: [fichier] })
      return 'partage'
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'annule'
    }
  }
  return telecharge(blob, nomFichier)
}

/**
 * TÉLÉCHARGE LE PNG (demande d'Anthony du 2026-12-22) : le chat du jeu ne sait pas coller une
 * image, il faut l'importer depuis les fichiers du téléphone. Le fichier part donc dans les
 * téléchargements, sous un nom qui dit l'alliance, la ligue et la semaine.
 */
export async function telechargeImage(png: Promise<Blob>, nomFichier: string): Promise<IssueCapture> {
  try {
    return telecharge(await png, nomFichier)
  } catch {
    return 'echec'
  }
}

function telecharge(blob: Blob, nomFichier: string): IssueCapture {
  try {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = nomFichier
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    return 'telecharge'
  } catch {
    return 'echec'
  }
}

/** Un morceau de nom de fichier sûr partout : sans accents, sans espaces ni crochets. */
const propre = (x: string) =>
  x
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/**
 * Le nom du fichier : `Trains_Wrgs-WarRogues_S40_Semaine1.png` (alliance, ligue, semaine de
 * la ligue). Sans ligue connue, la semaine ISO.
 */
export function nomFichierTrains(alliance: string, iso: string): string {
  const l = ligueDe(iso)
  const quand = l ? `S${l.ligue}_Semaine${l.semaine}` : propre(iso)
  return ['Trains', propre(alliance), quand].filter(Boolean).join('_') + '.png'
}
