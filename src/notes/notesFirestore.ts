/**
 * `notes/{allianceId}` — les notes partagées des R4/R5 (2026-12-22).
 * (Contrat : `lwscout-api/firebase/SCHEMA.md` §4 undecies.)
 *
 * La LECTURE est réservée, comme l'écriture : la session se déclare (`redeclare`) avant de
 * s'abonner, sinon les règles ne savent pas qui lit.
 *
 * Chaque enregistrement est une TRANSACTION : on relit la dernière version, on y applique
 * le seul changement voulu (`fusionneNotes`), on réécrit. Deux R4 qui écrivent deux notes
 * différentes en même temps ne s'écrasent donc pas.
 */

import { useEffect, useState } from 'react'
import { doc, onSnapshot, runTransaction, serverTimestamp } from 'firebase/firestore'
import { assureConnexion, uidConnecte } from '../data/auth'
import { redeclare } from '../data/declaration'
import { firebaseConfigure, firestore } from '../data/firebase'
import { t } from '../i18n'
import { normaliseNotes, type Note } from './notes'

const COLLECTION = 'notes'

export interface NotesAlliance {
  statut: 'chargement' | 'pret' | 'refus' | 'erreur'
  liste: Note[]
}

const code = (e: unknown): string =>
  typeof e === 'object' && e && 'code' in e ? String((e as { code: unknown }).code) : ''

/** Les notes d'une alliance, tenues à jour. `''` = aucune alliance. */
export function useNotesAlliance(allianceId: string): NotesAlliance {
  const [etat, setEtat] = useState<NotesAlliance>({ statut: 'chargement', liste: [] })
  useEffect(() => {
    if (!allianceId || !firebaseConfigure()) {
      setEtat({ statut: 'pret', liste: [] })
      return
    }
    let fin = false
    let desabonne: (() => void) | null = null
    setEtat({ statut: 'chargement', liste: [] })
    assureConnexion()
      .then(() => redeclare(allianceId))
      .then(() => {
        if (fin) return
        desabonne = onSnapshot(
          doc(firestore(), COLLECTION, allianceId),
          (snap) => setEtat({ statut: 'pret', liste: normaliseNotes(snap.data()?.liste) }),
          (e) => setEtat({ statut: code(e) === 'permission-denied' ? 'refus' : 'erreur', liste: [] }),
        )
      })
      .catch(() => !fin && setEtat({ statut: 'erreur', liste: [] }))
    return () => {
      fin = true
      desabonne?.()
    }
  }, [allianceId])
  return etat
}

/**
 * Applique `change` à la DERNIÈRE version des notes et l'enregistre. Rend `null` si c'est
 * bon, sinon la phrase à afficher.
 */
export async function modifieNotes(allianceId: string, change: (liste: Note[]) => Note[]): Promise<string | null> {
  try {
    await assureConnexion()
    await redeclare(allianceId)
    const ref = doc(firestore(), COLLECTION, allianceId)
    await runTransaction(firestore(), async (tx) => {
      const snap = await tx.get(ref)
      const liste = change(normaliseNotes(snap.data()?.liste))
      tx.set(ref, { allianceId, liste, majAt: serverTimestamp(), majPar: uidConnecte() })
    })
    return null
  } catch (e) {
    const c = code(e)
    return c === 'permission-denied' ? t('notes.refus') : t('acces.echec-enregistrement', { code: c || String(e) })
  }
}
