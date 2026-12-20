/**
 * LE SUIVI DE L'ALLIANCE — les calculs des pages Dons et Puissance, ici et nulle part ailleurs.
 *
 * Même séparation que `vs.ts` : l'écran peint, ce fichier compte. Chaque règle ci-dessous
 * est testée dans `membres.test.ts`, et c'est ici qu'on compare le jour où le site et l'APK
 * ne disent plus la même chose.
 *
 * ── LES RÈGLES ──────────────────────────────────────────────────────────────────────
 *
 * 1. **Un jour de dons est un JOUR DE JEU**, pas de la date civile. La bascule est SUPPOSÉE
 *    vers 03:00 heure de Paris (SCHEMA.md §4 quinquies) : à 01:30 un mardi, le jeu compte
 *    encore lundi. On retranche donc `BASCULE_JEU_H` à l'horloge avant de lire le jour.
 * 2. **Un membre absent d'un jour relevé vaut 0** (il n'a pas donné) ; un jour absent du
 *    document vaut « — » : on ne sait pas.
 * 3. **`weeklyDonateTime` à 0 n'est pas une date.** C'est « aucun don constaté ».
 * 4. **L'évolution compare deux SEMAINES** : celle affichée, et la dernière semaine de la
 *    ligue précédente (`ligue.ts::referenceDe`). Pas de relevé cette semaine-là : « — »,
 *    jamais un 0 qui se lirait « n'a pas progressé ».
 */

import type { MembreDons, PuissanceAlliance, SemaineDons } from './types'
import { nomDuJour, t } from '../i18n'

/** Heure (locale) à laquelle le jeu change de jour. SUPPOSÉ, cf. règle 1. */
export const BASCULE_JEU_H = 3

const JOUR_MS = 86_400_000

/** Les sept jours de la semaine de dons, lundi = `'1'`. */
export const CLES_JOURS_DONS = ['1', '2', '3', '4', '5', '6', '7'] as const
const NOMS_JOURS_DONS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']

export const nomJourDons = (cle: string): string =>
  NOMS_JOURS_DONS[Number(cle) - 1] ? nomDuJour(Number(cle) - 1) : t('commun.jour-n', { n: cle })

// ──────────────────────────────────────────────────────────────── le jour de jeu

/** La date LOCALE du jour de jeu à l'instant `ms` (règle 1). */
function dateDeJeu(ms: number): Date {
  return new Date(ms - BASCULE_JEU_H * 3_600_000)
}

/** `{ semaineIso: '2026-W51', jour: '2' }` du jour de jeu à l'instant `ms`. */
export function jourDeJeu(ms: number): { semaineIso: string; jour: string } {
  const d = dateDeJeu(ms)
  // ISO 8601 : la semaine est celle qui porte le jeudi. Calcul sur les champs LOCAUX, mis
  // en UTC pour que l'arithmétique des jours ne trébuche pas sur un changement d'heure.
  const jourSemaine = d.getDay() === 0 ? 7 : d.getDay()
  const jeudi = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate() + 4 - jourSemaine)
  const anneeIso = new Date(jeudi).getUTCFullYear()
  const semaine = Math.floor((jeudi - Date.UTC(anneeIso, 0, 1)) / JOUR_MS / 7) + 1
  return { semaineIso: `${anneeIso}-W${String(semaine).padStart(2, '0')}`, jour: String(jourSemaine) }
}

/** Les clés `'1'`…`'7'` que le document porte, dans l'ordre. */
export const joursPresents = (s: SemaineDons): string[] =>
  CLES_JOURS_DONS.filter((c) => Boolean(s.jours[c]))

/** Les jours déjà passés que le document ne porte pas : ceux qu'il faut nommer à l'écran. */
export function joursDonsManquants(s: SemaineDons, maintenant: number): string[] {
  const courant = jourDeJeu(maintenant)
  const presents = joursPresents(s)
  return CLES_JOURS_DONS.filter(
    (c) =>
      !presents.includes(c) &&
      (s.semaineIso < courant.semaineIso || (s.semaineIso === courant.semaineIso && c < courant.jour)),
  )
}

