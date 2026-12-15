/**
 * « TON ALLIANCE : … » — l'en-tête des pages Dons et Puissance.
 *
 * Même comportement que celui du Suivi VS (`VueSuiviVs.tsx::SelecteurAlliance`), et la même
 * mémoire (`reglages/allianceVs.ts`, clé `allianceId`) : choisir son alliance sur une page
 * la choisit pour les trois. Une seule alliance ⇒ son nom, sans menu ; plusieurs ⇒ un
 * `select` ; aucune ⇒ rien (le blanc de `Flux` le dit déjà).
 */

import { libelleAllianceSuivie, type AllianceSuivie } from '../data/membres'

export function SelecteurAllianceSuivie({
  alliances,
  retenue,
  surChoix,
  collection,
}: {
  alliances: AllianceSuivie[]
  retenue: AllianceSuivie | null
  surChoix: (cle: string) => void
  /** Le nom de la collection lue, pour le texte d'aide (`dons`, `puissance`). */
  collection: string
}) {
  if (!retenue) return null

  if (alliances.length === 1) {
    return (
      <p className="entete-alliance" style={{ color: 'var(--acc)' }}>
        Ton alliance : <strong>{libelleAllianceSuivie(retenue)}</strong>
        <span className="tertiaire">
          {' '}
          · seule alliance publiée dans `{collection}`, rien d’autre à choisir
        </span>
      </p>
    )
  }

  return (
    <div className="entete-alliance rangee">
      <label className="champ" style={{ margin: 0 }}>
        <span style={{ color: 'var(--acc)', marginRight: 8 }}>Ton alliance :</span>
        <select
          value={retenue.cle}
          onChange={(e) => surChoix(e.target.value)}
          aria-label={`Alliance publiée dans ${collection}`}
        >
          {alliances.map((a) => (
            <option key={a.cle} value={a.cle}>
              {libelleAllianceSuivie(a)}
            </option>
          ))}
        </select>
      </label>
      <span className="tertiaire" style={{ fontSize: 11.5 }}>
        {alliances.length} alliances publient dans `{collection}` — ce choix est mémorisé par ce
        navigateur, et vaut aussi pour le Suivi VS.
      </span>
    </div>
  )
}
