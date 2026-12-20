/**
 * LA PAGE D'ACCUEIL — les calculs, sans React (demande d'Anthony du 2026-12-20).
 *
 * Trois cartes : le VS de la semaine en cours, le prochain train du joueur, et les
 * événements du jour. Tout ce qui se calcule est ici, testé à part ; les cartes ne font
 * qu'afficher.
 *
 * ── QUI EST « LE JOUEUR » ───────────────────────────────────────────────────────────
 *
 * L'UID déclaré dans ce navigateur (`reglages/uid.ts`). Sans UID, pas de points perso ni
 * de train perso : l'écran le dit, il ne devine pas.
 *
 * ── LES TRAINS ──────────────────────────────────────────────────────────────────────
 *
 * Même lecture que la page Train : la flotte de la ligue L est PARAMÉTRÉE dans le dossier
 * de la ligue L − 1, et ses rangs se lisent dans les classements de L − 1. Les horaires
 * sont des libellés libres (« 12:00 », « 21h ») : on en lit l'heure quand on peut, à
 * l'heure LOCALE du navigateur (celle que l'alliance a écrite). Un libellé illisible
 * garde le jour, et compte comme passé seulement une fois ce jour fini.
 */

import { heureLocale, heureValide, horaireLocal, instantServeur } from '../data/evenements'
import { lundiDe, isoDeLigue, SEMAINES_PAR_LIGUE } from '../data/ligue'
import {
  attribue,
  cleCase,
  HORAIRES_FLOTTE,
  JOURS_FLOTTE,
  ROLES,
  type Attribution,
  type CaseTrain,
  type Classements,
  type ParametrageTrains,
  type Role,
} from '../data/flotte'
import { objectifAtteint, objectifDuJour, scoreRetenu, type ReglageSemaine } from '../data/train'
import { classementCompte } from '../data/compte'
import type { AllianceVs, ReleveVs, SemaineVs } from '../data/types'
import { alliancesDuReleve, releveDe, releveVide, VS_JOURS, VS_TOTAL } from '../data/vs'

const JOUR_MS = 86_400_000

// ──────────────────────────────────────────────────────────────── les horaires

/** « 12:00 », « 21h », « 9h30 », « 20 h 15 » → `{ h, m }`. Illisible : `null`. */
export function heureDe(libelle: string): { h: number; m: number } | null {
  const x = /(\d{1,2})\s*(?:[:hH.]\s*(\d{2})?)?/.exec(libelle.trim())
  if (!x) return null
  const h = Number(x[1])
  const m = x[2] ? Number(x[2]) : 0
  // Un nombre seul sans séparateur (« 12 ») est accepté ; au-delà de 23:59, illisible.
  if (h > 23 || m > 59) return null
  return { h, m }
}

/** Le début (ms, heure locale) du jour `jour` (0 = lundi) de la semaine `semaine` d'une ligue. */
function minuitLocal(ligue: number, semaine: number, jour: number): number | null {
  const lundi = lundiDe(isoDeLigue(ligue, semaine))
  if (lundi === null) return null
  const d = new Date(lundi)
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + jour).getTime()
}

/** Le jour de jeu « AAAA-MM-JJ » du jour `jour` (0 = lundi) de la semaine `semaine` d'une ligue. */
function dateJeu(ligue: number, semaine: number, jour: number): string {
  const lundi = lundiDe(isoDeLigue(ligue, semaine)) ?? 0
  return new Date(lundi + jour * JOUR_MS).toISOString().slice(0, 10)
}

// ──────────────────────────────────────────────────────────────── les trains du joueur

export interface CreneauTrain {
  semaine: number
  /** 0 = lundi … 6 = dimanche. */
  jour: number
  horaire: number
  role: Role
  /** Le libellé de l'horaire tel qu'écrit (« 12:00 »), ou `''`. */
  libelle: string
  /** Le début du train (ms) — minuit du jour si l'heure est illisible. */
  debut: number
  /** La fin de validité (ms) : le début si l'heure est connue, sinon la fin du jour. */
  fin: number
  heureConnue: boolean
}

/** Tous les postes (Conducteur ou VIP) qu'occupe `uid` dans la flotte de la ligue `ligue`. */
export function creneauxDuJoueur(
  p: ParametrageTrains,
  classements: Classements,
  uid: string,
  ligue: number,
): CreneauTrain[] {
  if (!uid) return []
  const out: CreneauTrain[] = []
  for (let s = 1; s <= SEMAINES_PAR_LIGUE; s++)
    for (let j = 0; j < JOURS_FLOTTE.length; j++)
      for (let h = 0; h < HORAIRES_FLOTTE; h++)
        for (const r of ROLES) {
          const c = p.cases[cleCase(s, j, h, r.cle)]
          if (!c) continue
          const a = attribue(c, classements)
          if (a.etat !== 'joueur' || a.uid !== uid) continue
          const minuit = minuitLocal(ligue, s, j)
          if (minuit === null) continue
          const brut = p.horaires[h] ?? ''
          // « HH:MM » : heure SERVEUR, posée sur le jour de jeu. Ancien libellé libre
          // (« 21h ») : lu à l'heure locale, comme avant.
          const serveur = heureValide(brut) ? instantServeur(dateJeu(ligue, s, j), brut) : null
          const libelle = serveur !== null ? heureLocale(serveur) : brut
          const heure = serveur !== null ? null : heureDe(brut)
          const debut = serveur ?? (heure ? minuit + (heure.h * 60 + heure.m) * 60_000 : minuit)
          out.push({
            semaine: s,
            jour: j,
            horaire: h,
            role: r.cle,
            libelle,
            debut,
            fin: serveur !== null || heure ? debut : minuit + JOUR_MS - 1,
            heureConnue: serveur !== null || Boolean(heure),
          })
        }
  return out.sort((a, b) => a.debut - b.debut || a.horaire - b.horaire)
}

