/**
 * LE SUIVI DE L'ALLIANCE — les calculs des pages Dons et Puissance, ici et nulle part ailleurs.
 *
 * Même séparation que `vs.ts` : l'écran peint, ce fichier compte. Chaque règle ci-dessous
 * est testée dans `membres.test.ts`, et c'est ici qu'on compare le jour où le site et l'APK
 * ne disent plus la même chose.
 *
 * ── LES RÈGLES ──────────────────────────────────────────────────────────────────────
 *
 * 1. **Le Daily est celui du JOUR DE JEU**, pas de la date civile. La bascule est SUPPOSÉE
 *    vers 03:00 heure de Paris (SCHEMA.md §4 quinquies) : à 01:30 un mardi, le jeu compte
 *    encore lundi. On retranche donc `BASCULE_JEU_H` à l'horloge avant de lire le jour.
 * 2. **Une semaine qui n'est pas la semaine courante n'a pas de « jour courant »** : le
 *    Daily affiché est alors celui du DERNIER jour présent dans le document, et l'écran le
 *    nomme. Même repli si le jour courant n'a pas encore été relevé.
 * 3. **Un membre absent d'un jour relevé vaut 0** (il n'a pas donné) ; un jour absent du
 *    document ne vaut rien (`null`, « — ») — ne pas savoir n'est pas « zéro ».
 * 4. **Un dernier don à 0 n'est pas le 1er janvier 1970** : c'est « aucun don constaté ».
 * 5. **L'évolution sur 7 jours compare à un relevé ANTÉRIEUR au relevé courant**, le plus
 *    proche d'il y a 7 jours. Sans relevé antérieur : « — », jamais un 0 qui se lirait
 *    « n'a pas progressé ».
 */

import type { MembreDons, PuissanceAlliance, SemaineDons } from './types'

/** Heure (locale) à laquelle le jeu change de jour. SUPPOSÉ, cf. règle 1. */
export const BASCULE_JEU_H = 3

const JOUR_MS = 86_400_000

/** Les sept jours de la semaine de dons, lundi = `'1'`. */
export const CLES_JOURS_DONS = ['1', '2', '3', '4', '5', '6', '7'] as const
export const JOURS_DONS_COURTS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'] as const
const NOMS_JOURS_DONS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']

export const nomJourDons = (cle: string): string => NOMS_JOURS_DONS[Number(cle) - 1] ?? `jour ${cle}`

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

/**
 * QUEL JOUR LA COLONNE « DAILY » MONTRE, et pourquoi (règle 2).
 *
 * `aujourdhui` est vrai seulement si c'est le jour de jeu courant ET qu'il est relevé.
 * `cle` vaut `null` quand le document ne porte aucun jour du tout.
 */
export function jourDaily(
  s: SemaineDons,
  maintenant: number,
): { cle: string | null; aujourdhui: boolean } {
  const courant = jourDeJeu(maintenant)
  if (s.semaineIso === courant.semaineIso && s.jours[courant.jour]) {
    return { cle: courant.jour, aujourdhui: true }
  }
  const presents = joursPresents(s)
  return { cle: presents[presents.length - 1] ?? null, aujourdhui: false }
}

// ──────────────────────────────────────────────────────────────── les lignes de dons

export interface LigneDons {
  uid: string
  nom: string
  /** Points du jour montré par `jourDaily`. `null` = aucun jour relevé. */
  daily: number | null
  weekly: number
  /** Dernier don en ms ; `null` = aucun (règle 4). */
  dernierDon: number | null
  /** 1 à 5 ; `0` = inconnu. */
  rang: number
  /** Les sept jours, lundi d'abord. `null` = jour absent du document (règle 3). */
  jours: (number | null)[]
}

/**
 * LES LIGNES DU TABLEAU DE DONS — un membre par ligne.
 *
 * Les membres viennent de `membres` (un membre parti garde sa ligne, SCHEMA.md). Un uid
 * présent dans un jour mais absent de `membres` n'est pas écarté : il reçoit une ligne
 * nommée par son uid — une ligne qui disparaît sans rien dire fausse le total.
 */
