/**
 * LA CONNEXION ANONYME — la porte d'entrée du mode Live, lectures comprises.
 *
 * ── POURQUOI UNE AUTHENTIFICATION, ALORS QU'ON NE FAIT QUE LIRE ─────────────────────
 *
 * Parce que les règles le disent. `firestore.rules` ouvre `tasks`, `bots` et `players` à
 * `connecte()`, c'est-à-dire `request.auth != null`. Sans jeton, le mode Live ne lit RIEN
 * — pas même la liste des bots. Une console qui bascule en Live sans se connecter
 * n'afficherait que des `permission-denied`, et on chercherait la panne dans les règles
 * alors qu'elle est ici.
 *
 * ── POURQUOI ANONYME, ET PAS UN COMPTE ──────────────────────────────────────────────
 *
 * Arbitrage de Canard (CANA-62) : `signInAnonymously` au basculement en mode Live. Côté
 * règles, un anonyme est un HUMAIN (`jeton().get('bot', false) != true`), donc il peut
 * lire et créer une tâche — c'est exactement le droit dont la console a besoin, et pas un
 * de plus. Il n'est ni `admin` (pas de rejeu, pas de suppression) ni `bot` (pas de claim,
 * pas de clôture, pas d'écriture dans `players`).
 *
 * ⚠️ `createdBy` porte cet uid anonyme. C'est l'uid **Firebase Auth** du demandeur, pas
 * l'uid de jeu (SCHEMA.md §1.1) — les deux ne se confondent jamais, et celui des Réglages
 * n'a rien à faire ici.
 *
 * ── LE FOURNISSEUR PEUT ÊTRE DÉSACTIVÉ, ET ALORS ON LE DIT ──────────────────────────
 *
 * Le fournisseur « Anonyme » s'active dans la console Firebase, pas dans ce dépôt. Tant
 * qu'il ne l'est pas, le SDK répond `auth/operation-not-allowed` (ou
 * `auth/admin-restricted-operation`). On affiche le code TEL QUEL avec la marche à suivre :
 * masquer ce refus derrière « connexion impossible » ferait chercher un problème de réseau
 * pendant une demi-journée.
 *
 * ── UNE SEULE CONNEXION, MÉMORISÉE — ET REJOUABLE APRÈS UN ÉCHEC ────────────────────
 *
 * `assureConnexion()` rend toujours la MÊME promesse tant qu'elle tient : cinq flux qui
 * s'abonnent en même temps ne déclenchent pas cinq connexions. Un échec, lui, efface la
 * mémoire — sinon activer le fournisseur dans la console n'aurait aucun effet sans
 * recharger la page.
 */

import {
  connectAuthEmulator,
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  type Auth,
  type User,
} from 'firebase/auth'
import { useSyncExternalStore } from 'react'
import { appFirebase, emulateurAuth, projetFirebase } from './firebase'

/** L'état de la connexion, tel qu'un écran doit le peindre. */
export type EtatAuth =
  | { etat: 'absente' }
  | { etat: 'connexion' }
  | { etat: 'connectee'; uid: string; admin: boolean }
  | { etat: 'echec'; code: string; message: string }

let etat: EtatAuth = { etat: 'absente' }
let promesse: Promise<string> | null = null
const abonnes = new Set<() => void>()

function pose(e: EtatAuth) {
  etat = e
  for (const a of abonnes) a()
}

let instance: Auth | null = null

function auth(): Auth {
  if (!instance) {
    instance = getAuth(appFirebase())
    const emu = emulateurAuth()
    if (emu) {
      // `warnings: false` : le bandeau orange que le SDK injecte dans la page masquerait
      // justement les écrans qu'on vient vérifier. L'en-tête du site dit déjà, en toutes
      // lettres, qu'on lit un émulateur — c'est le même avertissement, mieux placé.
      connectAuthEmulator(instance, `http://${emu}`, { disableWarnings: true })
    }
    // Deux onglets, un rechargement : le SDK restaure la session anonyme tout seul. On
    // écoute pour que l'état de l'écran suive, y compris une déconnexion provoquée
    // ailleurs — sans ça, l'écran annoncerait « connecté » sur un jeton mort.
    onAuthStateChanged(instance, (u) => {
      if (u) pose({ etat: 'connectee', uid: u.uid, admin: estCompteAdmin(u) })
      else if (etat.etat === 'connectee') {
        promesse = null
        pose({ etat: 'absente' })
      }
    })
  }
  return instance
}

/**
 * CE QUI A RATÉ, EN FRANÇAIS, AVEC LE CODE ET LA MARCHE À SUIVRE.
 *
 * Le premier cas est celui qu'on rencontrera vraiment le premier jour : le fournisseur
 * anonyme n'est pas activé sur le projet. Il a sa propre phrase et son propre geste.
 */
