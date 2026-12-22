/**
 * L'OUTIL DE NOTES R4/R5 — une page annexe (comme Bot et Réglages), réservée à
 * l'administration de l'alliance. La logique (plafonds, comptage, stockage) est dans
 * `notes.ts` ; cette page ne fait que l'afficher.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { PorteAdmin, useAcces } from '../acces/Acces'
import { useSelection } from '../mobile/selection'
import { formatDate, formatNombre, t, type Cle } from '../i18n'
import { toast } from '../ui/Toast'
import {
  LIMITES,
  TEXTE_MAX,
  TYPES_NOTE,
  apercuNote,
  etatCompteur,
  fusionneNotes,
  lisNotes,
  longueur,
  nouvelleNote,
  videNotesLocales,
  type Note,
  type TypeNote,
} from './notes'
import { modifieNotes, useNotesAlliance } from './notesFirestore'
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
  const { alliance } = useSelection()
  const { acces } = useAcces()
  const allianceId = alliance?.allianceId ?? ''
  const base = useNotesAlliance(allianceId)
  const moi = acces.etat === 'membre' ? acces.uid : ''

  const [courante, setCourante] = useState<Note>(() => nouvelleNote('notification', Date.now()))
  const [confirme, setConfirme] = useState(false)
  const [erreur, setErreur] = useState('')
  const [locales, setLocales] = useState<Note[]>(() => lisNotes(stockage()))
  const champ = useRef<HTMLTextAreaElement>(null)
  // La note en cours de frappe n'est pas encore enregistrée : la base ne doit pas l'écraser.
  const enAttente = useRef<Note | null>(null)
  const minuterie = useRef(0)
  const premiere = useRef(true)

  // À la première lecture, on ouvre la note la plus récente.
  useEffect(() => {
    if (base.statut !== 'pret' || !premiere.current) return
    premiere.current = false
    if (base.liste[0]) setCourante(base.liste[0])
  }, [base.statut, base.liste])

  // Une modification venue d'un autre R4 sur la note ouverte s'affiche, sauf pendant la frappe.
  useEffect(() => {
    if (enAttente.current) return
    const la = base.liste.find((n) => n.id === courante.id)
    if (la && la.maj > courante.maj) setCourante(la)
  }, [base.liste, courante.id, courante.maj])

  useEffect(() => setConfirme(false), [courante.id])

  const enregistre = async () => {
    window.clearTimeout(minuterie.current)
    const n = enAttente.current
    if (!n) return
    const err = await modifieNotes(allianceId, (l) => fusionneNotes(l, [n]))
    if (enAttente.current === n) enAttente.current = null
    setErreur(err ?? '')
  }

  // On enregistre une seconde après la dernière frappe, et en quittant la page.
  useEffect(
    () => () => {
      if (enAttente.current) void enregistre()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allianceId],
  )

  if (!allianceId) return <div className="rf-alerte ambre">{t('notes.sans-alliance')}</div>

  const maj = (m: Partial<Pick<Note, 'type' | 'texte'>>) => {
    const n: Note = { ...courante, ...m, texte: (m.texte ?? courante.texte).slice(0, TEXTE_MAX), maj: Date.now(), par: moi }
    setCourante(n)
    enAttente.current = n
    window.clearTimeout(minuterie.current)
    minuterie.current = window.setTimeout(() => void enregistre(), 1000)
  }

  const ouvre = (n: Note) => {
    if (enAttente.current) void enregistre()
    setCourante(n)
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
    if (enAttente.current) void enregistre()
    setCourante(nouvelleNote(courante.type, Date.now()))
    window.setTimeout(() => champ.current?.focus(), 0)
  }

  const supprime = async () => {
    if (!confirme) return setConfirme(true)
    window.clearTimeout(minuterie.current)
    enAttente.current = null
    const id = courante.id
    const reste = liste.filter((x) => x.id !== id)
    setCourante(reste[0] ?? nouvelleNote(courante.type, Date.now()))
    setErreur((await modifieNotes(allianceId, (l) => l.filter((x) => x.id !== id))) ?? '')
  }

  const partageLocales = async () => {
    const err = await modifieNotes(allianceId, (l) => fusionneNotes(l, locales.map((x) => ({ ...x, par: x.par ?? moi }))))
    if (err) return setErreur(err)
    videNotesLocales(stockage())
    setLocales([])
    toast(t('notes.locales-partagees'))
  }

  // La liste affichée : la base, plus la note en cours de frappe (pas encore revenue).
  const liste = fusionneNotes(base.liste, courante.texte.trim() ? [courante] : [])
  const enregistree = liste.some((x) => x.id === courante.id)

  if (base.statut === 'refus') return <div className="rf-alerte rouge">{t('notes.refus')}</div>
  if (base.statut === 'erreur') return <div className="rf-alerte ambre">{t('notes.erreur')}</div>

  return (
    <div className="rf nt">
      {locales.length > 0 && (
        <div className="rf-alerte ambre nt-locales-alerte">
          <span>{t('notes.locales-trouvees', { n: locales.length })}</span>
          <button type="button" className="rf-bouton" onClick={partageLocales}>
            {t('notes.locales-partager')}
          </button>
        </div>
      )}
      {erreur && <div className="rf-alerte rouge nt-pleine">{erreur}</div>}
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
            maxLength={TEXTE_MAX}
            onChange={(e) => maj({ texte: e.target.value })}
            onBlur={() => void enregistre()}
            placeholder={base.statut === 'chargement' ? t('notes.lecture') : t('notes.placeholder')}
            disabled={base.statut === 'chargement'}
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

      <ListeNotes notes={liste} active={courante.id} ouvre={ouvre} alliance={alliance ? alliance.tag || alliance.nom : ''} />
    </div>
  )
}

function ListeNotes({ notes, active, ouvre, alliance }: { notes: Note[]; active: string; ouvre: (n: Note) => void; alliance: string }) {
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
      <p className="nt-aide nt-locales">{t('notes.partagees', { alliance: alliance || '—' })}</p>
    </section>
  )
}
