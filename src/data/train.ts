/**
 * LA PAGE TRAIN — les calculs, ici et nulle part ailleurs (même séparation que `vs.ts`).
 *
 * Référence : le classeur Google « Vs - Suivi semaine » / « Vs - Objectifs » d'Anthony.
 * Les règles ci-dessous recopient ses formules, cellule par cellule :
 *
 * 1. **Le mode du jour** s'applique au score BRUT du joueur :
 *      • Normal : le score tel quel ;
 *      • Éco    : le score du jour est BLOQUÉ à 7,2 M — `MIN(brut ; 7 200 000)` ;
 *      • Push   : +10 % — `brut × 1,1`.
 * 2. **La dérogation valide l'objectif du jour SANS toucher au score** (demande d'Anthony du
 *    2026-12-20 : « ne porte plus le score à la valeur de l'objectif, laisse-le tel qu'il
 *    est, mais compte le jour en éligible »). Elle se pose d'un clic sur le score. Sans
 *    objectif ce jour-là, elle ne s'applique pas.
 * 3. **L'objectif est atteint** quand le score retenu vaut au moins l'objectif. En Push,
 *    c'est le BRUT qui doit l'atteindre (le +10 % ne compte pas). Une dérogation l'atteint
 *    toujours.
 * 4. **L'économie de la semaine plafonne le TOTAL** de chaque joueur. Champ vide : pas de
 *    plafond (demande d'Anthony du 2026-12-16, qui remplace la lecture « plafond Éco »).
 * 5. **Un jour sans relevé n'est pas un zéro** : il vaut « — » et n'est pas jugé. Un joueur
 *    absent d'un jour relevé, lui, a marqué 0.
 */

import { CLES_JOURS, VS_JOURS, releveVide } from './vs'
import type { SemaineVs } from './types'

export type ModeJour = 'normal' | 'eco' | 'push'
export const MODES_JOUR: { cle: ModeJour; libelle: string }[] = [
  { cle: 'normal', libelle: 'Normal' },
  { cle: 'eco', libelle: 'Éco' },
  { cle: 'push', libelle: 'Push (+10 %)' },
]

/** Le blocage d'un jour en mode Éco. */
export const PLAFOND_ECO_JOUR = 7_200_000
export const BONUS_PUSH = 1.1

/** Les objectifs se fixent du lundi au samedi (le samedi depuis le 2026-12-17). */
export const JOURS_OBJECTIF = 6
export const OBJECTIFS_DEFAUT: (number | null)[] = Array(JOURS_OBJECTIF).fill(7_200_000)

/** Ce qu'on personnalise sur UNE semaine d'une alliance. */
export interface ReglageSemaine {
  /** Le plafond du TOTAL de la semaine, par joueur ; `null` = pas de plafond (règle 4). */
  eco: number | null
  /** Six modes, lundi d'abord. */
  modes: ModeJour[]
  /** Par uid, six cases cochées ou non. */
  derogations: Record<string, boolean[]>
}

export const reglageVide = (): ReglageSemaine => ({
  eco: null,
  modes: Array(VS_JOURS).fill('normal'),
  derogations: {},
})

/**
 * LE TYPE DE LA SEMAINE, lu dans son réglage (demande d'Anthony du 2026-12-20) :
 *   • **Économique** dès qu'un plafond de semaine est posé (`eco` non nul) — il prime,
 *     parce que c'est lui qui borne ce que chaque joueur peut encore marquer ;
 *   • sinon **Push** dès qu'au moins un jour est en mode Push ;
 *   • sinon **Normale**.
 * Partagé par la page VS (la carte jaune), l'accueil et le sélecteur de semaine.
 */
export type TypeSemaine = 'normale' | 'eco' | 'push'

export function typeSemaine(reglage: ReglageSemaine | null | undefined): TypeSemaine {
  if (!reglage) return 'normale'
  if (reglage.eco !== null) return 'eco'
  if (reglage.modes.some((m) => m === 'push')) return 'push'
  return 'normale'
}

/** Un score de semaine passé au plafond : `affiche` ≤ plafond, `exact` toujours le brut. */
export function plafonne(exact: number, plafond: number | null): { affiche: number; exact: number; plafonne: boolean } {
  const affiche = plafond === null ? exact : Math.min(exact, plafond)
  return { affiche, exact, plafonne: affiche < exact }
}

/** L'objectif d'un jour (index 0 = lundi). Case vide : `null`. */
export const objectifDuJour = (objectifs: (number | null)[], i: number): number | null =>
  i < JOURS_OBJECTIF ? (objectifs[i] ?? null) : null

