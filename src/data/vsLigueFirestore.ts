/**
 * LE TOTAL VS D'UNE LIGUE, IMPORTÉ — la collection `vsLigue`, un document par alliance et
 * par ligue (contrat : `lwscout-api/firebase/SCHEMA.md` §4 octies).
 *
 * Demande d'Anthony du 2026-12-18 : « importer la semaine 39 de TsWs — colonne B : pseudos,
 * colonne G : points de la ligue ». Une ligue jouée avant LWScout n'a pas de relevé jour par
 * jour : seul le total des quatre semaines est connu. Il ne passe donc pas par `vs` (qui
 * exige six jours) mais par ce dossier, que l'attribution des trains lit QUAND LA LIGUE N'A
 * AUCUNE SEMAINE VS (`useClassements`).
 *
 * Écrit depuis le PC par `interceptor/importer_ligue_csv.py` (clé de service) ; le site ne
 * fait que LIRE, une fois par visite.
 */

import { doc, getDoc } from 'firebase/firestore'
import { assureConnexion } from './auth'
import { firestore } from './firebase'
import { idDossier } from './trainFirestore'

export const COLLECTION_VS_LIGUE = 'vsLigue'

export interface DossierVsLigue {
  /** uid → points de la ligue. */
  valeurs: Record<string, number>
  /** uid → nom au moment de l'import. */
  noms: Record<string, string>
  /** ms ; `null` = jamais importé. */
  importeAt: number | null
}

export const dossierVsLigueVide = (): DossierVsLigue => ({ valeurs: {}, noms: {}, importeAt: null })

/** Même identifiant que `train` et `t1` : `<alliance>_S<ligue>`. */
export const idVsLigue = idDossier

const estObjet = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** Un document → un dossier. Ce qui est illisible est ignoré, jamais une exception. */
export function enDossierVsLigue(d: Record<string, unknown>): DossierVsLigue {
  const out = dossierVsLigueVide()
  if (estObjet(d.valeurs))
    for (const [uid, v] of Object.entries(d.valeurs))
      if (typeof v === 'number' && Number.isFinite(v)) out.valeurs[uid] = v
  if (estObjet(d.noms))
    for (const [uid, v] of Object.entries(d.noms)) if (typeof v === 'string') out.noms[uid] = v
  const ts = d.importeAt as { toMillis?: () => number } | undefined
  out.importeAt = typeof ts?.toMillis === 'function' ? ts.toMillis() : null
  return out
}

/** Lit le dossier. `null` = jamais importé. L'erreur remonte telle quelle. */
export async function lisVsLigue(alliance: string, ligue: number): Promise<DossierVsLigue | null> {
  await assureConnexion()
  const snap = await getDoc(doc(firestore(), COLLECTION_VS_LIGUE, idVsLigue(alliance, ligue)))
  return snap.exists() ? enDossierVsLigue(snap.data()) : null
}
