/**
 * LA DÉCLARATION `acces/{authUid}` — l'UID de joueur que cette session annonce aux règles.
 *
 * Les règles relisent ce document à chaque écriture d'administration (train, t1,
 * dérogations). Le fournisseur d'accès la pose dès qu'il connaît l'UID ; mais si cette
 * première pose a échoué (règles pas encore déployées, réseau), rien ne la refaisait
 * avant un rechargement. `redeclare()` la réécrit et ATTEND la réponse : chaque écriture
 * d'administration l'appelle juste avant de partir, donc la déclaration lue par les
 * règles est toujours celle de l'instant.
 */
import { doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { firestore } from './firebase'

interface Declaration {
  authUid: string
  uid: string
  dons: string
}

let courante: Declaration | null = null
/**
 * Vue combinée (plusieurs UID, 2026-12-20) : l'UID qui administre chaque alliance. Les règles
 * ne lisent qu'UN UID par session : avant d'écrire pour une alliance, on se déclare avec le
 * sien. Vide pour le super-utilisateur, qui écrit partout sous son propre UID.
 */
let parAlliance: Record<string, { uid: string; dons: string }> = {}

/** Mémorise la déclaration de la session et la pose. Un échec n'est jamais fatal. */
export function declare(
  d: Declaration | null,
  alliances: Record<string, { uid: string; dons: string }> = {},
): Promise<void> {
  courante = d
  parAlliance = d ? alliances : {}
  return redeclare()
}

/**
 * Réécrit la déclaration et attend la réponse. Avec `alliance`, elle porte l'UID qui
 * administre cette alliance, s'il y en a un ; sinon la déclaration courante.
 */
export async function redeclare(alliance?: string): Promise<void> {
  const base = courante
  if (!base) return
  const pour = alliance ? parAlliance[alliance] : undefined
  const d = pour ? { ...base, ...pour } : base
  if (!d) return
  try {
    await setDoc(doc(firestore(), 'acces', d.authUid), {
      uid: d.uid,
      dons: d.dons,
      at: serverTimestamp(),
    })
  } catch {
    /* refusée : l'écriture qui suit le dira, avec son propre message */
  }
}
