/**
 * LES POINTS COMPTÉS du Duel Vs : ceux que retient la page Train, et non ceux du jeu
 * (demande d'Anthony du 2026-12-20). Ils servent à l'affichage ET au classement : un joueur
 * qui a dépassé le blocage Éco d'un jour ne passe plus devant celui qui l'a respecté.
 *
 *   • **Un jour en mode Éco** compte au plus 7,2 M (`PLAFOND_ECO_JOUR`, règle 1 de Train).
 *   • **La semaine** compte son cumul MOINS l'excédent des jours Éco, puis au plus
 *     l'économie de la semaine si elle est posée (règle 4).
 *
 * Le Push (+10 %) n'est pas un plafond : il ne change rien ici, le jeu reste la référence.
 * Seuls NOS joueurs sont comptés ainsi ; l'adversaire garde ses points du jeu.
 * Le score réel reste affiché en jaune dessous (« Réel »).
 */

import { PLAFOND_ECO_JOUR, type ReglageSemaine } from './train'
import type { JoueurVs, ReleveVs, SemaineVs } from './types'
import { CLES_JOURS, releveVide, VS_JOURS, VS_TOTAL, type CleJour } from './vs'

/** Ce qu'un jour compte : bloqué à 7,2 M quand ce jour est en mode Éco. */
export function compteJour(score: number, i: number, reglage: ReglageSemaine): number {
  return reglage.modes[i] === 'eco' ? Math.min(score, PLAFOND_ECO_JOUR) : score
}

/** L'excédent des jours Éco d'un joueur sur la semaine (0 sans jour Éco). */
export function excedentEco(semaine: SemaineVs, uid: string, reglage: ReglageSemaine): number {
  let excedent = 0
  for (let i = 0; i < VS_JOURS; i++) {
    if (reglage.modes[i] !== 'eco') continue
    const r = semaine.jours[CLES_JOURS[i]]
    if (releveVide(r)) continue
    const score = r!.joueurs.find((j) => j.uid === uid)?.score || 0
    excedent += Math.max(0, score - PLAFOND_ECO_JOUR)
  }
  return excedent
}

/** Ce que la semaine compte pour un joueur dont le cumul (jeu) vaut `cumul`. */
export function compteSemaine(cumul: number, semaine: SemaineVs, uid: string, reglage: ReglageSemaine): number {
  const sansExces = Math.max(0, cumul - excedentEco(semaine, uid, reglage))
  return reglage.eco === null ? sansExces : Math.min(sansExces, reglage.eco)
}

/** Un joueur du classement, avec ses points comptés (`compte`) à côté de son score réel. */
export type JoueurCompte = JoueurVs & { compte: number }

/**
 * LE CLASSEMENT D'UN RELEVÉ SUR LES POINTS COMPTÉS. Le rang est recalculé sur tout le relevé
 * (les deux alliances), puis la liste est filtrée sur `aid` comme `classement()`. À points
 * comptés égaux (deux joueurs au plafond de la semaine), le score réel départage.
 */
export function classementCompte(
  releve: ReleveVs | undefined,
  aid: string,
  notreAid: string,
  cle: CleJour,
  semaine: SemaineVs,
  reglage: ReglageSemaine,
): JoueurCompte[] {
  const i = CLES_JOURS.indexOf(cle)
  const compte = (j: JoueurVs): number => {
    const score = j.score || 0
    if (!notreAid || j.alliance_id !== notreAid) return score
    if (cle === VS_TOTAL) return compteSemaine(score, semaine, j.uid, reglage)
    return i >= 0 && i < VS_JOURS ? compteJour(score, i, reglage) : score
  }
  const tous = (releve?.joueurs ?? [])
    .map((j) => ({ ...j, compte: compte(j) }))
    .sort((a, b) => b.compte - a.compte || b.score - a.score || a.rang - b.rang)
  const touche = tous.some((j) => j.compte !== (j.score || 0))
  const ranges = touche ? tous.map((j, k) => ({ ...j, rang: k + 1 })) : tous
  return aid ? ranges.filter((j) => j.alliance_id === aid) : ranges
}
