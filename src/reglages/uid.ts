/**
 * L'UID DE L'UTILISATEUR — ce qu'il identifie, ce qu'il cible, et ce qu'il ne signe pas.
 *
 * ── LA DISTINCTION DU PROJET, TENUE ICI ─────────────────────────────────────────────
 *
 * Un uid saisi est une DÉCLARATION ; une signature exige une CONSTATATION (CANA-52).
 * Celui-ci sert à deux choses, et à deux seulement :
 *   1. **identifier** — le retrouver dans le relevé de la carte pour lire son alliance ;
 *   2. **cibler** — recevoir un partage en privé.
 * Il ne SIGNE rien : l'expéditeur d'un message reste le compte de la connexion du bot,
 * auto-détecté, jamais un uid tapé au clavier.
 *
 * ── LA MÉMOIRE EST LOCALE, ET C'EST SUFFISANT EN V1 ─────────────────────────────────
 *
 * `localStorage`, pas un document Firestore : la console est en lecture seule et il n'y a
 * pas encore d'authentification. Le jour où il y en aura une, cet uid aura sa place à côté
 * du compte — pas avant. Un réglage qui suit le navigateur est honnête tant que rien ne
 * suit l'utilisateur.
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Bot, Joueur } from '../data'
import { ageBattement, battementFrais } from '../data/format'
import { UID_LONGUEUR, uidValide } from '../moteur/requetes'

const CLE = 'lwscout.uid'

export { UID_LONGUEUR, uidValide }

/**
 * LES QUATRE DERNIERS CHIFFRES SONT LE ROYAUME D'ORIGINE, et il peut différer de celui
 * où le compte joue (CANA-40). Ce n'est **ni un refus ni un avertissement** : c'est une
 * aide à la saisie du royaume à scanner, rien de plus.
 */
export function royaumeDOrigine(uid: string): number | null {
  if (!uidValide(uid)) return null
  const n = Number(uid.slice(-4))
  return Number.isFinite(n) && n > 0 ? n : null
}

/** Lit la mémoire. Un stockage refusé (navigation privée stricte) rend `''`, pas une erreur. */
export function lisUid(): string {
  try {
    return window.localStorage.getItem(CLE) ?? ''
  } catch {
    return ''
  }
}

/** Les composants montés qui lisent l'UID : une écriture les prévient tous. */
const ecouteurs = new Set<(v: string) => void>()

/** Le hook de lecture/écriture. L'uid invalide n'est JAMAIS mémorisé — deux portes, un juge. */
export function useUid(): {
  uid: string
  memorise: (v: string) => boolean
  efface: () => void
} {
  const [uid, setUidLocal] = useState<string>(lisUid)

  // Deux onglets ouverts sur la console ne doivent pas afficher deux uid différents — ni
  // deux composants de la MÊME page (la porte d'accès et l'en-tête lisent tous deux l'UID).
  useEffect(() => {
    const surStockage = (e: StorageEvent) => {
      if (e.key === CLE) setUidLocal(e.newValue ?? '')
    }
    window.addEventListener('storage', surStockage)
    ecouteurs.add(setUidLocal)
    return () => {
      window.removeEventListener('storage', surStockage)
      ecouteurs.delete(setUidLocal)
    }
  }, [])
  const setUid = (v: string) => {
    for (const e of ecouteurs) e(v)
  }

  const memorise = useCallback((v: string) => {
    if (!uidValide(v)) return false
    try {
      window.localStorage.setItem(CLE, v)
    } catch {
      // Stockage refusé : l'uid vaut pour la session, et l'écran le dit.
    }
    setUid(v)
    return true
  }, [])

  const efface = useCallback(() => {
    try {
      window.localStorage.removeItem(CLE)
    } catch {
      /* rien à effacer si rien n'a pu être écrit */
    }
    setUid('')
  }, [])

  return { uid, memorise, efface }
}

// ──────────────────────────────────────────────── les UID supplémentaires (2026-12-20)

/**
 * LES AUTRES UID — demande d'Anthony du 2026-12-20 : « une liste d'UID, pour avoir une vue
 * combinée ». L'UID principal (`lwscout.uid`) reste celui qui choisit la langue et qu'on
 * montre dans « Accès » ; ceux-ci ouvrent EN PLUS les alliances où ils figurent (lecture,
 * et administration quand l'UID y est R4/R5 ou en dérogation). Gardés dans ce navigateur.
 */
const CLE_SUP = 'lwscout.uids.plus'
/** Au-delà, la liste ne sert plus une vue lisible : une douzaine suffit largement. */
export const UIDS_SUP_MAX = 12

export function lisUidsSup(): string[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(CLE_SUP) ?? '[]')
    return Array.isArray(v) ? [...new Set(v.filter((u): u is string => typeof u === 'string' && uidValide(u)))] : []
  } catch {
    return []
  }
}

const ecouteursSup = new Set<(v: string[]) => void>()

