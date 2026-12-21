/**
 * LA FLOTTE DE TRAINS DE LA LIGUE SUIVANTE — le paramétrage et l'attribution (lot 2 de la
 * page Train, demande d'Anthony du 2026-12-16).
 *
 * ── LE PARAMÉTRAGE ──────────────────────────────────────────────────────────────────
 *
 * Quatre semaines (celles de la ligue SUIVANTE), sept jours chacune, deux horaires par
 * jour, et pour chaque horaire un Conducteur et un VIP. Chaque case reçoit un CLASSEMENT
 * (Vs, Dons, T1, THP ou Jeu) et un RANG : « Vs #1 », « Dons #4 »…
 *
 * ── L'ATTRIBUTION ───────────────────────────────────────────────────────────────────
 *
 * Le rang se lit dans les classements de la ligue AFFICHÉE (celle qu'on vient de jouer) :
 *   • Vs   — le total retenu de la page Train (modes, dérogations, économie), sommé sur
 *            les semaines de la ligue ;
 *   • Dons — le total hebdomadaire (`weekly`), sommé sur les semaines de la ligue ;
 *   • T1   — la valeur importée sur la page Puissance pour la ligue ;
 *   • THP  — la puissance héros du DERNIER relevé de la ligue ;
 *   • Jeu  — désigné dans le jeu : aucun joueur n'est déduit, la case dit « Jeu #N ».
 * Égalité : le nom départage (ordre alphabétique), pour que l'attribution ne bouge pas
 * d'un rechargement à l'autre. Un joueur à 0 reste classé ; un rang au-delà du classement
 * est dit, jamais comblé.
 */

import { CLES_JOURS_DONS } from './membres'
import { lundiDe } from './ligue'
import type { LigneTrainVs } from './train'
import type { PuissanceAlliance, SemaineDons, SemaineVs } from './types'
import { CLES_JOURS, VS_JOURS, releveVide } from './vs'
import { nomDuJour, t } from '../i18n'

export type TypeClassement = 'vs' | 'dons' | 't1' | 'thp' | 'jeu'
export const TYPES_CLASSEMENT: { cle: TypeClassement; libelle: string; couleur: string }[] = [
  { cle: 'vs', libelle: 'Vs', couleur: '#3b82f6' },
  // Les libellés traduisibles sont des accesseurs : ils suivent la langue courante.
  {
    cle: 'dons',
    get libelle() {
      return t('type.dons')
    },
    couleur: '#ef4444',
  },
  { cle: 't1', libelle: 'T1', couleur: '#eab308' },
  { cle: 'thp', libelle: 'THP', couleur: '#22c55e' },
  {
    cle: 'jeu',
    get libelle() {
      return t('type.jeu')
    },
    couleur: '#ec4899',
  },
]
const TYPES = new Set<string>(TYPES_CLASSEMENT.map((t) => t.cle))
export const infoType = (t: TypeClassement) => TYPES_CLASSEMENT.find((x) => x.cle === t)!

export type Role = 'c' | 'v'
export const ROLES: { cle: Role; libelle: string }[] = [
  {
    cle: 'c',
    get libelle() {
      return t('role.c')
    },
  },
  {
    cle: 'v',
    get libelle() {
      return t('role.v')
    },
  },
]

export const SEMAINES_FLOTTE = 4
export const JOURS_FLOTTE = [
  'Lundi',
  'Mardi',
  'Mercredi',
  'Jeudi',
  'Vendredi',
  'Samedi',
  'Dimanche',
]
export const HORAIRES_FLOTTE = 2
/** 4 semaines × 7 jours × 2 horaires × 2 rôles. */
export const CASES_MAX = SEMAINES_FLOTTE * JOURS_FLOTTE.length * HORAIRES_FLOTTE * 2

