/**
 * LE BOUTON « COPIER L'IMAGE » DE L'ATTRIBUTION — le PNG des trains de la semaine, déjà
 * recadré, prêt à coller dans le chat (`ui/captureTrains.ts`).
 */

import { useState } from 'react'
import type { Classements, ParametrageTrains } from '../data/flotte'
import { datesDe, libelleLigue } from '../data/ligue'
import { t } from '../i18n'
import { dateDuJour } from '../mobile/briques'
import { copieImage, donneesCapture, pngTrains } from './captureTrains'
import { toast } from './Toast'
import './forcage.css'

export function BoutonCaptureTrains({
  alliance,
  iso,
  semaine,
  p,
  classements,
  className,
}: {
  /** « [Wrgs] WarRogues » : le titre de l'image. */
  alliance: string
  /** La semaine ISO affichée (pour la ligue et les dates). */
  iso: string
  semaine: number
  p: ParametrageTrains
  classements: Classements
  className?: string
}) {
  const [occupe, setOccupe] = useState(false)
  const vide = Object.keys(p.cases).every((k) => !k.startsWith(`${semaine}-`))
  return (
    <button
      type="button"
      className={className ?? 'capt-btn'}
      disabled={vide || occupe}
      title={vide ? t('capture.rien') : t('capture.titre')}
      aria-label={t('capture.titre')}
      onClick={() => {
        const d = donneesCapture({
          titre: `${t('page.train')} · ${alliance}`,
          sousTitre: `${libelleLigue(iso)} · ${datesDe(iso)}`,
          semaine,
          p,
          classements,
          dateDe: (j) => dateDuJour(iso, j),
        })
        setOccupe(true)
        // Pas d'`await` avant `copieImage` : le presse-papier doit être sollicité pendant le clic.
        void copieImage(pngTrains(d), `trains-${iso}.png`).then((issue) => {
          setOccupe(false)
          if (issue === 'copie') toast(t('capture.ok'))
          else if (issue === 'telecharge') toast(t('capture.telecharge'))
          else if (issue === 'echec') toast(t('capture.refus'), 'erreur')
        })
      }}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="3" />
        <circle cx="9" cy="10" r="1.6" />
        <path d="m21 16-5-5-8 8" />
      </svg>
      {t('capture.bouton')}
    </button>
  )
}
