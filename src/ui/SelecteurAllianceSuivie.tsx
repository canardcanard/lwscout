/**
 * « TON ALLIANCE : … » — l'en-tête des pages Dons et Puissance.
 *
 * Même comportement que celui de la page VS (`VueSuiviVs.tsx::SelecteurAlliance`), et la même
 * mémoire (`reglages/allianceVs.ts`, clé `allianceId`) : choisir son alliance sur une page
 * la choisit pour les trois. Une seule alliance ⇒ son nom, sans menu ; plusieurs ⇒ un
 * `select` ; aucune ⇒ rien (le blanc de `Flux` le dit déjà).
 */

import { libelleAllianceSuivie, type AllianceSuivie } from '../data/membres'
import { t } from '../i18n'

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
        {t('alliance.ton-alliance')} <strong>{libelleAllianceSuivie(retenue)}</strong>
        <span className="tertiaire"> · {t('alliance.seule', { collection })}</span>
      </p>
    )
  }

  return (
    <div className="entete-alliance rangee">
      <label className="champ" style={{ margin: 0 }}>
        <span style={{ color: 'var(--acc)', marginRight: 8 }}>{t('alliance.ton-alliance')}</span>
        <select
          value={retenue.cle}
          onChange={(e) => surChoix(e.target.value)}
          aria-label={t('alliance.publiee-dans', { collection })}
        >
          {alliances.map((a) => (
            <option key={a.cle} value={a.cle}>
              {libelleAllianceSuivie(a)}
            </option>
          ))}
        </select>
      </label>
      <span className="tertiaire" style={{ fontSize: 11.5 }}>
        {t('alliance.plusieurs-suivie', { n: alliances.length, collection })}
      </span>
    </div>
  )
}