export interface CaseTrain {
  type: TypeClassement
  /** 1 = le premier du classement ; `null` = pas encore saisi. */
  rang: number | null
  /**
   * Le joueur choisi À LA MAIN pour cette case. Jamais `undefined` écrit : Firestore le
   * refuserait.
   *   • case « Jeu » : le joueur de l'alliance choisi (2026-12-20). Absent = « désigné dans
   *     le jeu » ;
   *   • toute autre case : un FORÇAGE posé par un R4 depuis l'Attribution (demande d'Anthony
   *     du 2026-12-21). Il passe devant le classement, qui reste noté (« Vs #3 ») : retirer le
   *     forçage rend la case à son rang.
   */
  uid?: string
  nom?: string
}

/** Le joueur forcé d'une case (`null` : aucun), sans champ `undefined`. */
export function forceCase(c: CaseTrain, joueur: { uid: string; nom: string } | null): CaseTrain {
  if (c.type === 'jeu') return caseJeu(joueur)
  return joueur
    ? { type: c.type, rang: c.rang, uid: joueur.uid, nom: joueur.nom.slice(0, 40) }
    : { type: c.type, rang: c.rang }
}

/**
 * Change le classement ou le rang d'une case (Personnalisation) en GARDANT son forçage : un
 * R4 qui a forcé un joueur ne le perd pas parce qu'un autre retouche le rang.
 */
export function changeCase(c: CaseTrain | undefined, type: Exclude<TypeClassement, 'jeu'>, rang: number | null): CaseTrain {
  const x: CaseTrain = { type, rang }
  if (c?.uid) {
    x.uid = c.uid
    x.nom = c.nom || c.uid
  }
  return x
}

/** Une case « Jeu » attribuée à un joueur choisi (sans champ `undefined`). */
export const caseJeu = (joueur: { uid: string; nom: string } | null): CaseTrain =>
  joueur ? { type: 'jeu', rang: null, uid: joueur.uid, nom: joueur.nom.slice(0, 40) } : { type: 'jeu', rang: null }

export interface ParametrageTrains {
  /** Le libellé des deux horaires (« 12:00 », « 21:00 »…), communs aux quatre semaines. */
  horaires: string[]
  /** `<semaine 1-4>-<jour 0-6>-<horaire 0-1>-<c|v>` → la case. Une case vide est absente. */
  cases: Record<string, CaseTrain>
}

export const parametrageVide = (): ParametrageTrains => ({ horaires: ['', ''], cases: {} })

export const cleCase = (semaine: number, jour: number, horaire: number, role: Role) =>
  `${semaine}-${jour}-${horaire}-${role}`

const CLE_VALIDE = /^[1-4]-[0-6]-[01]-[cv]$/

/** Lecture défensive (document Firestore ou brouillon). Ce qui est illisible est écarté. */
export function enParametrage(v: unknown): ParametrageTrains {
  const p = parametrageVide()
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return p
  const o = v as Record<string, unknown>
  if (Array.isArray(o.horaires)) {
    const h: unknown[] = o.horaires
    p.horaires = [0, 1].map((i) => (typeof h[i] === 'string' ? (h[i] as string).slice(0, 20) : ''))
  }
  if (typeof o.cases === 'object' && o.cases !== null) {
    for (const [k, c] of Object.entries(o.cases as Record<string, unknown>)) {
      if (!CLE_VALIDE.test(k) || typeof c !== 'object' || c === null) continue
      const { type, rang, uid, nom } = c as { type?: unknown; rang?: unknown; uid?: unknown; nom?: unknown }
      if (typeof type !== 'string' || !TYPES.has(type)) continue
      const lue: CaseTrain = {
        type: type as TypeClassement,
        rang: typeof rang === 'number' && Number.isInteger(rang) && rang > 0 ? rang : null,
      }
      if (typeof uid === 'string' && uid && uid.length <= 32) {
        lue.uid = uid
        lue.nom = typeof nom === 'string' && nom ? nom.slice(0, 40) : uid
      }
      p.cases[k] = lue
    }
  }
  return p
}