/**
 * Règle 1 : le score retenu. `null` = jour non relevé (règle 5). La dérogation (règle 2) ne
 * change plus le score : les deux derniers paramètres restent pour les appelants existants.
 */
export function scoreRetenu(
  brut: number | null,
  mode: ModeJour,
  _objectif: number | null,
  _derogation: boolean,
): number | null {
  if (brut === null) return null
  const compte =
    mode === 'push'
      ? Math.round(brut * BONUS_PUSH)
      : mode === 'eco'
        ? Math.min(brut, PLAFOND_ECO_JOUR)
        : brut
  return compte
}

/** Règle 3. `null` = rien à juger (pas d'objectif, ou jour non relevé). */
export function objectifAtteint(
  brut: number | null,
  retenu: number | null,
  mode: ModeJour,
  objectif: number | null,
  derogation: boolean,
): boolean | null {
  if (objectif === null || brut === null || retenu === null) return null
  if (derogation) return true
  if (mode === 'push') return brut >= objectif
  return retenu >= objectif
}

export interface CaseJour {
  brut: number | null
  retenu: number | null
  atteint: boolean | null
  derogation: boolean
}

export interface LigneTrainVs {
  uid: string
  nom: string
  jours: CaseJour[]
  /** La somme des jours retenus, AVANT le plafond de la semaine. */
  somme: number
  /** Le total compté : la somme, plafonnée à l'économie de la semaine s'il y en a une. */
  total: number
}

/**
 * Les membres de NOTRE alliance présents dans la semaine (n'importe quel jour, cumul
 * compris), par `alliance_id` — jamais par tag. Sans `allianceId` dans le document : vide,
 * l'écran le dit.
 */
export function membresVs(semaine: SemaineVs): { uid: string; nom: string }[] {
  const aid = semaine.allianceId
  if (!aid) return []
  const out = new Map<string, string>()
  for (const cle of CLES_JOURS) {
    for (const j of semaine.jours[cle]?.joueurs ?? []) {
      if (j.alliance_id === aid && !out.has(j.uid)) out.set(j.uid, j.nom || j.uid)
    }
  }
  return [...out.entries()]
    .map(([uid, nom]) => ({ uid, nom }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }))
}

/** Le tableau de la semaine, un membre par ligne, trié par nom. */
export function lignesTrainVs(
  semaine: SemaineVs,
  reglage: ReglageSemaine,
  objectifs: (number | null)[],
): LigneTrainVs[] {
  const scores = CLES_JOURS.slice(0, VS_JOURS).map((cle) => {
    const r = semaine.jours[cle]
    if (releveVide(r)) return null
    return new Map(r.joueurs.map((j) => [j.uid, j.score || 0]))
  })
  return membresVs(semaine).map(({ uid, nom }) => {
    const jours = scores.map((m, i): CaseJour => {
      const brut = m ? (m.get(uid) ?? 0) : null
      const derogation = Boolean(reglage.derogations[uid]?.[i])
      const mode = reglage.modes[i] ?? 'normal'
      const objectif = objectifDuJour(objectifs, i)
      const retenu = scoreRetenu(brut, mode, objectif, derogation)
      return {
        brut,
        retenu,
        derogation,
        atteint: objectifAtteint(brut, retenu, mode, objectif, derogation),
      }
    })
    const somme = jours.reduce((t, c) => t + (c.retenu ?? 0), 0)
    return {
      uid,
      nom,
      jours,
      somme,
      total: reglage.eco === null ? somme : Math.min(somme, reglage.eco),
    }
  })
}

// ──────────────────────────────────────────────────────────────── les saisies

/**
 * Un nombre tapé par un humain : « 7 200 000 », « 7200000 », « 7,2M », « 850k », « 1.5 Md ».
 * `null` pour un champ vide ou illisible — jamais un 0 inventé.
 */
export function nombreSaisi(texte: string): number | null {
  const t = texte.replace(/[\s  ]/g, '').toLowerCase()
  if (!t) return null
  const m = /^(-?[\d.,]+)(k|m|md|g|b)?$/.exec(t)
  if (!m) return null
  const mult = m[2] === 'k' ? 1e3 : m[2] === 'm' ? 1e6 : m[2] ? 1e9 : 1
  let n = m[1]
  if (mult === 1) {
    // Sans suffixe, points et virgules sont des séparateurs de milliers (« 7.200.000 »),
    // sauf une virgule suivie d'un ou deux chiffres en fin (« 1234,5 »).
    n = /,\d{1,2}$/.test(n) ? n.replace(/\./g, '').replace(',', '.') : n.replace(/[.,]/g, '')
  } else {
    n = n.replace(',', '.')
  }
  const v = Number(n)
  return Number.isFinite(v) ? Math.round(v * mult) : null
}

