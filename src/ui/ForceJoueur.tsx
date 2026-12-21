/**
 * LE FORÇAGE D'UNE CASE DEPUIS L'ATTRIBUTION (demande d'Anthony du 2026-12-21 : « possibilité
 * pour les R4 de personnaliser le train directement dans Attribution, un genre d'override,
 * avec un champ de recherche joueur »).
 *
 * Le R4 touche une case, cherche un joueur, le choisit : la case garde son classement et son
 * rang (« Vs #3 »), mais c'est ce joueur qui conduit. « Revenir au classement » retire le
 * forçage. Une case vide devient une case « Jeu » avec ce joueur. Le changement reste dans le
 * brouillon jusqu'à « Enregistrer », comme toute la page Train.
 */

import { caseJeu, forceCase, type CaseTrain } from '../data/flotte'
import { t } from '../i18n'
import { libType } from '../mobile/PageTrain'
import { fixeCase } from '../reglages/train'
import { ChoixJoueur, type Joueur } from './ChoixJoueur'
import './forcage.css'

export function ForceJoueur({
  alliance,
  ligue,
  cle,
  quoi,
  c,
  joueurs,
  surFerme,
}: {
  alliance: string
  ligue: number
  cle: string
  /** « Mardi · 12:00 · Conducteur ». */
  quoi: string
  c: CaseTrain | undefined
  joueurs: Joueur[]
  surFerme: () => void
}) {
  const aucun = !c
    ? { nom: t('force.laisser-vide'), note: t('force.case-vide') }
    : c.type === 'jeu'
      ? undefined
      : { nom: t('force.revenir'), note: `${libType(c.type)}${c.rang !== null ? ` #${c.rang}` : ''}` }
  return (
    <ChoixJoueur
      titre={t('force.titre')}
      sous={quoi}
      membres={joueurs}
      choisi={c?.uid}
      aucun={aucun}
      surChoix={(j) => fixeCase(alliance, ligue, cle, c ? forceCase(c, j) : j ? caseJeu(j) : null)}
      surFerme={surFerme}
    />
  )
}