export function lignesDons(s: SemaineDons, maintenant: number): LigneDons[] {
  const { cle } = jourDaily(s, maintenant)
  const uids = new Set(Object.keys(s.membres))
  for (const c of CLES_JOURS_DONS) for (const uid of Object.keys(s.jours[c] ?? {})) uids.add(uid)

  return [...uids].map((uid) => {
    const m: MembreDons | undefined = s.membres[uid]
    const jours = CLES_JOURS_DONS.map((c) => (s.jours[c] ? (s.jours[c][uid] ?? 0) : null))
    return {
      uid,
      nom: m?.nom || uid,
      daily: cle ? (s.jours[cle][uid] ?? 0) : null,
      weekly: m?.weekly ?? 0,
      dernierDon: m && m.weeklyDonateTime > 0 ? m.weeklyDonateTime : null,
      rang: m?.rang ?? 0,
      jours,
    }
  })
}

export const libelleRang = (r: number): string => (r >= 1 && r <= 5 ? `R${r}` : '—')

export type ColDons = 'nom' | 'daily' | 'weekly' | 'dernierDon' | 'rang'
export const DONS_DESC: readonly ColDons[] = ['daily', 'weekly', 'dernierDon', 'rang']

/** La valeur de tri d'une ligne pour une colonne. `null` va en bas (cf. `ui/tableau.trie`). */
export function cleTriDons(l: LigneDons, c: ColDons): string | number | null {
  switch (c) {
    case 'nom':
      return l.nom
    case 'daily':
      return l.daily
    case 'weekly':
      return l.weekly
    case 'dernierDon':
      return l.dernierDon
    case 'rang':
      return l.rang || null
  }
}

/** Le total d'une colonne de points, sur les lignes affichées. */
export const sommeDe = (valeurs: (number | null)[]): number =>
  valeurs.reduce<number>((t, v) => t + (v ?? 0), 0)

// ──────────────────────────────────────────────────────────── la puissance

/** `'AAAA-MM-JJ'` de la date LOCALE de l'instant `ms`. */
export function dateLocale(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Le nombre de jours entre deux `'AAAA-MM-JJ'` (b − a). `NaN` si l'une est mal formée. */
export function ecartJours(a: string, b: string): number {
  const p = (s: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
    return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : NaN
  }
  return Math.round((p(b) - p(a)) / JOUR_MS)
}

/** La date du relevé courant : celle de `releveAt`, sinon le jour le plus récent de l'historique, sinon aujourd'hui. */
export function dateDuReleve(p: PuissanceAlliance, maintenant: number): string {
  if (p.releveAt) return dateLocale(p.releveAt * 1000)
  const dates = Object.keys(p.jours).sort()
  return dates[dates.length - 1] ?? dateLocale(maintenant)
}

/**
 * LA DATE DE RÉFÉRENCE DE L'ÉVOLUTION (règle 5) : parmi les jours de l'historique
 * STRICTEMENT antérieurs au relevé courant, celui qui est le plus proche de « relevé − 7 j ».
 * À égalité de distance, le plus ancien (il couvre au moins sept jours). `null` sans
 * historique antérieur.
 */
export function dateReference(p: PuissanceAlliance, maintenant: number): string | null {
  const courant = dateDuReleve(p, maintenant)
  const candidats = Object.keys(p.jours).filter((d) => ecartJours(d, courant) > 0)
  if (candidats.length === 0) return null
  return candidats.sort((a, b) => {
    const da = Math.abs(ecartJours(a, courant) - 7)
    const db = Math.abs(ecartJours(b, courant) - 7)
    return da - db || a.localeCompare(b)
  })[0]
}

export interface LignePuissance {
  uid: string
  nom: string
  heroPower: number | null
  armyPower: number | null
  power: number | null
  lv: number | null
  /** heroPower actuel − heroPower à la date de référence. `null` = pas d'historique. */
  evolution: number | null
}

export function lignesPuissance(p: PuissanceAlliance, maintenant: number): LignePuissance[] {
  const ref = dateReference(p, maintenant)
  const avant = ref ? p.jours[ref] : undefined
  return Object.entries(p.membres).map(([uid, m]) => {
    const ancien = avant?.[uid]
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
 * Une alliance qui publie dans `dons` ou `puissance`. Même clé que le Suivi VS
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
  return a.allianceId ? `alliance ${a.allianceId.slice(0, 8)}…` : '(alliance non nommée)'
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
    .sort((a, b) => b.semaineIso.localeCompare(a.semaineIso) || a.id.localeCompare(b.id))

