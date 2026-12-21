/**
 * L'AGENDA DE L'ALLIANCE — les événements (Maréchal, Tempête du désert…), sans React.
 * (Demande d'Anthony du 2026-12-20, contrat : `lwscout-api/firebase/SCHEMA.md` §4 decies.)
 *
 * ── DEUX HORLOGES, ET UNE SEULE QUI SE STOCKE ───────────────────────────────────────
 *
 * Les R4/R5 saisissent l'heure SERVEUR du jeu (UTC−2, sans heure d'été) : c'est celle que
 * toute l'alliance connaît, quel que soit son pays. Le document ne garde qu'elle. Chaque
 * lecteur voit ensuite l'heure LOCALE de son navigateur — et le JOUR local : 23:00 serveur
 * tombe le lendemain à 02:00 à Paris, et l'agenda le range le lendemain.
 *
 * Un événement est soit RÉCURRENT (des jours de jeu, 0 = lundi, chaque semaine), soit
 * PONCTUEL (une date de jeu). Un récurrent peut être annulé pour un seul jour (`annules`).
 *
 * Ce module est PUR : il se teste sur des listes et des instants.
 */

const JOUR_MS = 86_400_000
/** Le serveur du jeu vit à UTC−2 : son heure + 2 h = l'heure UTC. */
export const DECALAGE_SERVEUR_MS = 2 * 3_600_000
export const EVENEMENTS_MAX = 60
export const NOM_MAX = 40
export const NOTE_MAX = 80

export const TYPES_EVENEMENT = ['marechal', 'tempete', 'zombie', 'autre'] as const
export type TypeEvenement = (typeof TYPES_EVENEMENT)[number]

export interface Evenement {
  id: string
  type: TypeEvenement
  /** Le nom tapé (type `autre`), ou une précision ; affiché tel quel. */
  nom: string
  /** « HH:MM », heure SERVEUR. */
  heure: string
  /** Récurrent : jours de jeu, 0 = lundi … 6 = dimanche. Vide pour un ponctuel. */
  jours: number[]
  /** Ponctuel : « AAAA-MM-JJ », jour de jeu. `''` pour un récurrent. */
  date: string
  note: string
  /** Jours de jeu (« AAAA-MM-JJ ») où le récurrent n'a pas lieu. */
  annules: string[]
}

export const estRecurrent = (e: Evenement): boolean => e.date === '' && e.jours.length > 0

// ──────────────────────────────────────────────────────────────── lecture du document

const HEURE = /^([01]\d|2[0-3]):([0-5]\d)$/
const DATE = /^\d{4}-\d{2}-\d{2}$/