// ──────────────────────────────────────────────────────────────── le gabarit T1

const SEP = ';'

const champCsv = (v: string): string => (/[";\n\r,]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)

/**
 * LE GABARIT À REMPLIR : deux colonnes, `Pseudo` (prérempli) et `Puissance T1` (la valeur connue,
 * sinon vide). Séparateur `;` et BOM UTF-8 : Excel en français l'ouvre en colonnes, avec
 * les accents.
 */
export function gabaritT1(
  membres: { uid: string; nom: string }[],
  valeurs: Record<string, number>,
): string {
  const lignes = [
    ['Pseudo', 'Puissance T1'],
    ...membres.map((m) => [m.nom, valeurs[m.uid] !== undefined ? String(valeurs[m.uid]) : '']),
  ]
  return '﻿' + lignes.map((l) => l.map(champCsv).join(SEP)).join('\r\n') + '\r\n'
}

/** Découpe un CSV (`;`, `,` ou tabulation, guillemets compris). */
export function lisCsv(texte: string): string[][] {
  const t = texte.replace(/^﻿/, '')
  const premiere = t.split(/\r?\n/, 1)[0] ?? ''
  const sep = premiere.includes('\t') ? '\t' : premiere.includes(';') ? ';' : ','
  const lignes: string[][] = []
  let ligne: string[] = []
  let champ = ''
  let guillemets = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (guillemets) {
      if (c === '"' && t[i + 1] === '"') {
        champ += '"'
        i++
      } else if (c === '"') guillemets = false
      else champ += c
    } else if (c === '"') guillemets = true
    else if (c === sep) {
      ligne.push(champ)
      champ = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++
      ligne.push(champ)
      lignes.push(ligne)
      ligne = []
      champ = ''
    } else champ += c
  }
  if (champ || ligne.length) {
    ligne.push(champ)
    lignes.push(ligne)
  }
  return lignes.filter((l) => l.some((c) => c.trim()))
}

const normeNom = (s: string) => s.normalize('NFC').trim().toLocaleLowerCase('fr')

export interface ImportT1 {
  /** Les valeurs reconnues, par uid. */
  valeurs: Record<string, number>
  /** Les noms du fichier qui ne correspondent à aucun membre. */
  inconnus: string[]
  /** Les noms dont la valeur T1 est illisible. */
  illisibles: string[]
  /** Les lignes T1 laissées vides (ignorées, la valeur précédente est gardée). */
  vides: number
}

/**
 * LIT UN GABARIT REMPLI. Les joueurs sont reconnus par leur NOM (celui du gabarit), sans
 * tenir compte de la casse ni des espaces autour. Une ligne inconnue ou illisible n'est pas
 * jetée en silence : elle est rendue pour que l'écran la nomme.
 */
export function lisImportT1(texte: string, membres: { uid: string; nom: string }[]): ImportT1 {
  const parNom = new Map(membres.map((m) => [normeNom(m.nom), m.uid]))
  const lignes = lisCsv(texte)
  const entete = lignes[0]?.map(normeNom) ?? []
  // En-têtes reconnus : « Pseudo / Puissance T1 » (le gabarit actuel) et « Joueur / T1 »
  // (les gabarits exportés avant, qui circulent encore).
  const colonne = (noms: string[]) => entete.findIndex((e) => noms.includes(e))
  const cNom = colonne(['pseudo', 'joueur'])
  const cT1 = colonne(['puissance t1', 't1'])
  const aEntete = cNom >= 0 || cT1 >= 0
  const iNom = cNom >= 0 ? cNom : 0
  const iT1 = cT1 >= 0 ? cT1 : 1
  const out: ImportT1 = { valeurs: {}, inconnus: [], illisibles: [], vides: 0 }
  for (const l of aEntete ? lignes.slice(1) : lignes) {
    const nom = (l[iNom] ?? '').trim()
    const brut = (l[iT1] ?? '').trim()
    if (!nom) continue
    if (!brut) {
      out.vides += 1
      continue
    }
    const uid = parNom.get(normeNom(nom))
    const v = nombreSaisi(brut)
    if (!uid) out.inconnus.push(nom)
    else if (v === null) out.illisibles.push(nom)
    else out.valeurs[uid] = v
  }
  return out
}