export type ProchainTrain =
  | { etat: 'aucun' }
  | { etat: 'passe'; n: number }
  | { etat: 'prochain'; creneau: CreneauTrain; restants: number }

/**
 * LE PROCHAIN TRAIN. `aucun` : pas de poste dans cette ligue ; `passe` : tous ses postes
 * sont derrière lui (« Tu as déjà eu ton train cette ligue »).
 */
export function prochainTrain(creneaux: CreneauTrain[], maintenant: number): ProchainTrain {
  if (creneaux.length === 0) return { etat: 'aucun' }
  const avenir = creneaux.filter((c) => c.fin >= maintenant)
  if (avenir.length === 0) return { etat: 'passe', n: creneaux.length }
  return { etat: 'prochain', creneau: avenir[0], restants: avenir.length }
}

export interface PosteDuJour {
  role: Role
  case: CaseTrain | null
  attribution: Attribution | null
}
export interface TrainDuJour {
  horaire: number
  libelle: string
  postes: PosteDuJour[]
}

/** Les trains programmés d'un jour : un par horaire, avec son Conducteur et son VIP. */
export function trainsDuJour(
  p: ParametrageTrains,
  classements: Classements,
  semaine: number,
  jour: number,
): TrainDuJour[] {
  const out: TrainDuJour[] = []
  for (let h = 0; h < HORAIRES_FLOTTE; h++) {
    const postes = ROLES.map((r): PosteDuJour => {
      const c = p.cases[cleCase(semaine, jour, h, r.cle)] ?? null
      return { role: r.cle, case: c, attribution: c ? attribue(c, classements) : null }
    })
    if (postes.every((x) => x.case === null)) continue
    out.push({ horaire: h, libelle: horaireLocal(p.horaires[h] ?? ''), postes })
  }
  return out
}

// ──────────────────────────────────────────────────────────────── le VS de la semaine

export interface ResumeVs {
  notre: AllianceVs | null
  adverse: AllianceVs | null
  /** Le total vient du classement publié par le jeu, ou de la somme des jours. */
  origine: 'document' | 'calcule' | 'absent'
  joueur: {
    nom: string
    /** Les points de la semaine, tels que le jeu les compte. */
    exact: number
    /** Les points comptés (blocage Éco du jour, économie de la semaine) ; `exact` sans règle. */
    compte: number
    plafonne: boolean
    /** Son rang dans NOTRE alliance (1 = premier), sur les points comptés. */
    rang: number
    effectif: number
  } | null
  /** L'objectif du jour de jeu (lundi → samedi) ; `null` le dimanche ou sans objectif. */
  objectif: {
    valeur: number
    /** `null` : pas encore de relevé aujourd'hui. */
    brut: number | null
    atteint: boolean | null
  } | null
}

function deuxCamps(r: ReleveVs | undefined, notreAid: string) {
  const liste = alliancesDuReleve(r)
  const notre = liste.find((x) => notreAid && x.alliance_id === notreAid) ?? null
  const adverse = liste.find((x) => x.alliance_id && x.alliance_id !== notreAid) ?? null
  return { notre, adverse }
}

/**
 * Le VS en une carte. `jour` : 0 = lundi … 6 = dimanche (jour de jeu). `reglage` et
 * `objectifs` viennent du dossier Train de la ligue en cours.
 */
export function resumeVs(
  semaine: SemaineVs | undefined,
  uid: string,
  reglage: ReglageSemaine,
  objectifs: (number | null)[],
  jour: number,
): ResumeVs {
  if (!semaine) return { notre: null, adverse: null, origine: 'absent', joueur: null, objectif: null }
  const { releve, origine } = releveDe(semaine, VS_TOTAL)
  const { notre, adverse } = deuxCamps(releve, semaine.allianceId)

  let joueur: ResumeVs['joueur'] = null
  if (uid && releve) {
    // Classé et compté comme la page VS : blocage Éco du jour et économie de la semaine.
    const nous = classementCompte(releve, semaine.allianceId, semaine.allianceId, VS_TOTAL, semaine, reglage)
    const k = nous.findIndex((j) => j.uid === uid)
    const moi = k >= 0 ? nous[k] : releve.joueurs.find((j) => j.uid === uid)
    if (moi) {
      const exact = moi.score || 0
      const compte = k >= 0 ? nous[k].compte : exact
      joueur = {
        nom: moi.nom,
        exact,
        compte,
        plafonne: compte !== exact,
        rang: k >= 0 ? k + 1 : 0,
        effectif: nous.length,
      }
    }
  }

  let objectif: ResumeVs['objectif'] = null
  const valeur = jour < VS_JOURS ? objectifDuJour(objectifs, jour) : null
  if (valeur !== null) {
    const r = semaine.jours[String(jour + 1)]
    const brut = !uid || releveVide(r) ? null : (r!.joueurs.find((j) => j.uid === uid)?.score ?? 0)
    const mode = reglage.modes[jour] ?? 'normal'
    const derogation = Boolean(reglage.derogations[uid]?.[jour])
    const retenu = scoreRetenu(brut, mode, valeur, derogation)
    objectif = { valeur, brut, atteint: objectifAtteint(brut, retenu, mode, valeur, derogation) }
  }

  return { notre, adverse, origine, joueur, objectif }
}