export const heureValide = (h: string): boolean => HEURE.test(h)
export const dateValide = (d: string): boolean => DATE.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`))

const chaine = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

/**
 * La liste du document, nettoyée. Une entrée illisible (pas d'heure, ni jour ni date) est
 * IGNORÉE plutôt que de casser l'agenda entier : les règles ne valident pas le détail.
 */
export function normalise(brut: unknown): Evenement[] {
  if (!Array.isArray(brut)) return []
  const out: Evenement[] = []
  const vus = new Set<string>()
  for (const v of brut.slice(0, EVENEMENTS_MAX)) {
    if (!v || typeof v !== 'object') continue
    const o = v as Record<string, unknown>
    const id = chaine(o.id, 32)
    const heure = chaine(o.heure, 5)
    if (!id || vus.has(id) || !heureValide(heure)) continue
    const type = (TYPES_EVENEMENT as readonly string[]).includes(o.type as string) ? (o.type as TypeEvenement) : 'autre'
    const jours = Array.isArray(o.jours)
      ? [...new Set(o.jours.filter((j): j is number => Number.isInteger(j) && j >= 0 && j <= 6))].sort()
      : []
    const date = dateValide(chaine(o.date, 10)) ? chaine(o.date, 10) : ''
    if (!date && jours.length === 0) continue
    const nom = chaine(o.nom, NOM_MAX)
    if (type === 'autre' && !nom) continue
    const annules = Array.isArray(o.annules) ? o.annules.filter((a): a is string => typeof a === 'string' && dateValide(a)) : []
    vus.add(id)
    out.push({ id, type, nom, heure, jours: date ? [] : jours, date, note: chaine(o.note, NOTE_MAX), annules })
  }
  return out
}

/** Ce qui manque pour enregistrer, ou `null`. Les clés sont celles du dictionnaire. */
export function erreurEvenement(e: Evenement): 'evenements.err-nom' | 'evenements.err-heure' | 'evenements.err-quand' | null {
  if (e.type === 'autre' && !e.nom.trim()) return 'evenements.err-nom'
  if (!heureValide(e.heure)) return 'evenements.err-heure'
  if (e.date ? !dateValide(e.date) : e.jours.length === 0) return 'evenements.err-quand'
  return null
}

/** Un identifiant court, assez unique pour une liste de 60. */
export function nouvelId(liste: Evenement[], hasard: () => number = Math.random): string {
  for (;;) {
    const id = Math.floor(hasard() * 36 ** 6).toString(36).padStart(6, '0')
    if (!liste.some((e) => e.id === id)) return id
  }
}

export const evenementVide = (id: string): Evenement => ({
  id,
  type: 'marechal',
  nom: '',
  heure: '20:00',
  jours: [],
  date: '',
  note: '',
  annules: [],
})

// ──────────────────────────────────────────────────────────────── les deux horloges

/** « AAAA-MM-JJ » du jour de jeu (UTC−2) qui contient l'instant `ms`. */
export function dateServeurDe(ms: number): string {
  const d = new Date(ms - DECALAGE_SERVEUR_MS)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}

/** Le jour de la semaine d'une date de jeu : 0 = lundi … 6 = dimanche. */
export function jourDeLaDate(date: string): number {
  return (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7
}

/** L'instant (ms) d'une heure serveur « HH:MM » un jour de jeu « AAAA-MM-JJ ». */
export function instantServeur(date: string, heure: string): number {
  const [h, m] = heure.split(':').map(Number)
  return Date.parse(`${date}T00:00:00Z`) + (h * 60 + m) * 60_000 + DECALAGE_SERVEUR_MS
}

const dateSuivante = (date: string, n = 1): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + n * JOUR_MS).toISOString().slice(0, 10)

/** « HH:MM » à l'heure LOCALE du navigateur. */
export function heureLocale(ms: number): string {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** La date LOCALE « AAAA-MM-JJ » d'un instant. */
export function dateLocale(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Vrai si l'heure locale du lecteur est l'heure serveur (un joueur à UTC−2). */
export const memeHeureQueServeur = (ms: number): boolean => new Date(ms).getTimezoneOffset() === 120

/**
 * Un horaire de train : « HH:MM » est une heure SERVEUR (saisie comme un événement),
 * affichée à l'heure de l'appareil ; tout autre libellé (« Matin », ancien « 21h ») passe
 * tel quel.
 */
export function horaireLocal(libelle: string, maintenant: number = Date.now()): string {
  return heureValide(libelle) ? heureLocale(instantServeur(dateServeurDe(maintenant), libelle)) : libelle
}

// ──────────────────────────────────────────────────────────────── la saisie locale

/**
 * Ce que l'officier tape : l'heure, les jours ou la date de SON appareil. La base, elle,
 * garde l'heure serveur ; la conversion se fait à l'enregistrement et à l'ouverture.
 */
export interface SaisieLocale {
  heure: string
  /** Jours LOCAUX, 0 = lundi. */
  jours: number[]
  /** Date LOCALE « AAAA-MM-JJ », `''` pour un récurrent. */
  date: string
}

/** L'heure serveur « HH:MM » d'un instant. */
export function heureServeurDe(ms: number): string {
  const d = new Date(ms - DECALAGE_SERVEUR_MS)
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`
}

/** Minuit local du lundi de la semaine locale qui contient `ms`. */
function lundiLocalDe(ms: number): Date {
  const d = new Date(ms)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))
}

/**
 * Heure, jours, date du joueur → heure, jours, date du serveur. Un récurrent se convertit
 * sur la semaine en cours : un 01:00 du mardi à Paris devient un 23:00 du lundi serveur.
 * Une heure illisible passe telle quelle (la validation la refusera).
 */
