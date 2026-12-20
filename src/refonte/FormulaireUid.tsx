/**
 * LA SAISIE DE L'UID, AU STYLE DE LA REFONTE — partagée par la carte « Ton UID » des Réglages
 * et par la porte d'alliance (arrivée sur le site sans UID). Clavier guidé, 16 chiffres, une
 * jauge qui se remplit : un UID invalide n'est jamais mémorisé.
 *
 * S'utilise dans un parent `.rf` (les classes `rf-*` y sont définies).
 */

import { useEffect, useState } from 'react'
import { t } from '../i18n'
import { UID_LONGUEUR, uidValide, useUid } from '../reglages/uid'
import './refonte.css'

export function FormulaireUid({ autoFocus }: { autoFocus?: boolean }) {
  const { uid, memorise } = useUid()
  const [saisie, setSaisie] = useState(uid)
  useEffect(() => setSaisie(uid), [uid])
  const valide = uidValide(saisie)
  const part = Math.min(1, saisie.length / UID_LONGUEUR)

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (valide) memorise(saisie)
      }}
    >
      <div className="rf-rangee">
        <input
          className="rf-champ"
          inputMode="numeric"
          autoComplete="off"
          autoFocus={autoFocus}
          aria-label={t('acces.ton-uid')}
          maxLength={UID_LONGUEUR}
          placeholder={t('acces.n-chiffres', { n: UID_LONGUEUR })}
          value={saisie}
          onChange={(e) => setSaisie(e.target.value.replace(/\D/g, '').slice(0, UID_LONGUEUR))}
        />
        <button type="submit" className="savebtn" disabled={!valide || saisie === uid}>
          {t('acces.valider')}
        </button>
      </div>
      <div className="rf-jauge" aria-hidden="true">
        <span style={{ width: `${part * 100}%`, background: valide ? 'var(--ac)' : 'var(--am)' }} />
      </div>
      <div className="rf-compte">
        <span className={valide ? 'rf-ok' : undefined}>{t('acces.compte-chiffres', { n: saisie.length, max: UID_LONGUEUR })}</span>
      </div>
    </form>
  )
}
