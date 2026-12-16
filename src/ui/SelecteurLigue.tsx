/**
 * LIGUE + SEMAINE — le sélecteur commun à VS, Dons et Puissance.
 *
 * Une semaine sans relevé se GRISE mais reste ouvrable : la page y écrit qu'il n'y a rien,
 * au lieu d'un bouton mort que personne ne peut interroger.
 */

import {
  SEMAINES_PAR_LIGUE,
  datesDe,
  isoDeLigue,
  libelleLigue,
  ligueDe,
  liguesProposees,
} from '../data/ligue'
import { choisisSemaine } from '../reglages/semaineLigue'
import { Vide } from './Briques'

/** Une page de semaine montée dans la page Train : l'alliance et la semaine lui sont imposées. */
export interface Integration {
  allianceCle: string
  semaine: string
}

export function SelecteurLigue({
  ouverte,
  publiees,
  courante,
  sansLigue,
}: {
  ouverte: string
  publiees: string[]
  courante: string
  /** La page Train porte déjà le menu de ligue en tête : ici, les semaines seules. */
  sansLigue?: boolean
}) {
  const ici = ligueDe(ouverte)
  if (!ici) return null

  // Changer de ligue ouvre sa semaine publiée la plus récente, sinon sa semaine 1.
  const ouvreLigue = (ligue: number) => {
    const dedans = publiees.filter((i) => ligueDe(i)?.ligue === ligue).sort()
    choisisSemaine(dedans.pop() ?? isoDeLigue(ligue, 1))
  }

  return (
    <div className="rangee selecteur-ligue">
      {!sansLigue && (
        <label className="champ champ-en-ligne">
          <span className="tertiaire" style={{ fontSize: 11.5 }}>
            Ligue
          </span>
          <select
            value={ici.ligue}
            onChange={(e) => ouvreLigue(Number(e.target.value))}
            aria-label="Ligue"
          >
            {liguesProposees([...publiees, courante, ouverte]).map((l) => (
              <option key={l} value={l}>
                S{l}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="segments" role="group" aria-label="Semaine de la ligue">
        {Array.from({ length: SEMAINES_PAR_LIGUE }, (_, i) => {
          const iso = isoDeLigue(ici.ligue, i + 1)
          return (
            <button
              key={iso}
              type="button"
              className={`segment${publiees.includes(iso) ? '' : ' segment-sans-releve'}`}
              aria-pressed={iso === ouverte}
              title={datesDe(iso)}
              onClick={() => choisisSemaine(iso)}
            >
              Semaine {i + 1}
            </button>
          )
        })}
      </div>
      <span className="tertiaire" style={{ fontSize: 11.5 }}>
        {datesDe(ouverte)}
        {ouverte === courante && ' · semaine en cours'}
      </span>
    </div>
  )
}

/** Le blanc d'une semaine sans document, nommé. */
export function SemaineSansReleve({ iso, courante }: { iso: string; courante: string }) {
  return (
    <Vide
      ton="ambre"
      titre={`Aucun relevé pour ${libelleLigue(iso)}`}
      quoi={
        iso > courante
          ? 'Cette semaine n’a pas encore commencé.'
          : 'Rien n’a été publié pour cette semaine. Les semaines grisées sont vides, les autres ont un relevé.'
      }
    />
  )
}