export function versServeur(s: SaisieLocale, maintenant: number): Pick<Evenement, 'heure' | 'jours' | 'date'> {
  if (!heureValide(s.heure)) return { heure: s.heure, jours: [...s.jours], date: s.date }
  const [h, mi] = s.heure.split(':').map(Number)
  if (s.date) {
    if (!dateValide(s.date)) return { heure: s.heure, jours: [], date: s.date }
    const [a, m, j] = s.date.split('-').map(Number)
    const ms = new Date(a, m - 1, j, h, mi).getTime()
    return { heure: heureServeurDe(ms), jours: [], date: dateServeurDe(ms) }
  }
  const lundi = lundiLocalDe(maintenant)
  let heure = s.heure
  const jours = new Set<number>()
  for (const jour of s.jours) {
    const ms = new Date(lundi.getFullYear(), lundi.getMonth(), lundi.getDate() + jour, h, mi).getTime()
    if (jours.size === 0) heure = heureServeurDe(ms)
    jours.add(jourDeLaDate(dateServeurDe(ms)))
  }
  if (jours.size === 0) heure = heureServeurDe(new Date(lundi.getFullYear(), lundi.getMonth(), lundi.getDate(), h, mi).getTime())
  return { heure, jours: [...jours].sort(), date: '' }
}

/** L'inverse : ce qu'un événement enregistré donne à l'heure de l'appareil. */
export function versLocale(e: Pick<Evenement, 'heure' | 'jours' | 'date'>, maintenant: number): SaisieLocale {
  if (!heureValide(e.heure)) return { heure: e.heure, jours: [...e.jours], date: e.date }
  if (e.date) {
    if (!dateValide(e.date)) return { heure: e.heure, jours: [], date: e.date }
    const ms = instantServeur(e.date, e.heure)
    return { heure: heureLocale(ms), jours: [], date: dateLocale(ms) }
  }
  const auj = dateServeurDe(maintenant)
  const lundiServeur = dateSuivante(auj, -jourDeLaDate(auj))
  let heure = heureLocale(instantServeur(lundiServeur, e.heure))
  const jours = new Set<number>()
  e.jours.forEach((jour, i) => {
    const ms = instantServeur(dateSuivante(lundiServeur, jour), e.heure)
    if (i === 0) heure = heureLocale(ms)
    jours.add((new Date(ms).getDay() + 6) % 7)
  })
  return { heure, jours: [...jours].sort(), date: '' }
}

/** L'inverse d'`horaireLocal` : une heure de l'appareil « HH:MM » → l'heure serveur. */
export function horaireServeur(local: string, maintenant: number = Date.now()): string {
  if (!heureValide(local)) return ''
  const [h, mi] = local.split(':').map(Number)
  const d = new Date(maintenant)
  return heureServeurDe(new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, mi).getTime())
}

// ──────────────────────────────────────────────────────────────── les occurrences

export interface Occurrence {
  ev: Evenement
  /** L'instant de l'événement. */
  debut: number
  /** Le jour de jeu (« AAAA-MM-JJ ») de cette occurrence : la clé d'une annulation. */
  dateServeur: string
  annulee: boolean
}

/** Toutes les occurrences dont l'instant tombe dans [debut, fin[, dans l'ordre. */
export function occurrences(liste: Evenement[], debut: number, fin: number): Occurrence[] {
  const out: Occurrence[] = []
  // Les jours de jeu qui peuvent tomber dans la fenêtre : un de marge de chaque côté, le
  // décalage local pouvant atteindre ±14 h.
  const premier = dateServeurDe(debut - JOUR_MS)
  const dernier = dateServeurDe(fin + JOUR_MS)
  for (let d = premier; d <= dernier; d = dateSuivante(d)) {
    const jour = jourDeLaDate(d)
    for (const ev of liste) {
      const tombe = ev.date ? ev.date === d : ev.jours.includes(jour)
      if (!tombe) continue
      const t = instantServeur(d, ev.heure)
      if (t < debut || t >= fin) continue
      out.push({ ev, debut: t, dateServeur: d, annulee: !ev.date && ev.annules.includes(d) })
    }
  }
  return out.sort((a, b) => a.debut - b.debut || a.ev.id.localeCompare(b.ev.id))
}

/** Minuit LOCAL du jour qui contient `ms`. */
export function minuitLocalDe(ms: number): number {
  const d = new Date(ms)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/** Minuit LOCAL du jour `jour` (0 = lundi) de la semaine dont le lundi (UTC) est `lundiUtc`. */
export function minuitLocalDuJour(lundiUtc: number, jour: number): number {
  const d = new Date(lundiUtc)
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + jour).getTime()
}

export interface JourAgenda {
  /** 0 = lundi … 6 = dimanche (jour LOCAL). */
  jour: number
  /** Minuit local. */
  minuit: number
  occurrences: Occurrence[]
}

