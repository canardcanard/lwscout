/**
 * LA SAUVEGARDE DE LA PAGE TRAIN — la collection `train`, un document par alliance et par
 * ligue (contrat : `lwscout-api/firebase/SCHEMA.md` §4 sexies).
 *
 * Le T1 n'y vit plus depuis le 2026-12-16 : il a sa collection, `t1` (`t1Firestore.ts`).
 *
 * ── POURQUOI UN BOUTON, ET PAS UNE SAUVEGARDE À LA VOLÉE ─────────────────────────────
 *
 * Demande d'Anthony du 2026-12-16 : cocher dix dérogations ne doit pas coûter dix
 * écritures. Les saisies vivent dans le navigateur (`reglages/train.ts`) comme un
 * BROUILLON ; le bouton « Enregistrer » écrit le dossier entier de la ligue en UNE
 * écriture. À l'ouverture d'une ligue, le document est lu UNE fois (`getDoc`, pas
 * d'abonnement) : deux lectures par visite, pas une par seconde.
 *
 * Comme `fileAttente.ts`, ce module est un des deux seuls endroits du site qui écrivent.
 * `sourceFirestore.ts` reste en lecture seule, et sa liste d'imports en est la preuve.
 */

import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { assureConnexion } from './auth'
import { firestore } from './firebase'
import {
  JOURS_OBJECTIF,
  MODES_JOUR,
  reglageVide,
  type LigneTrainVs,
  type ModeJour,
  type ReglageSemaine,
} from './train'
import { VS_JOURS } from './vs'
import { enParametrage, type ParametrageTrains } from './flotte'

export const COLLECTION_TRAIN = 'train'

/** Ce qu'on enregistre pour une alliance et une ligue. */
export interface DossierLigue {
  /** Lundi → vendredi. */
  objectifs: (number | null)[]
  /** Par semaine ISO de la ligue. */
  semaines: Record<string, ReglageSemaine>
  /** La flotte de trains de la ligue SUIVANTE (`flotte.ts`). Absent d'un vieux brouillon. */
  trains?: ParametrageTrains
  /** Les uid décochés dans l'onglet « Membres » : hors de la flotte. Absent d'un vieux brouillon. */
  ineligibles?: string[]
}

/** 300 au plus, comme les règles (`firestore.rules`, bloc `train`). */
export const INELIGIBLES_MAX = 300

/** Les résultats calculés, figés au moment de l'enregistrement — pour qui les relira. */
export type ResultatsLigue = Record<
  string,
  Record<string, { nom: string; jours: (number | null)[]; total: number }>
>

export function resultatsDe(parSemaine: Record<string, LigneTrainVs[]>): ResultatsLigue {
  const out: ResultatsLigue = {}
  for (const [iso, lignes] of Object.entries(parSemaine)) {
    out[iso] = Object.fromEntries(
      lignes.map((l) => [
        l.uid,
        { nom: l.nom, jours: l.jours.map((c) => c.retenu), total: l.total },
      ]),
    )
  }
  return out
}

/**
 * L'ID DU DOCUMENT : `<alliance>_S<ligue>`. L'alliance est son `allianceId` ; une alliance
 * connue seulement par son nom (`nom:EHPAD WRGS`) est réduite à `[a-z0-9-]`, préfixée
 * `nom-` pour ne jamais se confondre avec un identifiant.
 */
export function idDossier(alliance: string, ligue: number): string {
  const base = alliance.startsWith('nom:')
    ? 'nom-' +
      alliance
        .slice(4)
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
    : alliance.replace(/[^A-Za-z0-9-]/g, '-')
  return `${base.slice(0, 64) || 'alliance'}_S${ligue}`
}

// ──────────────────────────────────────────────── lecture défensive d'un document

const estObjet = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const nombreOuNull = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null
const MODES = new Set(MODES_JOUR.map((m) => m.cle))

function enReglage(v: unknown): ReglageSemaine {
  const r = reglageVide()
  if (!estObjet(v)) return r
  r.eco = nombreOuNull(v.eco)
  const modes = v.modes
  if (Array.isArray(modes)) {
    r.modes = Array.from({ length: VS_JOURS }, (_, i) =>
      MODES.has(modes[i] as ModeJour) ? (modes[i] as ModeJour) : 'normal',
    )
  }
  if (estObjet(v.derogations)) {
    for (const [uid, cases] of Object.entries(v.derogations)) {
      if (Array.isArray(cases))
        r.derogations[uid] = Array.from({ length: VS_JOURS }, (_, i) => cases[i] === true)
    }
  }
  return r
}

/** Un document `train` → un dossier. Ce qui est illisible retombe sur le défaut, jamais sur une exception. */
export function enDossier(d: Record<string, unknown>): {
  dossier: DossierLigue
  enregistreAt: number | null
} {
  const ts = d.enregistreAt as { toMillis?: () => number } | undefined
  const semaines: Record<string, ReglageSemaine> = {}
  if (estObjet(d.semaines))
    for (const [iso, r] of Object.entries(d.semaines)) semaines[iso] = enReglage(r)
  return {
    dossier: {
      objectifs: Array.from({ length: JOURS_OBJECTIF }, (_, i) =>
        Array.isArray(d.objectifs) ? nombreOuNull(d.objectifs[i]) : null,
      ),
      semaines,
      trains: enParametrage(d.trains),
      ineligibles: Array.isArray(d.ineligibles)
        ? [...new Set(d.ineligibles.filter((u): u is string => typeof u === 'string'))].slice(
            0,
            INELIGIBLES_MAX,
          )
        : [],
    },
    enregistreAt: typeof ts?.toMillis === 'function' ? ts.toMillis() : null,
  }
}

/** Le corps écrit — sans l'horodatage serveur ni la signature, ajoutés au moment d'écrire. */
export function corpsDossier(
  alliance: string,
  ligue: number,
  d: DossierLigue,
  resultats: ResultatsLigue,
) {
  return {
    alliance,
    ligue,
    objectifs: d.objectifs.slice(0, JOURS_OBJECTIF),
    semaines: d.semaines,
    trains: d.trains ?? enParametrage(null),
    ineligibles: (d.ineligibles ?? []).slice(0, INELIGIBLES_MAX),
    resultats,
  }
}

// ──────────────────────────────────────────────────────────────── les deux gestes

/** Lit le dossier enregistré. `null` = jamais enregistré. L'erreur remonte telle quelle. */
export async function lisDossier(
  alliance: string,
  ligue: number,
): Promise<{ dossier: DossierLigue; enregistreAt: number | null } | null> {
  await assureConnexion()
  const snap = await getDoc(doc(firestore(), COLLECTION_TRAIN, idDossier(alliance, ligue)))
  return snap.exists() ? enDossier(snap.data()) : null
}

/** Écrit le dossier entier en UNE écriture. */
export async function enregistreDossier(
  alliance: string,
  ligue: number,
  d: DossierLigue,
  resultats: ResultatsLigue,
): Promise<void> {
  const uid = await assureConnexion()
  await setDoc(doc(firestore(), COLLECTION_TRAIN, idDossier(alliance, ligue)), {
    ...corpsDossier(alliance, ligue, d, resultats),
    enregistreAt: serverTimestamp(),
    enregistrePar: uid,
  })
}
