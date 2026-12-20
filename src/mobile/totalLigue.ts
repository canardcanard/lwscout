/**
 * Le total VS d'une ligue pour NOTRE alliance, partagé par les deux consoles : la somme des
 * semaines relevées (`cumulLigue`), sinon le total importé (`vsLigue`).
 */

import { useMemo } from 'react'
import type { SemaineVs } from '../data'
import { isoDeLigue, ligueDe } from '../data/ligue'
import { cleAlliance, cumulLigue, type LigneLigueVs } from '../data/vs'
import { useVsLigue } from '../reglages/vsLigue'
import { REGLAGE_VIDE, useDossierLu } from '../reglages/train'
import { compteSemaine } from '../data/compte'

export type SourceTotal = 'releves' | 'import' | 'rien'

/**
 * Une ligne du total de ligue avec ses points COMPTÉS : chaque semaine passe par les règles
 * de Train (blocage Éco du jour, économie de la semaine). `semaines` / `total` restent les
 * points réels du jeu. Le classement (`rang`) se fait sur `compte`.
 */
export type LigneLigueCompte = LigneLigueVs & { comptes: (number | null)[]; compte: number }

export function useTotalLigue(
  semaines: SemaineVs[],
  cle: string,
  ligue: number,
): { lignes: LigneLigueCompte[]; releves: number; source: SourceTotal } {
  const importe = useVsLigue(cle, ligue)
  // Le réglage de chacune des quatre semaines (Train > Vs).
  const dossier = useDossierLu(cle, ligue)
  const res = useMemo(() => {
    const dedans = semaines
      .filter((s) => cleAlliance(s) === cle && ligueDe(s.semaineIso)?.ligue === ligue)
      .map((s) => ({ semaine: s, rangDansLigue: ligueDe(s.semaineIso)!.semaine }))
    const calcule = cumulLigue(dedans)
    if (calcule.length > 0) {
      const lignes = calcule
        .map((l): LigneLigueCompte => {
          const comptes = l.semaines.map((v, k) => {
            if (v === null) return null
            const d = dedans.find((x) => x.rangDansLigue === k + 1)
            const reglage = dossier.semaines[isoDeLigue(ligue, k + 1)] ?? REGLAGE_VIDE
            return d ? compteSemaine(v, d.semaine, l.uid, reglage) : v
          })
          return { ...l, comptes, compte: comptes.reduce<number>((t, v) => t + (v ?? 0), 0) }
        })
        .sort((a, b) => b.compte - a.compte || b.total - a.total || a.nom.localeCompare(b.nom))
        .map((l, i) => ({ ...l, rang: i + 1 }))
      return { lignes, releves: new Set(dedans.map((d) => d.rangDansLigue)).size, source: 'releves' as const }
    }
    const imp: LigneLigueCompte[] = Object.entries(importe.valeurs)
      .map(([uid, v]) => ({ uid, nom: importe.noms[uid] ?? uid, tag: '', semaines: [null, null, null, null], comptes: [null, null, null, null], total: v, compte: v, rang: 0 }))
      .sort((a, b) => b.total - a.total || a.nom.localeCompare(b.nom))
      .map((l, i) => ({ ...l, rang: i + 1 }))
    return { lignes: imp, releves: 0, source: imp.length ? ('import' as const) : ('rien' as const) }
  }, [semaines, cle, ligue, importe, dossier])
  return res
}