/** La semaine (locale) qui commence le lundi `lundiUtc` : sept jours, leurs occurrences. */
export function semaineAgenda(liste: Evenement[], lundiUtc: number): JourAgenda[] {
  return Array.from({ length: 7 }, (_, jour) => {
    const minuit = minuitLocalDuJour(lundiUtc, jour)
    const lendemain = minuitLocalDuJour(lundiUtc, jour + 1)
    return { jour, minuit, occurrences: occurrences(liste, minuit, lendemain) }
  })
}

/** Les occurrences du jour LOCAL qui contient `maintenant`. */
export function duJour(liste: Evenement[], maintenant: number): Occurrence[] {
  const minuit = minuitLocalDe(maintenant)
  const d = new Date(minuit)
  return occurrences(liste, minuit, new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime())
}

/** Combien de jours la carte de l'accueil regarde devant elle, aujourd'hui compris. */
export const JOURS_A_VENIR = 7

/**
 * Les `nb` jours LOCAUX qui commencent aujourd'hui (aujourd'hui compris), et leurs
 * occurrences. Seuls les jours qui en ont une sont rendus : la carte de l'accueil n'affiche
 * pas une colonne de jours vides.
 */
export function aVenir(liste: Evenement[], maintenant: number, nb: number = JOURS_A_VENIR): JourAgenda[] {
  const d = new Date(minuitLocalDe(maintenant))
  const out: JourAgenda[] = []
  for (let k = 0; k < nb; k++) {
    const minuit = new Date(d.getFullYear(), d.getMonth(), d.getDate() + k).getTime()
    const lendemain = new Date(d.getFullYear(), d.getMonth(), d.getDate() + k + 1).getTime()
    const occ = occurrences(liste, minuit, lendemain)
    if (occ.length) out.push({ jour: (new Date(minuit).getDay() + 6) % 7, minuit, occurrences: occ })
  }
  return out
}

// ──────────────────────────────────────────────────────────────── les modifications

/** Ajoute ou remplace (même `id`). */
export function avecEvenement(liste: Evenement[], e: Evenement): Evenement[] {
  const i = liste.findIndex((x) => x.id === e.id)
  // Un ponctuel ne garde ni jours ni annulations ; un récurrent pas de date.
  const net: Evenement = e.date ? { ...e, jours: [], annules: [] } : { ...e, date: '' }
  if (i < 0) return [...liste, net]
  const copie = [...liste]
  copie[i] = net
  return copie
}

export const sansEvenement = (liste: Evenement[], id: string): Evenement[] => liste.filter((e) => e.id !== id)

/** Annule (ou rétablit) un récurrent pour un seul jour de jeu. Les annulations passées sont oubliées. */
export function basculeAnnulation(liste: Evenement[], id: string, dateServeur: string, maintenant: number): Evenement[] {
  const hier = dateSuivante(dateServeurDe(maintenant), -1)
  return liste.map((e) => {
    if (e.id !== id || e.date) return e
    const garde = e.annules.filter((a) => a >= hier && a !== dateServeur)
    return { ...e, annules: e.annules.includes(dateServeur) ? garde : [...garde, dateServeur].sort() }
  })
}

// ──────────────────────────────────────────────────────────────── le rappel

const deux = (n: number) => String(n).padStart(2, '0')
function dateIcs(ms: number): string {
  const d = new Date(ms)
  return `${d.getUTCFullYear()}${deux(d.getUTCMonth() + 1)}${deux(d.getUTCDate())}T${deux(d.getUTCHours())}${deux(d.getUTCMinutes())}00Z`
}
const texteIcs = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n')

/** L'événement d'agenda (.ics) d'une occurrence : 30 minutes, alerte 10 minutes avant. */
export function icsOccurrence(o: Occurrence, titre: string, description: string, maintenant: number): string {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LWScout//Evenements//FR',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:lwscout-ev-${o.ev.id}-${o.dateServeur}@lwscout`,
    `DTSTAMP:${dateIcs(maintenant)}`,
    `DTSTART:${dateIcs(o.debut)}`,
    `DTEND:${dateIcs(o.debut + 30 * 60_000)}`,
    `SUMMARY:${texteIcs(titre)}`,
    `DESCRIPTION:${texteIcs(description)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${texteIcs(titre)}`,
    'TRIGGER:-PT10M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}
