/**
 * LE TITRE D'UN HORAIRE DE LA FLOTTE, MODIFIABLE EN PLACE (demande d'Anthony, 2026-12-20).
 *
 * Un petit crayon à côté du titre ; on touche, le titre devient un champ, Entrée (ou un
 * clic ailleurs) valide, Échap annule. Le libellé appartient à l'ALLIANCE, pas à la semaine
 * ni à la ligue (`reglages/train.ts`, `fixeHoraire`) : le changer ici le change sur toutes
 * les ligues de l'alliance, et il part en base avec le prochain « Enregistrer ».
 *
 * Le crayon n'apparaît qu'à qui peut enregistrer (R4/R5, dérogation, mot de passe) : un
 * crayon qui mène à un refus d'écriture serait une promesse fausse.
 *
 * Les classes viennent de la console qui l'accueille (`.lwd` ou `.lw`) : `th-*` sont
 * définies dans les deux feuilles.
 */

import { useEffect, useRef, useState } from 'react'
import { fixeHoraire } from '../reglages/train'
import { t } from '../i18n'

export function TitreHoraire({
  alliance,
  ligue,
  horaire,
  libelle,
  defaut,
  modifiable,
  className,
}: {
  alliance: string
  ligue: number
  horaire: number
  /** Le libellé enregistré, vide s'il n'y en a pas. */
  libelle: string
  /** Ce qui s'affiche quand le libellé est vide (« Horaire 1 »). */
  defaut: string
  modifiable: boolean
  className?: string
}) {
  const [edition, setEdition] = useState(false)
  const [saisie, setSaisie] = useState(libelle)
  const champ = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!edition) setSaisie(libelle)
  }, [libelle, edition])
  useEffect(() => {
    if (edition) champ.current?.select()
  }, [edition])

  const valide = () => {
    const v = saisie.trim().slice(0, 20)
    if (v !== libelle) fixeHoraire(alliance, ligue, horaire, v)
    setEdition(false)
  }

  if (edition)
    return (
      <span className={`th ${className ?? ''}`}>
        <input
          ref={champ}
          className="th-champ"
          value={saisie}
          maxLength={20}
          placeholder={defaut}
          aria-label={t('horaire.titre-de', { n: horaire + 1 })}
          onChange={(e) => setSaisie(e.target.value)}
          onBlur={valide}
          onKeyDown={(e) => {
            if (e.key === 'Enter') valide()
            if (e.key === 'Escape') {
              setSaisie(libelle)
              setEdition(false)
            }
          }}
        />
      </span>
    )

  return (
    <span className={`th ${className ?? ''}`}>
      <span className="th-nom">{libelle || defaut}</span>
      {modifiable && (
        <button
          type="button"
          className="th-crayon"
          aria-label={t('horaire.renommer', { nom: libelle || defaut })}
          title={t('horaire.renommer-titre')}
          onClick={() => setEdition(true)}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
          </svg>
        </button>
      )}
    </span>
  )
}
