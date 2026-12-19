/**
 * Le total VS d'une ligue pour NOTRE alliance, partagé par les deux consoles : la somme des
 * semaines relevées (`cumulLigue`), sinon le total importé (`vsLigue`).
 */

import { useMemo } from 'react'
import type { SemaineVs } from '../data'
import { ligueDe } from '../data/ligue'
import { cleAlliance, cumulLigue, type LigneLigueVs } from '../data/vs'
import { useVsLigue } from '../reglages/vsLigue'

export type SourceTotal = 'releves' | 'import' | 'rien'

export function useTotalLigue(
  semaines: SemaineVs[],
  cle: string,
  ligue: number,
): { lignes: LigneLigueVs[]; releves: number; source: SourceTotal } {
  const importe = useVsLigue(cle, ligue)
  return useMemo(() => {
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
}
