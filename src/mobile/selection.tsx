/**
 * LA SÉLECTION PARTAGÉE par les deux consoles (téléphone et ordinateur) : l'alliance, la
 * ligue et la semaine ouvertes. Elle lit les MÊMES magasins que le reste du site
 * (`useAllianceVs`, `choisisSemaine`) : changer ici, c'est changer partout.
 */

import { createContext, useCallback, useContext, useMemo } from 'react'
import { useAcces, useAllianceAutorisee } from '../acces/Acces'
import { useHorloge, usePuissances, useSemainesDons, useSemainesVs } from '../data/hooks'
import { isoDeLigue, ligueDe, liguesProposees, semaineOuverte } from '../data/ligue'
import {
  allianceSuivieRetenue,
  alliancesDesDocs,
  cleAllianceDoc,
  jourDeJeu,
  semainePuissance,
  type AllianceSuivie,
} from '../data/membres'
import { useAllianceVs } from '../reglages/allianceVs'
import { choisisSemaine, useSemaineChoisie } from '../reglages/semaineLigue'

export type PageConsole = 'vs' | 'dons' | 'puissance' | 'train'

/** Ce que toutes les pages partagent : qui, quelle semaine, et si elles sont à l'écran. */
export interface Contexte {
  alliance: AllianceSuivie | null
  cle: string
  /** La semaine ISO ouverte. */
  ouverte: string
  /** La semaine ISO en cours (jour de jeu). */
  courante: string
  ligue: number
  semaine: number
  maintenant: number
  page: PageConsole
  /** Change à chaque changement de page ou de sélection : rejoue les entrées. */
  ep: number
  /** Ordinateur, page VS : « Total » choisi à la place d'une semaine (cumul de la ligue). */
  totalLigue?: boolean
}

export const Ctx = createContext<Contexte | null>(null)
export const useCtx = (): Contexte => useContext(Ctx)!

export function useSelection() {
  const maintenant = useHorloge(30_000)
  const vs = useSemainesVs()
  const dons = useSemainesDons()
  const puiss = usePuissances()
  const { choisie: memorisee, memorise } = useAllianceVs()
  const choisie = useSemaineChoisie()
  const autorisee = useAllianceAutorisee()
  const { acces, tout } = useAcces()
  const ouvert = acces.etat === 'membre' || tout

  const tous = useMemo(
    () => [
      ...vs.donnees,
      ...dons.donnees,
      ...puiss.donnees.map((p) => ({ ...p, semaineIso: semainePuissance(p) })),
    ],
    [vs.donnees, dons.donnees, puiss.donnees],
  )
  const alliances = useMemo(
    () => alliancesDesDocs(tous).filter((a) => autorisee(a.cle)),
    [tous, autorisee],
  )
  const alliance = allianceSuivieRetenue(alliances, memorisee)
  const cle = alliance?.cle ?? ''
  const semainesDe = useCallback(
    (c: string) => [...new Set(tous.filter((d) => cleAllianceDoc(d) === c).map((d) => d.semaineIso))].filter(Boolean),
    [tous],
  )
  const courante = jourDeJeu(maintenant).semaineIso
  const ouverte = semaineOuverte(choisie, semainesDe(cle), courante)
  const ici = ligueDe(ouverte) ?? { ligue: 0, semaine: 1 }
  const ligues = liguesProposees([...tous.map((d) => d.semaineIso), courante, ouverte]).slice(0, 4)

  const ouvreLigue = (l: number) => {
    const dedans = semainesDe(cle).filter((i) => ligueDe(i)?.ligue === l).sort()
    choisisSemaine(dedans.pop() ?? isoDeLigue(l, 1))
  }

  return { maintenant, alliances, alliance, cle, semainesDe, courante, ouverte, ici, ligues, ouvreLigue, memorise, ouvert }
}
