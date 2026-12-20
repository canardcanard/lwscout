/**
 * Le total VS d'une ligue pour NOTRE alliance, partagé par les deux consoles : la somme des
 * semaines relevées (`cumulLigue`), sinon le total importé (`vsLigue`).
 */

import { useMemo } from 'react'
import type { SemaineVs } from '../data'
import { isoDeLigue, ligueDe, SEMAINES_PAR_LIGUE } from '../data/ligue'
import { cleAlliance, cumulLigue, type LigneLigueVs } from '../data/vs'
import { useVsLigue } from '../reglages/vsLigue'
import { useDossierLu } from '../reglages/train'

export type SourceTotal = 'releves' | 'import' | 'rien'

export function useTotalLigue(
  semaines: SemaineVs[],
  cle: string,
  ligue: number,
): { lignes: LigneLigueVs[]; releves: number; source: SourceTotal; plafonds: (number | null)[] } {
  const importe = useVsLigue(cle, ligue)
  // Le plafond de chacune des quatre semaines (Train > Vs) : `null` = pas de plafond.
  const dossier = useDossierLu(cle, ligue)
  const plafonds = useMemo(
    () => Array.from({ length: SEMAINES_PAR_LIGUE }, (_, k) => dossier.semaines[isoDeLigue(ligue, k + 1)]?.eco ?? null),
    [dossier, ligue],
  )
  const res = useMemo(() => {
    const dedans = semaines
      .filter((s) => cleAlliance(s) === cle && ligueDe(s.semaineIso)?.ligue === ligue)
      .map((s) => ({ semaine: s, rangDansLigue: ligueDe(s.semaineIso)!.semaine }))
    const calcule = cumulLigue(dedans)
    if (calcule.length > 0)
      return { lignes: calcule, releves: new Set(dedans.map((d) => d.rangDansLigue)).size, source: 'releves' as const }
    const imp: LigneLigueVs[] = Object.entries(importe.valeurs)
      .map(([uid, v]) => ({ uid, nom: importe.noms[uid] ?? uid, tag: '', semaines: [null, null, null, null], total: v, rang: 0 }))
      .sort((a, b) => b.total - a.total || a.nom.localeCompare(b.nom))
      .map((l, i) => ({ ...l, rang: i + 1 }))
    return { lignes: imp, releves: 0, source: imp.length ? ('import' as const) : ('rien' as const) }
  }, [semaines, cle, ligue, importe])
  return { ...res, plafonds }
}

/**
 * LE TOTAL DE LIGUE D'UN JOUEUR, PLAFONNÉ semaine par semaine : chaque semaine compte au
 * plus son plafond. `exact` reste la somme brute — c'est sur elle qu'on classe.
 */
export function totalPlafonne(l: LigneLigueVs, plafonds: (number | null)[]): { affiche: number; exact: number } {
  if (!l.semaines.some((v) => v !== null)) return { affiche: l.total, exact: l.total }
  const affiche = l.semaines.reduce<number>((s, v, k) => s + (v === null ? 0 : Math.min(v, plafonds[k] ?? v)), 0)
  return { affiche, exact: l.total }
}