/**
 * LE MODÈLE D'ANTHONY (plan du 2026-12-16) : tout se lit dans le classement Vs. Pour la
 * semaine `s` (1-4) et le jour `j` (lundi = 0 … samedi = 5), soit `n = 6 × (s − 1) + j + 1` :
 *   • Horaire 1 — Conducteur #n,      VIP #(48 + n) ;
 *   • Horaire 2 — Conducteur #(24 + n), VIP #n ;
 *   • le dimanche, les quatre cases sont « Jeu ».
 */
export function modeleVs(): Record<string, CaseTrain> {
  const cases: Record<string, CaseTrain> = {}
  for (let s = 1; s <= SEMAINES_FLOTTE; s++) {
    for (let j = 0; j < 6; j++) {
      const n = 6 * (s - 1) + j + 1
      cases[cleCase(s, j, 0, 'c')] = { type: 'vs', rang: n }
      cases[cleCase(s, j, 0, 'v')] = { type: 'vs', rang: 48 + n }
      cases[cleCase(s, j, 1, 'c')] = { type: 'vs', rang: 24 + n }
      cases[cleCase(s, j, 1, 'v')] = { type: 'vs', rang: n }
    }
    for (let h = 0; h < HORAIRES_FLOTTE; h++)
      for (const r of ['c', 'v'] as const) cases[cleCase(s, 6, h, r)] = { type: 'jeu', rang: null }
  }
  return cases
}

/**
 * « DÉFAUT WRGS » : le paramétrage que WarRogues a enregistré pour la ligue S40 (lu dans
 * `train/016c…_S40` le 2026-12-17). C'est « Défaut TsWs » du lundi au samedi ; le dimanche,
 * les quatre cases vont aux Dons de la semaine `s` :
 *   • Horaire 1 — Conducteur Dons #(2s − 1), VIP Dons #(2s + 7) ;
 *   • Horaire 2 — Conducteur Dons #2s,       VIP Dons #(2s + 8).
 */
export function modeleWrgs(): Record<string, CaseTrain> {
  const cases = modeleVs()
  for (let s = 1; s <= SEMAINES_FLOTTE; s++) {
    cases[cleCase(s, 6, 0, 'c')] = { type: 'dons', rang: 2 * s - 1 }
    cases[cleCase(s, 6, 0, 'v')] = { type: 'dons', rang: 2 * s + 7 }
    cases[cleCase(s, 6, 1, 'c')] = { type: 'dons', rang: 2 * s }
    cases[cleCase(s, 6, 1, 'v')] = { type: 'dons', rang: 2 * s + 8 }
  }
  return cases
}

/** Les modèles proposés par « Appliquer un modèle ». */
export const MODELES_FLOTTE: {
  cle: string
  libelle: string
  cases: () => Record<string, CaseTrain>
}[] = [
  {
    cle: 'tsws',
    get libelle() {
      return t('flotte.modele-defaut', { nom: 'TsWs' })
    },
    cases: modeleVs,
  },
  {
    cle: 'wrgs',
    get libelle() {
      return t('flotte.modele-defaut', { nom: 'Wrgs' })
    },
    cases: modeleWrgs,
  },
]

// ──────────────────────────────────────────────────────────────── les classements

export interface Classe {
  uid: string
  nom: string
  valeur: number
}
export type Classements = Record<Exclude<TypeClassement, 'jeu'>, Classe[]>

/** Un joueur sorti des trains, et les jours qui l'en ont sorti (« S40-1 mardi »). */
export interface HorsTrains {
  uid: string
  nom: string
  jours: string[]
}


