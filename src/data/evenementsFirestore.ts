/**
 * `evenements/{allianceId}` — la lecture tenue à jour et l'enregistrement de l'agenda.
 * (Contrat : `lwscout-api/firebase/SCHEMA.md` §4 decies.)
 *
 * Un enregistrement = la liste entière, en une écriture, sur un bouton « Enregistrer » ou
 * « Supprimer » : jamais une écriture par case cochée. Un refus des règles se dit en clair.
 */

import { useEffect, useState } from 'react'
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore'
import { assureConnexion, uidConnecte } from './auth'
import { redeclare } from './declaration'
import { firebaseConfigure, firestore } from './firebase'
import { normalise, type Evenement } from './evenements'
import { t } from '../i18n'

const COLLECTION = 'evenements'

export interface Agenda {
  statut: 'chargement' | 'pret' | 'erreur'
  liste: Evenement[]
  majAt: number | null
}

const VIDE: Agenda = { statut: 'pret', liste: [], majAt: null }

/** L'agenda d'une alliance, tenu à jour. `''` = aucune alliance (agenda vide). */
export function useAgenda(allianceId: string): Agenda {
  const [etat, setEtat] = useState<Agenda>({ statut: 'chargement', liste: [], majAt: null })
  useEffect(() => {
    if (!allianceId || !firebaseConfigure()) {
      setEtat(VIDE)
      return
    }
    let fin = false
    let desabonne: (() => void) | null = null
    setEtat({ statut: 'chargement', liste: [], majAt: null })
    assureConnexion()
      .then(() => {
        if (fin) return
        desabonne = onSnapshot(
          doc(firestore(), COLLECTION, allianceId),
          (snap) => {
            const d = snap.data() ?? {}
            const m = d.majAt as { toMillis?: () => number } | undefined
            setEtat({ statut: 'pret', liste: normalise(d.liste), majAt: m?.toMillis ? m.toMillis() : null })
          },
          () => setEtat({ statut: 'erreur', liste: [], majAt: null }),
        )
      })
      .catch(() => !fin && setEtat({ statut: 'erreur', liste: [], majAt: null }))
    return () => {
      fin = true
      desabonne?.()
    }
  }, [allianceId])
  return etat
}

/** Enregistre la liste entière. Rend `null` si c'est bon, sinon la phrase à afficher. */
export async function enregistreAgenda(allianceId: string, liste: Evenement[]): Promise<string | null> {
  try {
    await assureConnexion()
    await redeclare(allianceId)
    await setDoc(doc(firestore(), COLLECTION, allianceId), {
      allianceId,
      liste,
      majAt: serverTimestamp(),
      majPar: uidConnecte(),
    })
    return null
  } catch (e) {
    const code = typeof e === 'object' && e && 'code' in e ? String((e as { code: unknown }).code) : ''
    return code === 'permission-denied'
      ? t('evenements.refus')
      : t('acces.echec-enregistrement', { code: code || String(e) })
  }
}