export function useUidsSup(): {
  uids: string[]
  ajoute: (v: string) => boolean
  retire: (v: string) => void
} {
  const [uids, setLocal] = useState<string[]>(lisUidsSup)
  useEffect(() => {
    const surStockage = (e: StorageEvent) => {
      if (e.key === CLE_SUP) setLocal(lisUidsSup())
    }
    window.addEventListener('storage', surStockage)
    ecouteursSup.add(setLocal)
    return () => {
      window.removeEventListener('storage', surStockage)
      ecouteursSup.delete(setLocal)
    }
  }, [])
  const ecris = (v: string[]) => {
    try {
      window.localStorage.setItem(CLE_SUP, JSON.stringify(v))
    } catch {
      /* stockage refusé : la liste vaut pour la visite */
    }
    for (const e of ecouteursSup) e(v)
  }
  const ajoute = useCallback((v: string) => {
    const liste = lisUidsSup()
    if (!uidValide(v) || liste.includes(v) || liste.length >= UIDS_SUP_MAX) return false
    ecris([...liste, v])
    return true
  }, [])
  const retire = useCallback((v: string) => ecris(lisUidsSup().filter((u) => u !== v)), [])
  return { uids, ajoute, retire }
}

/** Tous mes UID, l'UID principal en tête : c'est l'ordre dans lequel on cherche « le joueur ». */
export function useMesUids(): string[] {
  const { uid } = useUid()
  const { uids } = useUidsSup()
  return useMemo(() => [...new Set([uid, ...uids].filter(uidValide))], [uid, uids])
}

/**
 * « LE JOUEUR », AVEC PLUSIEURS UID (demande d'Anthony du 2026-12-20) : parmi les lignes d'un
 * classement, celle du PREMIER de mes UID qui y a un score ; à défaut, le premier qui y figure.
 * Sans `score`, le premier qui figure. Pur : testable sans React.
 */
export function premierDeMesUids<T extends { uid: string }>(
  uids: readonly string[],
  lignes: readonly T[],
  score?: (l: T) => number | null | undefined,
): T | undefined {
  if (uids.length === 0) return undefined
  const par = new Map<string, T>()
  for (const l of lignes) if (!par.has(l.uid)) par.set(l.uid, l)
  let present: T | undefined
  for (const u of uids) {
    const l = par.get(u)
    if (!l) continue
    if (!score || (score(l) ?? 0) > 0) return l
    present ??= l
  }
  return present
}

// ──────────────────────────────────────────────── l'indicateur d'alliance (CANA-57)

export interface BotDeLAlliance {
  botId: string
  nom: string
  tag: string
  /** Vrai si le battement a moins de 10 mn. L'appartenance est un fait ; le battement, un autre. */
  vivant: boolean
  /** Âge du dernier battement, en ms. `null` = aucun battement n'a jamais été écrit. */
  silence: number | null
}

export type Indicateur =
  | { etat: 'vide' }
  | { etat: 'invalide' }
  | { etat: 'introuvable'; royaume: number }
  | { etat: 'sans-alliance'; joueur: Joueur }
  | { etat: 'dans-alliance'; joueur: Joueur; bot: BotDeLAlliance }
  | { etat: 'hors-alliance'; joueur: Joueur }

/**
 * CE QUE L'ÉCRAN PEUT CONCLURE DU RELEVÉ, ET RIEN DE PLUS.
 *
 * ⚠️ L'ALLIANCE SE LIT SUR `allianceId`, JAMAIS SUR LE TAG. Un tag se répète d'un royaume à
 * l'autre et se change en une minute : router un message sur un tag, c'est l'envoyer à des
 * inconnus qui portent les mêmes quatre lettres. Le tag ne sert qu'à l'affichage.
 *
 * ⚠️ UID NON TROUVÉ ≠ UID SANS ALLIANCE. Le relevé peut simplement ne pas couvrir sa base.
 * On le dit (« non trouvé au dernier scan ») plutôt que d'afficher un indicateur gris qui
 * se lirait « le bot n'est pas dans ton alliance ».
 */
export function indicateurAlliance(
  uid: string,
  royaume: number,
  joueurs: Joueur[],
  bots: Bot[],
  maintenant: number,
): Indicateur {
  if (!uid) return { etat: 'vide' }
  if (!uidValide(uid)) return { etat: 'invalide' }

  const joueur = joueurs.find((j) => j.uid === uid && j.server === royaume)
  if (!joueur) return { etat: 'introuvable', royaume }
  if (!joueur.allianceId) return { etat: 'sans-alliance', joueur }

  const candidats = bots.filter((b) => b.allianceId === joueur.allianceId)
  if (candidats.length === 0) return { etat: 'hors-alliance', joueur }

  // Plusieurs bots dans la même alliance : celui qui bat encore passe devant. Annoncer un
  // bot muet comme le porteur du partage ferait attendre un message qui ne partira pas.
  const trie = [...candidats].sort((a, b) => (b.lastHeartbeat ?? 0) - (a.lastHeartbeat ?? 0))
  const b = trie[0]
  return {
    etat: 'dans-alliance',
    joueur,
    bot: {
      botId: b.botId,
      nom: b.name,
      tag: b.tag,
      vivant: battementFrais(b, maintenant),
      // `null` = jamais vu, et ça ne se confond pas avec un silence mesurable.
      silence: ageBattement(b, maintenant),
    },
  }
}