// ──────────────────────────────────────────────────────────────── le rappel

const deuxChiffres = (n: number) => String(n).padStart(2, '0')
/** Une date au format iCalendar, en UTC (`20261221T110000Z`). */
function dateIcs(ms: number): string {
  const d = new Date(ms)
  return (
    `${d.getUTCFullYear()}${deuxChiffres(d.getUTCMonth() + 1)}${deuxChiffres(d.getUTCDate())}` +
    `T${deuxChiffres(d.getUTCHours())}${deuxChiffres(d.getUTCMinutes())}00Z`
  )
}
const texteIcs = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n')

/**
 * L'ÉVÉNEMENT D'AGENDA d'un train : 30 minutes, avec une alerte 10 minutes avant. C'est ce
 * que le bouton « Rappel » donne au téléphone (iPhone et Android l'ouvrent dans l'agenda).
 */
export function icsDuTrain(c: CreneauTrain, titre: string, description: string, maintenant: number): string {
  const debut = c.heureConnue ? c.debut : c.debut + 12 * 3_600_000
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LWScout//Train//FR',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:lwscout-train-${c.semaine}-${c.jour}-${c.horaire}-${c.role}-${debut}@lwscout`,
    `DTSTAMP:${dateIcs(maintenant)}`,
    `DTSTART:${dateIcs(debut)}`,
    `DTEND:${dateIcs(debut + 30 * 60_000)}`,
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

/**
 * Le lien qui ouvre le RÉVEIL d'Android, pré-réglé (intent `SET_ALARM`). Le réveil ne
 * connaît que l'heure : on ne le propose que pour un train dans les prochaines 24 h, et
 * avec une heure lisible.
 */
export function lienReveilAndroid(c: CreneauTrain, message: string, maintenant: number): string | null {
  if (!c.heureConnue || c.debut < maintenant || c.debut - maintenant > JOUR_MS) return null
  const d = new Date(c.debut - 10 * 60_000)
  return (
    'intent:#Intent;action=android.intent.action.SET_ALARM;' +
    `i.android.intent.extra.alarm.HOUR=${d.getHours()};` +
    `i.android.intent.extra.alarm.MINUTES=${d.getMinutes()};` +
    `S.android.intent.extra.alarm.MESSAGE=${encodeURIComponent(message)};end`
  )
}

// ──────────────────────────────────────────────────────────────── la semaine en cours

export interface DuelDuJour {
  /** 1 = lundi … 6 = samedi. */
  jour: number
  /** `false` : pas de relevé (jour à venir, ou pas encore lu). */
  joue: boolean
  nous: number
  eux: number
}

/** Le duel jour par jour, lundi → samedi : notre total du jour contre celui de l'adversaire. */
export function duelParJour(semaine: SemaineVs | undefined): DuelDuJour[] {
  return Array.from({ length: VS_JOURS }, (_, k) => {
    const r = semaine?.jours[String(k + 1)]
    if (!semaine || releveVide(r)) return { jour: k + 1, joue: false, nous: 0, eux: 0 }
    const { notre, adverse } = deuxCamps(r, semaine.allianceId)
    return { jour: k + 1, joue: true, nous: notre?.total ?? 0, eux: adverse?.total ?? 0 }
  })
}

export interface TopSemaine {
  joueurs: { uid: string; nom: string; /** Points comptés (règles de Train). */ compte: number; /** Points du jeu. */ exact: number }[]
}

/**
 * Les `n` premiers de NOTRE alliance sur la semaine, classés sur les points RÉELS, avec
 * leurs points comptés (blocage Éco des jours, économie de la semaine) à côté — même
 * classement que la page VS (`data/compte.ts`).
 */
export function topSemaine(semaine: SemaineVs | undefined, reglage: ReglageSemaine, n = 5): TopSemaine | null {
  if (!semaine) return null
  const { releve } = releveDe(semaine, VS_TOTAL)
  if (releveVide(releve)) return null
  const joueurs = classementCompte(releve, semaine.allianceId, semaine.allianceId, VS_TOTAL, semaine, reglage)
    .slice(0, n)
    .map((j) => ({ uid: j.uid, nom: j.nom, compte: j.compte, exact: j.score || 0 }))
  return { joueurs }
}
