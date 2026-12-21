/**
 * L'OUTIL DE NOTES R4/R5 — une page annexe (comme Bot et Réglages), réservée à
 * l'administration de l'alliance. La logique (plafonds, comptage, stockage) est dans
 * `notes.ts` ; cette page ne fait que l'afficher.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { PorteAdmin } from '../acces/Acces'
import { formatDate, formatNombre, t, type Cle } from '../i18n'
import { toast } from '../ui/Toast'
import {
  LIMITES,
  TYPES_NOTE,
  apercuNote,
  ecrisNotes,
  enregistreNote,
  etatCompteur,
  lisNotes,
  longueur,
  nouvelleNote,
  type Note,
  type TypeNote,
} from './notes'
import '../refonte/refonte.css'
import './notes.css'

const CLE_TYPE: Record<TypeNote, Cle> = {
  notification: 'notes.type-notification',
  email: 'notes.type-email',
  libre: 'notes.type-libre',
}

const stockage = (): Storage | null => {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/** Le presse-papier ; à défaut (hors contexte sécurisé), l'ancienne copie par sélection. */
async function copie(texte: string, champ: HTMLTextAreaElement | null): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texte)
    return true
  } catch {
    if (!champ) return false
    try {
      champ.focus()
      champ.select()
      return document.execCommand('copy')
    } catch {
      return false
    }
  }
}

export function PageNotes() {
  return (
    <PorteAdmin quoi={t('notes.quoi')}>
      <OutilNotes />
    </PorteAdmin>
  )
}

export function OutilNotes() {
  const [notes, setNotes] = useState<Note[]>(() => lisNotes(stockage()))
  const [courante, setCourante] = useState<Note>(() => notes[0] ?? nouvelleNote('notification', Date.now()))
  const [confirme, setConfirme] = useState(false)
  const champ = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    ecrisNotes(stockage(), notes)
  }, [notes])

  useEffect(() => setConfirme(false), [courante.id])

  const maj = (m: Partial<Pick<Note, 'type' | 'texte'>>) => {
    const n = { ...courante, ...m, maj: Date.now() }
    setCourante(n)
    setNotes((l) => enregistreNote(l, n))
  }

  const limite = LIMITES[courante.type]
  const n = longueur(courante.texte)
  const etat = etatCompteur(n, limite)
  const part = limite ? Math.min(1, n / limite) : 0

  const surCopie = async () => {
    const ok = await copie(courante.texte, champ.current)
    if (!ok) return toast(t('notes.copie-refus'), 'erreur')
    if (limite !== null && n > limite) toast(t('notes.copie-trop', { n: formatNombre(n - limite) }), 'erreur')
    else toast(t('notes.copie', { n: formatNombre(n) }))
  }

  const nouvelle = () => {
    setCourante(nouvelleNote(courante.type, Date.now()))
    window.setTimeout(() => champ.current?.focus(), 0)
  }

  const supprime = () => {
    if (!confirme) return setConfirme(true)
    const reste = notes.filter((x) => x.id !== courante.id)
    setNotes(reste)
    setCourante(reste[0] ?? nouvelleNote(courante.type, Date.now()))
  }

  const enregistree = notes.some((x) => x.id === courante.id)

  return (
    <div className="rf nt">
      <section className="card nt-editeur">
        <div>
          <span className="rf-label">{t('notes.type')}</span>
          <div className="nt-puces" role="radiogroup" aria-label={t('notes.type')}>
            {TYPES_NOTE.map((ty) => (
              <button
                key={ty}
                type="button"
                role="radio"
                aria-checked={courante.type === ty}
                className={`nt-puce${courante.type === ty ? ' on' : ''}`}
                onClick={() => maj({ type: ty })}
              >
                {t(CLE_TYPE[ty])}
                <span className="nt-puce-max">{LIMITES[ty] === null ? '∞' : formatNombre(LIMITES[ty]!)}</span>
              </button>
            ))}
          </div>
        </div>

        <label className="nt-zone">
          <span className="rf-label">{t('notes.texte')}</span>
          <textarea
            ref={champ}
            className={`nt-texte ${etat}`}
            value={courante.texte}
            onChange={(e) => maj({ texte: e.target.value })}
            placeholder={t('notes.placeholder')}
            spellCheck
          />
        </label>

        <div className={`nt-compteur ${etat}`} aria-live="polite">
          {limite !== null && (
            <div className="nt-jauge" aria-hidden="true">
              <span style={{ width: `${part * 100}%` }} />
            </div>
          )}
          <div className="nt-compteur-ligne">
            <strong className="mono">
              {limite === null
                ? t('notes.compteur-libre', { n: formatNombre(n) })
                : t('notes.compteur', { n: formatNombre(n), max: formatNombre(limite) })}
            </strong>
            <span>
              {limite === null
                ? t('notes.sans-limite')
                : n > limite
                  ? t('notes.depasse', { n: formatNombre(n - limite) })
                  : t('notes.reste', { n: formatNombre(limite - n) })}
            </span>
          </div>
          <p className="nt-aide">{t('notes.compte-tout')}</p>
        </div>

        <div className="nt-actions">
          <button type="button" className="savebtn" onClick={surCopie} disabled={n === 0}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="9" y="9" width="12" height="12" rx="2" />
              <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
            </svg>
            {t('notes.copier')}
          </button>
          <button type="button" className="rf-bouton" onClick={nouvelle}>
            {t('notes.nouvelle')}
          </button>
          {enregistree && (
            <button type="button" className={`rf-bouton nt-suppr${confirme ? ' confirme' : ''}`} onClick={supprime}>
              {confirme ? t('notes.confirmer') : t('notes.supprimer')}
            </button>
          )}
        </div>
      </section>

      <ListeNotes notes={notes} active={courante.id} ouvre={setCourante} />
    </div>
  )
}

function ListeNotes({ notes, active, ouvre }: { notes: Note[]; active: string; ouvre: (n: Note) => void }) {
  const fmt = useMemo(() => ({ day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) as const, [])
  return (
    <section className="card nt-liste">
      <h2 className="nt-titre">
        {t('notes.mes-notes')} <span className="mono">{notes.length}</span>
      </h2>
      {notes.length === 0 ? (
        <p className="nt-aide">{t('notes.aucune')}</p>
      ) : (
        <ul>
          {notes.map((n) => {
            const limite = LIMITES[n.type]
            const l = longueur(n.texte)
            return (
              <li key={n.id}>
                <button type="button" className={`nt-item${n.id === active ? ' on' : ''}`} onClick={() => ouvre(n)} aria-current={n.id === active ? 'true' : undefined}>
                  <span className="nt-item-haut">
                    <span className={`nt-chip ${n.type}`}>{t(CLE_TYPE[n.type])}</span>
                    <span className={`nt-item-n mono ${etatCompteur(l, limite)}`}>
                      {limite === null ? formatNombre(l) : `${formatNombre(l)}/${formatNombre(limite)}`}
                    </span>
                  </span>
                  <span className="nt-item-texte">{apercuNote(n.texte) || t('notes.vide')}</span>
                  <span className="nt-item-date">{formatDate(n.maj, fmt)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <p className="nt-aide nt-locales">{t('notes.locales')}</p>
    </section>
  )
}
