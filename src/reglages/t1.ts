/**
 * LE T1 D'UNE LIGUE, DANS REACT — lu une fois par visite dans Firestore, écrit à l'import.
 *
 * Contrairement au brouillon de la page Train, il n'y a rien à « enregistrer » ici : un
 * import est déjà un geste explicite, il part tout de suite (une écriture). Le dernier
 * dossier lu est gardé en mémoire pour la visite, et la page Train le relit de là.
 *
 * ── LES T1 IMPORTÉS AVANT LE DÉPLACEMENT ────────────────────────────────────────────
 *
 * Jusqu'au 2026-12-16, le T1 vivait dans le brouillon `train` de ce navigateur
 * (`lwscout.train.v2`). `t1Local()` les retrouve pour que la page Puissance propose de les
 * envoyer, au lieu de les laisser se perdre en silence.
 */

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { projetFirebase } from "../data/firebase";
import { expliqueErreur } from "../data/sourceFirestore";
import {
  dossierT1Vide,
  enregistreT1,
  fusionneT1,
  lisT1,
  type DossierT1,
} from "../data/t1Firestore";

export type EtatT1 =
  | { etat: "lecture" }
  | { etat: "pret" }
  | { etat: "ecriture" }
  | { etat: "erreur"; message: string };

interface Entree {
  dossier: DossierT1;
  /** Vrai dès qu'un dossier a été lu ou écrit avec succès. */
  lu: boolean;
  statut: EtatT1;
}

let etat: Record<string, Entree> = {};
const abonnes = new Set<() => void>();
const enCours = new Set<string>();

const cleDe = (alliance: string, ligue: number) => `${alliance}|${ligue}`;
const ENTREE_VIDE: Entree = {
  dossier: dossierT1Vide(),
  lu: false,
  statut: { etat: "lecture" },
};

function pose(k: string, e: Partial<Entree>) {
  etat = { ...etat, [k]: { ...(etat[k] ?? ENTREE_VIDE), ...e } };
  for (const f of abonnes) f();
}

const abonne = (f: () => void) => {
  abonnes.add(f);
  return () => {
    abonnes.delete(f);
  };
};

function refus(err: unknown, geste: "lecture" | "ecriture"): string {
  const code = (err as { code?: string } | null)?.code ?? "";
  if (code.endsWith("permission-denied")) {
    return (
      `${geste === "lecture" ? "Lecture" : "Enregistrement"} du T1 refusé par les règles ` +
      `Firestore (${code}) sur ${projetFirebase() ?? "(projet inconnu)"} : la collection ` +
      "`t1` n’est pas autorisée par les règles déployées."
    );
  }
  return `${geste === "lecture" ? "Lecture" : "Enregistrement"} du T1 impossible — ${expliqueErreur(err)}`;
}

function charge(alliance: string, ligue: number) {
  const k = cleDe(alliance, ligue);
  if (enCours.has(k) || etat[k]?.lu) return;
  enCours.add(k);
  pose(k, { statut: { etat: "lecture" } });
  lisT1(alliance, ligue)
    .then((d) =>
      pose(k, {
        dossier: d ?? dossierT1Vide(),
        lu: true,
        statut: { etat: "pret" },
      }),
    )
    .catch((err) =>
      pose(k, { statut: { etat: "erreur", message: refus(err, "lecture") } }),
    )
    .finally(() => enCours.delete(k));
}

/** Écrit `suivant` ; l'écran ne change qu'une fois l'écriture acceptée. */
async function ecris(
  alliance: string,
  ligue: number,
  suivant: DossierT1,
): Promise<boolean> {
  const k = cleDe(alliance, ligue);
  pose(k, { statut: { etat: "ecriture" } });
  try {
    await enregistreT1(alliance, ligue, suivant);
    pose(k, {
      dossier: { ...suivant, importeAt: Date.now() },
      lu: true,
      statut: { etat: "pret" },
    });
    return true;
  } catch (err) {
    pose(k, { statut: { etat: "erreur", message: refus(err, "ecriture") } });
    return false;
  }
}

/**
 * Le T1 d'une alliance pour une ligue, et les deux gestes. `importe` refuse d'écrire tant
 * que le dossier enregistré n'a pas été lu : fusionner sur un dossier inconnu écraserait
 * les valeurs d'un autre import.
 */
export function useT1(alliance: string, ligue: number) {
  const k = cleDe(alliance, ligue);
  const e = useSyncExternalStore(abonne, () => etat[k]) ?? ENTREE_VIDE;

  useEffect(() => {
    if (alliance && ligue) charge(alliance, ligue);
  }, [alliance, ligue]);

  const importe = useCallback(
    async (valeurs: Record<string, number>, noms: Record<string, string>) => {
      const actuel = etat[k];
      if (!actuel?.lu) return false;
      return ecris(alliance, ligue, fusionneT1(actuel.dossier, valeurs, noms));
    },
    [alliance, ligue, k],
  );

  const efface = useCallback(async () => {
    if (!etat[k]?.lu) return false;
    return ecris(alliance, ligue, dossierT1Vide());
  }, [alliance, ligue, k]);

  const relis = useCallback(() => {
    pose(k, { lu: false });
    charge(alliance, ligue);
  }, [alliance, ligue, k]);

  return {
    dossier: e.dossier,
    lu: e.lu,
    statut: e.statut,
    importe,
    efface,
    relis,
  };
}

// ──────────────────────────────────────────── les T1 restés dans l'ancien brouillon

const CLE_TRAIN = "lwscout.train.v2";

/** Les T1 gardés dans le brouillon `train` de ce navigateur avant le déplacement. */
export function t1Local(alliance: string, ligue: number): DossierT1 | null {
  try {
    if (migres().includes(cleDe(alliance, ligue))) return null;
    const brut = window.localStorage.getItem(CLE_TRAIN);
    const e = brut
      ? JSON.parse(brut)?.[cleDe(alliance, ligue)]?.brouillon
      : null;
    const valeurs: Record<string, number> = {};
    for (const [uid, v] of Object.entries(
      (e?.t1 ?? {}) as Record<string, unknown>,
    ))
      if (typeof v === "number" && Number.isFinite(v)) valeurs[uid] = v;
    if (Object.keys(valeurs).length === 0) return null;
    const noms: Record<string, string> = {};
    for (const [uid, v] of Object.entries(
      (e?.t1Noms ?? {}) as Record<string, unknown>,
    ))
      if (typeof v === "string") noms[uid] = v;
    return { valeurs, noms, importeAt: null };
  } catch {
    return null;
  }
}

const CLE_MIGRES = "lwscout.t1.migres";

function migres(): string[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(CLE_MIGRES) ?? "[]");
    return Array.isArray(v)
      ? v.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

/**
 * Note que les T1 de l'ancien brouillon ont été envoyés (ou écartés) : la proposition ne
 * revient plus. On ne touche pas au brouillon `train` lui-même, qui est réécrit par son
 * propre magasin.
 */
export function oublieT1Local(alliance: string, ligue: number) {
  try {
    const k = cleDe(alliance, ligue);
    window.localStorage.setItem(
      CLE_MIGRES,
      JSON.stringify([...new Set([...migres(), k])]),
    );
  } catch {
    /* rien à faire : au pire la proposition reviendra */
  }
}