/**
 * HORS DES TRAINS (demande d'Anthony du 2026-12-17) : un joueur qui a fini UN jour de la
 * ligue sous l'objectif minimal sort du classement VS de la flotte, tant que ce jour n'est
 * pas rempli. Les classements Dons, T1 et THP le gardent, comme la feuille « Train -
 * Organisation » d'Anthony (seuls les anciens membres, `sansIneligibles`, en sortent). Une dérogation remplit le jour ; un jour non relevé ou sans
 * objectif ne juge personne. `semaines` : les lignes Train de chaque semaine, avec son
 * numéro dans la ligue.
 */
export function horsTrains(
  semaines: { semaine: number; clos?: boolean[]; lignes: LigneTrainVs[] }[],
): HorsTrains[] {
  const m = new Map<string, HorsTrains>()
  for (const { semaine, clos, lignes } of [...semaines].sort((x, y) => x.semaine - y.semaine)) {
    for (const l of lignes) {
      l.jours.forEach((c, i) => {
        if (c.atteint !== false) return
        if (clos && !clos[i]) return
        const x = m.get(l.uid) ?? { uid: l.uid, nom: l.nom, jours: [] }
        x.jours.push(`S${semaine} ${i < 6 ? nomDuJour(i) : i + 1}`)
        m.set(l.uid, x)
      })
    }
  }
  return [...m.values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }))
}

/**
 * UN JOUR NE JUGE PERSONNE TANT QU'IL N'EST PAS CLOS (règle d'Anthony, 2026-12-17).
 *
 * Lu dans les DONNÉES, pas dans l'horloge : un jour est clos quand un jour suivant a déjà
 * des points (pas de points vendredi = jeudi pas encore clôturé). Le samedi, sans jour
 * suivant dans le duel, n'est clos qu'à partir d'un relevé pris le dimanche à 2 h 58 ou
 * plus tard (heure locale). Rend un booléen par jour, lundi → samedi.
 */
export function joursClos(semaine: SemaineVs): boolean[] {
  const ont = CLES_JOURS.slice(0, VS_JOURS).map((c) => !releveVide(semaine.jours[c]))
  const lundi = lundiDe(semaine.semaineIso)
  let samediClos = false
  if (lundi !== null) {
    const l = new Date(lundi)
    // Dimanche 2 h 58, heure LOCALE du navigateur (celle du jeu pour l'alliance).
    const seuil = new Date(l.getUTCFullYear(), l.getUTCMonth(), l.getUTCDate() + 6, 2, 58).getTime()
    samediClos = Object.values(semaine.jours).some(
      (r) => r?.quand != null && r.quand * 1000 >= seuil,
    )
  }
  return ont.map((_, i) => (i + 1 < ont.length ? ont.slice(i + 1).some(Boolean) : samediClos))
}

/** Retire les joueurs hors des trains du classement VS, et de lui seul : ses rangs se resserrent. */
export function sansExclus(c: Classements, exclus: HorsTrains[]): Classements {
  const out = new Set(exclus.map((x) => x.uid))
  return { ...c, vs: c.vs.filter((x) => !out.has(x.uid)) }
}

/**
 * LES MEMBRES DE LA LIGUE — tous ceux qu'au moins un classement connaît (Vs, Dons, T1,
 * THP), triés par nom. C'est la liste de l'onglet « Membres ».
 */
export function membresDe(c: Classements): { uid: string; nom: string }[] {
  const m = new Map<string, string>()
  for (const l of [c.vs, c.dons, c.t1, c.thp])
    for (const x of l) if (!m.has(x.uid) || m.get(x.uid) === x.uid) m.set(x.uid, x.nom || x.uid)
  return [...m.entries()]
    .map(([uid, nom]) => ({ uid, nom }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }))
}

/**
 * INÉLIGIBLES (demande d'Anthony du 2026-12-17) : un membre décoché dans l'onglet
 * « Membres » (un ancien membre, par exemple) sort de tous les classements de la flotte.
 */
export function sansIneligibles(c: Classements, uids: readonly string[]): Classements {
  if (uids.length === 0) return c
  const out = new Set(uids)
  const garde = (l: Classe[]) => l.filter((x) => !out.has(x.uid))
  return { vs: garde(c.vs), dons: garde(c.dons), t1: garde(c.t1), thp: garde(c.thp) }
}