// ──────────────────────────────────────────────────────────────── les lignes de dons

export interface LigneDons {
  uid: string
  nom: string
  /** Le total de la semaine compté par le JEU : il inclut les jours non relevés. */
  weekly: number
  /** Dernier don en ms ; `null` = aucun (règle 3). */
  dernierDon: number | null
  /** Les sept jours, lundi d'abord. `null` = jour absent du document (règle 2). */
  jours: (number | null)[]
}

/**
 * LES LIGNES DU TABLEAU DE DONS — un membre par ligne.
 *
 * Les membres viennent de `membres` (un membre parti garde sa ligne, SCHEMA.md). Un uid
 * présent dans un jour mais absent de `membres` n'est pas écarté : il reçoit une ligne
 * nommée par son uid — une ligne qui disparaît sans rien dire fausse le total.
 */
export function lignesDons(s: SemaineDons): LigneDons[] {
  const uids = new Set(Object.keys(s.membres))
  for (const c of CLES_JOURS_DONS) for (const uid of Object.keys(s.jours[c] ?? {})) uids.add(uid)

  return [...uids].map((uid) => {
    const m: MembreDons | undefined = s.membres[uid]
    const jours = CLES_JOURS_DONS.map((c) => (s.jours[c] ? (s.jours[c][uid] ?? 0) : null))
    return {
      uid,
      nom: m?.nom || uid,
      weekly: m?.weekly ?? 0,
      dernierDon: m && m.weeklyDonateTime > 0 ? m.weeklyDonateTime : null,
      jours,
    }
  })
}

/** Une colonne triable : le nom, un jour (`'1'` = lundi), ou le total. */
export type ColDons = 'nom' | 'weekly' | (typeof CLES_JOURS_DONS)[number]
export const DONS_DESC: readonly ColDons[] = ['weekly', ...CLES_JOURS_DONS]

/** La valeur de tri d'une ligne pour une colonne. `null` va en bas (cf. `ui/tableau.trie`). */
export function cleTriDons(l: LigneDons, c: ColDons): string | number | null {
  if (c === 'nom') return l.nom
  if (c === 'weekly') return l.weekly
  return l.jours[Number(c) - 1]
}

/** Une case de la ligne de total : `null` (« — ») si personne n'y a de valeur. */
export const totalDe = (valeurs: (number | null)[]): number | null =>
  valeurs.some((v) => v !== null) ? sommeDe(valeurs) : null

/** Le total d'une colonne de points, sur les lignes affichées. */
export const sommeDe = (valeurs: (number | null)[]): number =>
  valeurs.reduce<number>((t, v) => t + (v ?? 0), 0)

// ──────────────────────────────────────────────────────────── la puissance

/**
 * La semaine d'un relevé. L'ancien format (un document unique par alliance, APK ≤ 0.6.56)
 * n'en porte pas : on lit celle de son `releveAt`, en jour de jeu.
 */
export const semainePuissance = (p: PuissanceAlliance): string =>
  p.semaineIso || (p.releveAt ? jourDeJeu(p.releveAt * 1000).semaineIso : '')

/** Les relevés d'une alliance, UN par semaine. Le document par semaine l'emporte sur
 *  l'ancien document unique. */
export function puissancesDe(docs: PuissanceAlliance[], cle: string): Map<string, PuissanceAlliance> {
  const out = new Map<string, PuissanceAlliance>()
  const tries = docs
    .filter((d) => cleAllianceDoc(d) === cle && semainePuissance(d))
    .sort(
      (a, b) =>
        Number(Boolean(b.semaineIso)) - Number(Boolean(a.semaineIso)) ||
        (b.publieAt ?? 0) - (a.publieAt ?? 0),
    )
  for (const d of tries) if (!out.has(semainePuissance(d))) out.set(semainePuissance(d), d)
  return out
}

export interface LignePuissance {
  uid: string
  nom: string
  heroPower: number | null
  armyPower: number | null
  power: number | null
  lv: number | null
  /** heroPower de la semaine − heroPower de la semaine de référence. `null` = inconnu. */
  evolution: number | null
}

