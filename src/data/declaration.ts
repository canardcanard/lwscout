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

/** Mémorise la déclaration de la session et la pose. Un échec n'est jamais fatal. */
export function declare(d: Declaration | null): Promise<void> {
  courante = d
  return redeclare()
}

/** Réécrit la déclaration courante, s'il y en a une, et attend la réponse. */
export async function redeclare(): Promise<void> {
  const d = courante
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