/** Valeur décroissante, puis nom : un ordre stable. */
function classe(m: Map<string, { nom: string; valeur: number }>): Classe[] {
  return [...m.entries()]
    .map(([uid, x]) => ({ uid, ...x }))
    .sort(
      (a, b) => b.valeur - a.valeur || a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }),
    )
}

function ajoute(
  m: Map<string, { nom: string; valeur: number }>,
  uid: string,
  nom: string,
  v: number,
) {
  const x = m.get(uid)
  m.set(uid, { nom: nom || x?.nom || uid, valeur: (x?.valeur ?? 0) + v })
}

/** Vs : le total retenu (page Train), sommé sur les semaines de la ligue. */
export function classementVs(semaines: LigneTrainVs[][]): Classe[] {
  const m = new Map<string, { nom: string; valeur: number }>()
  for (const lignes of semaines) for (const l of lignes) ajoute(m, l.uid, l.nom, l.total)
  return classe(m)
}

/** Dons : le total hebdomadaire, sommé sur les semaines de la ligue. */
export function classementDons(semaines: SemaineDons[]): Classe[] {
  const m = new Map<string, { nom: string; valeur: number }>()
  for (const s of semaines) {
    for (const [uid, mb] of Object.entries(s.membres)) ajoute(m, uid, mb.nom, mb.weekly ?? 0)
    // Un donateur absent de `membres` compte quand même (même règle que la page Dons).
    for (const c of CLES_JOURS_DONS)
      for (const uid of Object.keys(s.jours[c] ?? {})) if (!m.has(uid)) ajoute(m, uid, uid, 0)
  }
  return classe(m)
}

/** T1 : la valeur importée pour la ligue. */
export function classementT1(
  valeurs: Record<string, number>,
  noms: Record<string, string>,
): Classe[] {
  const m = new Map<string, { nom: string; valeur: number }>()
  for (const [uid, v] of Object.entries(valeurs)) m.set(uid, { nom: noms[uid] || uid, valeur: v })
  return classe(m)
}

/** THP : la puissance héros du dernier relevé de la ligue. */
export function classementThp(releves: PuissanceAlliance[]): Classe[] {
  const dernier = [...releves].sort((a, b) => a.semaineIso.localeCompare(b.semaineIso)).pop()
  const m = new Map<string, { nom: string; valeur: number }>()
  for (const [uid, mb] of Object.entries(dernier?.membres ?? {}))
    if (mb.heroPower !== null) m.set(uid, { nom: mb.nom || uid, valeur: mb.heroPower })
  return classe(m)
}

// ──────────────────────────────────────────────────────────────── l'attribution

export type Attribution =
  /** `force` : joueur choisi à la main par un R4 à la place du rang (jamais sur « Jeu »). */
  | { etat: 'joueur'; uid: string; nom: string; valeur: number; force?: true }
  | { etat: 'jeu' }
  | { etat: 'sans-rang' }
  | { etat: 'hors-classement'; taille: number }

export function attribue(c: CaseTrain, classements: Classements): Attribution {
  if (c.type === 'jeu')
    return c.uid ? { etat: 'joueur', uid: c.uid, nom: c.nom || c.uid, valeur: 0 } : { etat: 'jeu' }
  if (c.uid) {
    // Le forçage d'un R4 passe devant le rang ; la valeur reste celle du classement, s'il y est.
    const x = classements[c.type].find((y) => y.uid === c.uid)
    return { etat: 'joueur', uid: c.uid, nom: x?.nom || c.nom || c.uid, valeur: x?.valeur ?? 0, force: true }
  }
  if (c.rang === null) return { etat: 'sans-rang' }
  const liste = classements[c.type]
  const x = liste[c.rang - 1]
  return x ? { etat: 'joueur', ...x } : { etat: 'hors-classement', taille: liste.length }
}

