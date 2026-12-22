/**
 * LES BOUTONS « COPIER » ET « TÉLÉCHARGER » L'IMAGE DE L'ATTRIBUTION — le PNG des trains de
 * la semaine, déjà recadré (`ui/captureTrains.ts`).
 *
 * Deux gestes, deux usages (demande d'Anthony du 2026-12-22) : Copier pour coller dans
 * Discord ; Télécharger pour le chat du jeu, qui n'importe une image que depuis les fichiers
 * de l'appareil. Le fichier porte l'alliance, la ligue et la semaine.
 */

import { useState } from 'react'
import type { Classements, ParametrageTrains } from '../data/flotte'
import { datesDe, libelleLigue } from '../data/ligue'
import { t } from '../i18n'
import { dateDuJour } from '../mobile/briques'
import { copieImage, donneesCapture, nomFichierTrains, pngTrains, telechargeImage, type IssueCapture } from './captureTrains'
import { toast } from './Toast'
import './forcage.css'

export function BoutonCaptureTrains({
  alliance,
  iso,
  semaine,
  p,
  classements,
}: {
  /** « [Wrgs] WarRogues » : le titre de l'image et le début du nom du fichier. */
  alliance: string
  /** La semaine ISO affichée (pour la ligue et les dates). */
  iso: string
  semaine: number
  p: ParametrageTrains
  classements: Classements
}) {
  const [occupe, setOccupe] = useState(false)
  const vide = Object.keys(p.cases).every((k) => !k.startsWith(`${semaine}-`))
  const nom = nomFichierTrains(alliance, iso)
  const png = () =>
    pngTrains(
      donneesCapture({
        titre: `${t('page.train')} · ${alliance}`,
        sousTitre: `${libelleLigue(iso)} · ${datesDe(iso)}`,
        semaine,
        p,
        classements,
        dateDe: (j) => dateDuJour(iso, j),
      }),
    )
  const fin = (issue: IssueCapture) => {
    setOccupe(false)
    if (issue === 'copie') toast(t('capture.ok'))
    else if (issue === 'telecharge') toast(t('capture.telecharge', { nom }))
    else if (issue === 'echec') toast(t('capture.refus'), 'erreur')
  }
  return (
    <span style={{ display: 'inline-flex', gap: 8, flexWrap: 'wrap' }}>
      <button
        type="button"
        className="capt-btn"
        disabled={vide || occupe}
        title={vide ? t('capture.rien') : t('capture.titre')}
        aria-label={t('capture.titre')}
        onClick={() => {
          setOccupe(true)
          // Pas d'`await` avant `copieImage` : le presse-papier doit être sollicité pendant le clic.
          void copieImage(png(), nom).then(fin)
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="3" />
          <circle cx="9" cy="10" r="1.6" />
          <path d="m21 16-5-5-8 8" />
        </svg>
        {t('capture.bouton')}
      </button>
      <button
        type="button"
        className="capt-btn"
        disabled={vide || occupe}
        title={vide ? t('capture.rien') : t('capture.titre-telecharger', { nom })}
        aria-label={t('capture.titre-telecharger', { nom })}
        onClick={() => {
          setOccupe(true)
          void telechargeImage(png(), nom).then(fin)
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 4v11" />
          <path d="m7 10 5 5 5-5" />
          <path d="M5 20h14" />
        </svg>
        {t('capture.telecharger')}
      </button>
    </span>
  )
}
