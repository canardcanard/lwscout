/**
 * LE T1 DES MEMBRES — la collection `t1`, un document par alliance et par ligue
 * (contrat : `lwscout-api/firebase/SCHEMA.md` §4 septies).
 *
 * Demande d'Anthony du 2026-12-16 : le T1 s'importe depuis la page Puissance, et l'import
 * part dans Firestore. La page Train n'en fait plus qu'un report.
 *
 * ── UNE ÉCRITURE PAR IMPORT ─────────────────────────────────────────────────────────
 *
 * Un import est un geste délibéré (choisir un fichier), pas une saisie case par case : il
 * écrit le dossier entier de la ligue en UNE écriture, déjà fusionné avec ce qui était
 * enregistré (un joueur absent du fichier garde sa valeur). « Effacer » écrit un dossier
 * vide plutôt que de supprimer : la suppression reste un geste d'administrateur.
 *
 * Comme `trainFirestore.ts` et `fileAttente.ts`, ce module ÉCRIT ; `sourceFirestore.ts`
 * reste en lecture seule.
 */

import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { assureConnexion } from "./auth";
import { firestore } from "./firebase";
import { idDossier } from "./trainFirestore";

export const COLLECTION_T1 = "t1";

/** Les T1 d'une alliance pour une ligue. */
export interface DossierT1 {
  /** uid → T1. */
  valeurs: Record<string, number>;
  /** uid → nom au moment de l'import, pour nommer un joueur parti depuis. */
  noms: Record<string, string>;
  /** ms ; `null` = jamais importé. */
  importeAt: number | null;
}

export const dossierT1Vide = (): DossierT1 => ({
  valeurs: {},
  noms: {},
  importeAt: null,
});

/** Même identifiant que le dossier `train` de la même ligue : `<alliance>_S<ligue>`. */
export const idT1 = idDossier;

const estObjet = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Un document `t1` → un dossier. Ce qui est illisible est ignoré, jamais une exception. */
export function enDossierT1(d: Record<string, unknown>): DossierT1 {
  const out = dossierT1Vide();
  if (estObjet(d.valeurs))
    for (const [uid, v] of Object.entries(d.valeurs))
      if (typeof v === "number" && Number.isFinite(v)) out.valeurs[uid] = v;
  if (estObjet(d.noms))
    for (const [uid, v] of Object.entries(d.noms))
      if (typeof v === "string") out.noms[uid] = v;
  const ts = d.importeAt as { toMillis?: () => number } | undefined;
  out.importeAt = typeof ts?.toMillis === "function" ? ts.toMillis() : null;
  return out;
}

/** L'import FUSIONNE : un joueur absent du fichier (ou laissé vide) garde sa valeur. */
export function fusionneT1(
  actuel: DossierT1,
  valeurs: Record<string, number>,
  noms: Record<string, string>,
): DossierT1 {
  return {
    valeurs: { ...actuel.valeurs, ...valeurs },
    noms: { ...actuel.noms, ...noms },
    importeAt: actuel.importeAt,
  };
}

/** Le corps écrit — sans l'horodatage serveur ni la signature. */
export const corpsT1 = (alliance: string, ligue: number, d: DossierT1) => ({
  alliance,
  ligue,
  valeurs: d.valeurs,
  noms: d.noms,
});

/** Lit le dossier enregistré. `null` = jamais importé. L'erreur remonte telle quelle. */
export async function lisT1(
  alliance: string,
  ligue: number,
): Promise<DossierT1 | null> {
  await assureConnexion();
  const snap = await getDoc(
    doc(firestore(), COLLECTION_T1, idT1(alliance, ligue)),
  );
  return snap.exists() ? enDossierT1(snap.data()) : null;
}

/** Écrit le dossier entier en UNE écriture. */
export async function enregistreT1(
  alliance: string,
  ligue: number,
  d: DossierT1,
): Promise<void> {
  const uid = await assureConnexion();
  await setDoc(doc(firestore(), COLLECTION_T1, idT1(alliance, ligue)), {
    ...corpsT1(alliance, ligue, d),
    importeAt: serverTimestamp(),
    importePar: uid,
  });
}