/**
 * LES CASES VS QUI NE TROUVERONT PERSONNE (demande d'Anthony du 2026-12-20 : la pastille
 * jaune de la Personnalisation). Une case Vs dont le rang dépasse le classement Vs de la
 * ligue (joueurs exclus et inéligibles déjà retirés) n'attribue personne. Rend les clés de
 * ces cases, sur les quatre semaines, triées.
 */
export function casesVsSansPersonne(p: ParametrageTrains, classements: Classements): string[] {
  return Object.entries(p.cases)
    .filter(([, c]) => c.type === 'vs' && attribue(c, classements).etat === 'hors-classement')
    .map(([k]) => k)
    .sort()
}

/** Par joueur : combien de fois Conducteur, combien de fois VIP. Le plus servi d'abord. */
export function recapitulatif(
  p: ParametrageTrains,
  classements: Classements,
): { uid: string; nom: string; conducteur: number; vip: number }[] {
  const m = new Map<string, { uid: string; nom: string; conducteur: number; vip: number }>()
  for (const [k, c] of Object.entries(p.cases)) {
    const a = attribue(c, classements)
    if (a.etat !== 'joueur') continue
    const x = m.get(a.uid) ?? { uid: a.uid, nom: a.nom, conducteur: 0, vip: 0 }
    if (k.endsWith('-c')) x.conducteur++
    else x.vip++
    m.set(a.uid, x)
  }
  return [...m.values()].sort(
    (a, b) =>
      b.conducteur + b.vip - (a.conducteur + a.vip) ||
      a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }),
  )
}

// ──────────────────────────────────────────────────────────────── le texte à copier

/** La limite du texte copié (le chat du jeu) : espaces et sauts de ligne compris. */
export const TEXTE_MAX = 500
const JOURS_TEXTE = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']

/**
 * LE PLANNING D'UNE SEMAINE, EN TEXTE, ≤ 500 caractères. Une ligne par jour :
 * « Lun 12:00 C Razor V Fenrir | 21:00 C Bob V Zoé ». Un jour entièrement « Jeu » s'écrit
 * « Dim jeu ». Si le texte dépasse, les noms sont raccourcis (jamais retirés), du plus long
 * au plus court autorisé, puis le texte est coupé en dernier recours.
 */
export function planningTexte(
  titre: string,
  semaine: number,
  p: ParametrageTrains,
  classements: Classements,
): string {
  const nomDe = (cle: string): string | null => {
    const c = p.cases[cle]
    if (!c) return null
    const a = attribue(c, classements)
    return a.etat === 'joueur'
      ? a.nom
      : a.etat === 'jeu'
        ? 'jeu'
        : a.etat === 'sans-rang'
          ? '?'
          : '-'
  }
  const ecrit = (max: number) => {
    const court = (n: string | null) =>
      n === null ? '-' : n.length > max ? n.slice(0, Math.max(1, max - 1)) + '.' : n
    const lignes = JOURS_TEXTE.map((jour, j) => {
      const noms = [0, 1].flatMap((h) =>
        (['c', 'v'] as const).map((r) => nomDe(cleCase(semaine, j, h, r))),
      )
      if (noms.every((n) => n === null)) return null
      if (noms.every((n) => n === 'jeu')) return `${jour} jeu`
      const partie = (h: number) =>
        `${p.horaires[h] || `H${h + 1}`} C ${court(noms[h * 2])} V ${court(noms[h * 2 + 1])}`
      return `${jour} ${partie(0)} | ${partie(1)}`
    }).filter((l): l is string => l !== null)
    return [titre, ...lignes].join('\n')
  }
  for (let max = 40; max >= 3; max--) {
    const t = ecrit(max)
    if (t.length <= TEXTE_MAX) return t
  }
  return ecrit(3).slice(0, TEXTE_MAX)
}