/** `reference` : le relevé de la dernière semaine de la ligue précédente, s'il existe. */
export function lignesPuissance(
  p: PuissanceAlliance,
  reference: PuissanceAlliance | undefined,
): LignePuissance[] {
  return Object.entries(p.membres).map(([uid, m]) => {
    const ancien = reference?.membres[uid]?.heroPower
    return {
      uid,
      nom: m.nom || uid,
      heroPower: m.heroPower,
      armyPower: m.armyPower,
      power: m.power,
      lv: m.lv,
      evolution:
        m.heroPower !== null && typeof ancien === 'number' ? m.heroPower - ancien : null,
    }
  })
}

export type ColPuissance = 'nom' | 'heroPower' | 'armyPower' | 'power' | 'lv' | 'evolution'
export const PUISSANCE_DESC: readonly ColPuissance[] = [
  'heroPower',
  'armyPower',
  'power',
  'lv',
  'evolution',
]

export function cleTriPuissance(l: LignePuissance, c: ColPuissance): string | number | null {
  return c === 'nom' ? l.nom : l[c]
}

// ──────────────────────────────────────────────────── quelle alliance on regarde

/**
 * Une alliance qui publie dans `dons` ou `puissance`. Même clé que la page VS
 * (`vs.ts::cleAlliance`) : l'`allianceId`, jamais le tag — le choix mémorisé par le
 * navigateur vaut donc pour les trois pages.
 */
export interface AllianceSuivie {
  cle: string
  allianceId: string
  nom: string
  tag: string
  documents: number
  dernierePublication: number
}

interface EnteteAlliance {
  allianceId: string
  alliance: string
  tag: string
  publieAt: number | null
}

export function cleAllianceDoc(d: EnteteAlliance): string {
  if (d.allianceId) return d.allianceId
  if (d.alliance) return `nom:${d.alliance}`
  return ''
}

/** Les alliances distinctes, la plus fraîchement publiée d'abord, puis par clé (ordre stable). */
export function alliancesDesDocs(docs: EnteteAlliance[]): AllianceSuivie[] {
  const out = new Map<string, AllianceSuivie>()
  for (const d of docs) {
    const cle = cleAllianceDoc(d)
    const vue = out.get(cle)
    if (vue) {
      vue.documents += 1
      if (!vue.nom && d.alliance) vue.nom = d.alliance
      if (!vue.tag && d.tag) vue.tag = d.tag
      vue.dernierePublication = Math.max(vue.dernierePublication, d.publieAt ?? 0)
    } else {
      out.set(cle, {
        cle,
        allianceId: d.allianceId,
        nom: d.alliance,
        tag: d.tag,
        documents: 1,
        dernierePublication: d.publieAt ?? 0,
      })
    }
  }
  return [...out.values()].sort(
    (a, b) => b.dernierePublication - a.dernierePublication || a.cle.localeCompare(b.cle),
  )
}

export function libelleAllianceSuivie(a: AllianceSuivie): string {
  if (a.nom && a.tag) return `${a.nom} [${a.tag}]`
  if (a.nom) return a.nom
  if (a.tag) return `[${a.tag}]`
  return a.allianceId ? t('alliance.id-court', { id: a.allianceId.slice(0, 8) }) : t('alliance.non-nommee')
}

/** Le choix mémorisé s'il publie encore, sinon la première alliance (sans effacer la mémoire). */
export const allianceSuivieRetenue = (
  alliances: AllianceSuivie[],
  memorisee: string,
): AllianceSuivie | null => alliances.find((a) => a.cle === memorisee) ?? alliances[0] ?? null

/** Les semaines de dons d'une alliance, la plus récente d'abord. */
export const semainesDonsDe = (docs: SemaineDons[], cle: string): SemaineDons[] =>
  docs
    .filter((d) => cleAllianceDoc(d) === cle)
    .sort(
      // Deux documents pour la même semaine : le plus fraîchement publié d'abord.
      (a, b) =>
        b.semaineIso.localeCompare(a.semaineIso) ||
        (b.publieAt ?? 0) - (a.publieAt ?? 0) ||
        a.id.localeCompare(b.id),
    )

