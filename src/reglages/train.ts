/**
 * LES SAISIES DE LA PAGE TRAIN — objectifs, économie, modes du jour, dérogations, T1.
 *
 * ── OÙ ELLES VIVENT, ET POURQUOI LÀ ──────────────────────────────────────────────────
 *
 * Dans le `localStorage` du navigateur, comme le choix d'alliance (`allianceVs.ts`) : le
 * site lit Firestore mais n'y écrit pas, et les règles n'ont aucune collection pour ces
 * réglages. Conséquence à connaître : **ce qui est saisi ici ne se voit que sur ce
 * navigateur**. Le jour où ces réglages doivent être partagés, ils iront dans Firestore
 * (règles d'abord, site ensuite) ; le format ci-dessous est fait pour être recopié tel quel.
 *
 * Un stockage refusé ne lève jamais : les saisies valent alors pour la session.
 *
 * Les clés sont celles des données : l'alliance par sa clé (`allianceId`), la semaine par
 * son ISO (`2026-W51`), la ligue par son numéro (`40`), le joueur par son uid.
 */

import { useSyncExternalStore } from 'react'
import { OBJECTIFS_DEFAUT, reglageVide, type ModeJour, type ReglageSemaine } from '../data/train'

const CLE = 'lwscout.train.v1'

export interface ImportT1Memorise {
  valeurs: Record<string, number>
  /** Le nom au moment de l'import, pour relire un uid devenu inconnu. */
  noms: Record<string, string>
  importeAt: number
}

interface Etat {
  objectifs: Record<string, (number | null)[]>
  semaines: Record<string, ReglageSemaine>
  t1: Record<string, ImportT1Memorise>
}

const vide = (): Etat => ({ objectifs: {}, semaines: {}, t1: {} })

function lis(): Etat {
  try {
    const brut = window.localStorage.getItem(CLE)
    if (!brut) return vide()
    const e = JSON.parse(brut) as Partial<Etat>
    return { objectifs: e.objectifs ?? {}, semaines: e.semaines ?? {}, t1: e.t1 ?? {} }
  } catch {
    return vide()
  }
}

let etat: Etat = typeof window === 'undefined' ? vide() : lis()
const abonnes = new Set<() => void>()

function publie(suivant: Etat) {
  etat = suivant
  try {
    window.localStorage.setItem(CLE, JSON.stringify(etat))
  } catch {
    /* navigation privée stricte : la saisie vaut pour la session */
  }
  for (const f of abonnes) f()
}

const abonne = (f: () => void) => {
  abonnes.add(f)
  // Deux onglets ouverts sur le site restent d'accord.
  const surStockage = (e: StorageEvent) => {
    if (e.key === CLE) {
      etat = lis()
      f()
    }
  }
  window.addEventListener('storage', surStockage)
  return () => {
    abonnes.delete(f)
    window.removeEventListener('storage', surStockage)
  }
}

const useEtat = (): Etat => useSyncExternalStore(abonne, () => etat)

const cleSemaine = (alliance: string, iso: string) => `${alliance}|${iso}`
const cleLigue = (alliance: string, ligue: number) => `${alliance}|${ligue}`

// ──────────────────────────────────────────────────────────────── objectifs

export function useObjectifs(alliance: string): (number | null)[] {
  return useEtat().objectifs[alliance] ?? OBJECTIFS_DEFAUT
}

export function fixeObjectif(alliance: string, jour: number, valeur: number | null) {
  const actuels = [...(etat.objectifs[alliance] ?? OBJECTIFS_DEFAUT)]
  actuels[jour] = valeur
  publie({ ...etat, objectifs: { ...etat.objectifs, [alliance]: actuels } })
}

// ──────────────────────────────────────────────────────────────── la semaine

export function useReglageSemaine(alliance: string, iso: string): ReglageSemaine {
  return useEtat().semaines[cleSemaine(alliance, iso)] ?? REGLAGE_VIDE
}
const REGLAGE_VIDE = reglageVide()

function modifieSemaine(alliance: string, iso: string, f: (r: ReglageSemaine) => ReglageSemaine) {
  const k = cleSemaine(alliance, iso)
  const actuel = etat.semaines[k] ?? reglageVide()
  publie({ ...etat, semaines: { ...etat.semaines, [k]: f(actuel) } })
}

export const fixeEco = (alliance: string, iso: string, eco: number | null) =>
  modifieSemaine(alliance, iso, (r) => ({ ...r, eco }))

export const fixeMode = (alliance: string, iso: string, jour: number, mode: ModeJour) =>
  modifieSemaine(alliance, iso, (r) => {
    const modes = [...r.modes]
    modes[jour] = mode
    return { ...r, modes }
  })

export const basculeDerogation = (alliance: string, iso: string, uid: string, jour: number) =>
  modifieSemaine(alliance, iso, (r) => {
    const cases = [...(r.derogations[uid] ?? Array(6).fill(false))]
    cases[jour] = !cases[jour]
    return { ...r, derogations: { ...r.derogations, [uid]: cases } }
  })

// ──────────────────────────────────────────────────────────────── T1

export function useT1(alliance: string, ligue: number): ImportT1Memorise | null {
  return useEtat().t1[cleLigue(alliance, ligue)] ?? null
}

/** L'import FUSIONNE : un joueur absent du fichier (ou laissé vide) garde sa valeur. */
export function importeT1(
  alliance: string,
  ligue: number,
  valeurs: Record<string, number>,
  noms: Record<string, string>,
) {
  const k = cleLigue(alliance, ligue)
  const avant = etat.t1[k]
  publie({
    ...etat,
    t1: {
      ...etat.t1,
      [k]: {
        valeurs: { ...(avant?.valeurs ?? {}), ...valeurs },
        noms: { ...(avant?.noms ?? {}), ...noms },
        importeAt: Date.now(),
      },
    },
  })
}

export function effaceT1(alliance: string, ligue: number) {
  const t1 = { ...etat.t1 }
  delete t1[cleLigue(alliance, ligue)]
  publie({ ...etat, t1 })
}
