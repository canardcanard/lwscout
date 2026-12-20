/** Événements sur téléphone : l'en-tête de la console, puis l'agenda (`evenements/PageEvenements`). */

import { PageEvenements } from '../evenements/PageEvenements'
import { t } from '../i18n'
import { Tete } from './briques'

export function PageEvenementsMobile() {
  return (
    <div className="pgi">
      <div className="col">
        <Tete titre={t('page.evenements')} sous={t('evenements.sous')} />
        <PageEvenements />
      </div>
    </div>
  )
}