export function expliqueErreurAuth(e: unknown): { code: string; message: string } {
  const o = typeof e === 'object' && e !== null ? (e as Record<string, unknown>) : {}
  const code = typeof o.code === 'string' ? o.code : ''
  const brut = typeof o.message === 'string' ? o.message : String(e)
  const projet = projetFirebase() ?? '(projet inconnu)'

  if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
    return {
      code,
      message:
        `Le fournisseur « Anonyme » n'est pas activé sur le projet ${projet} (${code}).\n` +
        `Console Firebase → Authentication → Sign-in method → Anonyme → Activer.\n` +
        `Rien à changer côté site : la console réessaiera au prochain basculement en Live.`,
    }
  }
  if (code === 'auth/configuration-not-found') {
    return {
      code,
      message:
        `Authentication n'est pas initialisé sur le projet ${projet} (${code}).\n` +
        `Console Firebase → Authentication → « Commencer », puis active le fournisseur Anonyme.`,
    }
  }
  if (code === 'auth/network-request-failed') {
    return {
      code,
      message:
        `Le service d'authentification est injoignable (${code}). Rien n'est cassé côté ` +
        `site — repasse en Démo pour continuer à travailler, et réessaie quand le réseau revient.`,
    }
  }
  return { code: code || 'auth/inconnu', message: code ? `${code} — ${brut}` : brut }
}

/**
 * CONNECTE, OU REND LA CONNEXION DÉJÀ EN COURS. Rejette avec un message lisible.
 *
 * Tout ce qui touche Firestore en mode Live passe par là — les cinq flux de lecture comme
 * la création d'une tâche. C'est le seul endroit où `signInAnonymously` est appelé.
 */
export function assureConnexion(): Promise<string> {
  if (etat.etat === 'connectee') return Promise.resolve(etat.uid)
  if (promesse) return promesse

  pose({ etat: 'connexion' })
  promesse = signInAnonymously(auth())
    .then((c) => {
      pose({ etat: 'connectee', uid: c.user.uid, admin: estCompteAdmin(c.user) })
      return c.user.uid
    })
    .catch((e) => {
      const { code, message } = expliqueErreurAuth(e)
      pose({ etat: 'echec', code, message })
      // La mémoire s'efface : activer le fournisseur dans la console doit suffire, sans
      // recharger la page.
      promesse = null
      throw new Error(message)
    })
  return promesse
}

/** L'uid Firebase Auth du demandeur, ou `null`. Hors React. */
export const uidConnecte = (): string | null => (etat.etat === 'connectee' ? etat.uid : null)

function abonne(f: () => void): () => void {
  abonnes.add(f)
  return () => {
    abonnes.delete(f)
  }
}

const lis = () => etat

/** L'état de la connexion, dans React. */
export function useAuth(): EtatAuth {
  return useSyncExternalStore(abonne, lis, lis)
}

// ──────────────────────────────────────── le mot de passe d'administration (2026-12-17)
//
// UN COMPTE, UN MOT DE PASSE. L'adresse est FIXE et dérivée du projet — elle ne reçoit
// aucun courrier et n'en a pas besoin : Firebase ne vérifie pas l'adresse d'un compte
// e-mail/mot de passe. Seul le mot de passe se tape. Le compte se crée une fois dans la
// console Firebase (Authentication → Users → Add user), avec cette adresse.
//
// Les règles Firestore reconnaissent ce compte à son adresse ET à son fournisseur
// (`password`) : un anonyme ne peut pas s'en réclamer, et l'adresse est unique dans le
// projet, donc personne d'autre ne peut créer un compte qui la porte.

/** L'adresse du compte d'administration. `VITE_ADMIN_EMAIL` la remplace si besoin. */
export function emailAdmin(): string {
  const v = import.meta.env.VITE_ADMIN_EMAIL
  if (typeof v === 'string' && v.trim()) return v.trim()
  return `admin@${projetFirebase() ?? 'lwscout'}.firebaseapp.com`
}

function estCompteAdmin(u: User): boolean {
  return !u.isAnonymous && (u.email ?? '').toLowerCase() === emailAdmin().toLowerCase()
}

/** Le mot de passe a-t-il été donné sur ce navigateur ? */
export const estAdminMotDePasse = (e: EtatAuth): boolean => e.etat === 'connectee' && e.admin

/**
 * DÉVERROUILLE avec le mot de passe. Rend `null` si c'est bon, sinon la phrase à afficher.
 *
 * On passe directement du compte anonyme au compte d'administration, sans déconnexion
 * intermédiaire : un instant sans jeton ferait refuser (et couper) les abonnements ouverts.
 */
export async function deverrouille(motDePasse: string): Promise<string | null> {
  if (!motDePasse) return 'Tape le mot de passe.'
  try {
    await signInWithEmailAndPassword(auth(), emailAdmin(), motDePasse)
    return null
  } catch (e) {
    const code = typeof e === 'object' && e && 'code' in e ? String((e as { code: unknown }).code) : ''
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/invalid-login-credentials')
      return 'Mot de passe incorrect.'
    if (code === 'auth/user-not-found')
      return `Le compte d'administration n'existe pas encore : crée-le dans la console Firebase (Authentication → Users → Add user) avec l'adresse ${emailAdmin()}.`
    if (code === 'auth/operation-not-allowed')
      return 'Le fournisseur « E-mail/Mot de passe » n’est pas activé : console Firebase → Authentication → Sign-in method.'
    if (code === 'auth/too-many-requests') return 'Trop d’essais : réessaie dans quelques minutes.'
    return expliqueErreurAuth(e).message
  }
}

/** REVERROUILLE : on repasse en anonyme (même raison : jamais d'instant sans jeton). */
export async function reverrouille(): Promise<void> {
  promesse = null
  const c = await signInAnonymously(auth())
  pose({ etat: 'connectee', uid: c.user.uid, admin: false })
}
