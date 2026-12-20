/**
 * L'HEURE D'UN HORAIRE DE LA FLOTTE, MODIFIABLE EN PLACE (demandes d'Anthony, 2026-12-20).
 *
 * Un petit crayon à côté de l'heure ; on touche, un champ d'heure s'ouvre — le même que
 * celui des événements : on tape l'heure de SON appareil, la base garde l'heure SERVEUR
 * (« HH:MM », UTC−2), et chacun la relit à son heure (`horaireLocal`). Entrée (ou un clic
 * ailleurs) valide, Échap annule. L'horaire appartient à l'ALLIANCE (`fixeHoraire`) : il
 * vaut pour toutes ses ligues et part en base avec le prochain « Enregistrer ».
 *
 * Un ancien libellé libre (« Matin », « 21h ») s'affiche tel quel jusqu'à ce qu'on le
 * remplace par une heure.
 *
 * Le crayon n'apparaît qu'à qui peut enregistrer (R4/R5, dérogation, mot de passe) : un
 * crayon qui mène à un refus d'écriture serait une promesse fausse.
 *
 * Les classes viennent de la console qui l'accueille (`.lwd` ou `.lw`) : `th-*` sont
 * définies dans les deux feuilles.
 */

import { useEffect, useRef, useState } from 'react'
import { heureValide, horaireLocal, horaireServeur, memeHeureQueServeur } from '../data/evenements'
import { t } from '../i18n'
import { fixeHoraire } from '../reglages/train'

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
  /** Le libellé enregistré (« HH:MM » serveur, ou ancien texte libre), vide sinon. */
  libelle: string
  /** Ce qui s'affiche quand le libellé est vide (« Horaire 1 »). */
  defaut: string
  modifiable: boolean
  className?: string
}) {
  const local = horaireLocal(libelle)
  const [edition, setEdition] = useState(false)
  const [saisie, setSaisie] = useState(heureValide(local) ? local : '')
  const champ = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!edition) setSaisie(heureValide(local) ? local : '')
  }, [local, edition])
  useEffect(() => {
    if (edition) champ.current?.focus()
  }, [edition])

  const valide = () => {
    const v = horaireServeur(saisie)
    // Un champ vidé efface l'horaire ; une heure inchangée n'écrit rien.
    if (v !== libelle && (v || saisie === '')) fixeHoraire(alliance, ligue, horaire, v)
    setEdition(false)
  }

  if (edition) {
    const serveur = horaireServeur(saisie)
    return (
      <span className={`th th-edition ${className ?? ''}`}>
        <input
          ref={champ}
          type="time"
          step={300}
          className="th-champ"
          value={saisie}
          aria-label={t('heure.locale')}
          onChange={(e) => setSaisie(e.target.value)}
          onBlur={valide}
          onKeyDown={(e) => {
            if (e.key === 'Enter') valide()
            if (e.key === 'Escape') {
              setSaisie(heureValide(local) ? local : '')
              setEdition(false)
            }
          }}
        />
        {serveur && !memeHeureQueServeur(Date.now()) && <span className="th-serveur">{t('heure.soit-serveur', { heure: serveur })}</span>}
      </span>
    )
  }

  return (
    <span className={`th ${className ?? ''}`}>
      <span className="th-nom">{local || defaut}</span>
      {modifiable && (
        <button
          type="button"
          className="th-crayon"
          aria-label={`${t('heure.locale')} — ${local || defaut}`}
          title={t('heure.locale')}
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
