/**
 * LA PAGE ÉVÉNEMENTS — l'agenda de l'alliance (demande d'Anthony du 2026-12-20).
 *
 *   • TOUS les membres la voient : la semaine choisie dans l'en-tête (ligue + semaine), une
 *     carte par jour, une mini-carte par événement — l'heure LOCALE en gras, le nom dessous,
 *     l'heure serveur en petit. Un bouton de rappel par événement à venir.
 *   • Les R4/R5 (et les dérogations, le super-utilisateur, le mot de passe) ont un crayon :
 *     le mode édition ajoute « Ajouter », et chaque mini-carte s'ouvre en formulaire.
 *
 * Montée dans les deux consoles (téléphone et ordinateur), sous leur `Ctx`. Les calculs sont
 * dans `data/evenements.ts`, la lecture et l'écriture dans `data/evenementsFirestore.ts`.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useAcces } from '../acces/Acces'
import {
  avecEvenement,
  basculeAnnulation,
  dateLocale,
  erreurEvenement,
  estRecurrent,
  EVENEMENTS_MAX,
  evenementVide,
  heureLocale,
  heureValide,
  icsOccurrence,
  memeHeureQueServeur,
  minuitLocalDe,
  NOM_MAX,
  NOTE_MAX,
  nouvelId,
  sansEvenement,
  semaineAgenda,
  TYPES_EVENEMENT,
  versLocale,
  versServeur,
  type Evenement,
  type Occurrence,
  type SaisieLocale,
  type TypeEvenement,
} from '../data/evenements'
import { enregistreAgenda, useAgenda } from '../data/evenementsFirestore'
import { lundiDe } from '../data/ligue'
import { formatDate, majuscule, nomDuJour, t, type Cle } from '../i18n'
import { useCtx } from '../mobile/selection'
import { ChampHeure } from '../ui/ChampHeure'
import '../refonte/refonte.css'
import './evenements.css'

// ──────────────────────────────────────────────────────────────── les libellés

const CLE_TYPE: Record<TypeEvenement, Cle> = {
  marechal: 'accueil.ev-marechal',
  tempete: 'accueil.ev-tempete',
  zombie: 'accueil.ev-zombie',
  autre: 'evenements.autre',
}

/** Le nom affiché : le type traduit, ou le nom tapé ; la précision derrière un point. */
export function nomEvenement(e: Evenement): string {
  if (e.type === 'autre') return e.nom || t('evenements.autre')
  return e.nom ? `${t(CLE_TYPE[e.type])} · ${e.nom}` : t(CLE_TYPE[e.type])
}

/** « mar. 22 déc. » d'un jour de jeu. */
const libelleDateServeur = (date: string) =>
  formatDate(Date.parse(`${date}T12:00:00Z`), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })

/** Le fuseau du navigateur, pour le dire en clair (« Europe/Paris »). */
const fuseau = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || ''
  } catch {
    return ''
  }
}

// ──────────────────────────────────────────────────────────────── le rappel

/**
 * Le rappel d'agenda (.ics, alerte 10 min avant) : feuille de partage du système quand elle
 * accepte un fichier, sinon téléchargement. Rend vrai si le fichier a été téléchargé.
 */
export async function ajouteRappel(o: Occurrence): Promise<boolean> {
  const titre = `${nomEvenement(o.ev)} — LWScout`
  const ics = icsOccurrence(o, titre, o.ev.note || 'LWScout', Date.now())
  const fichier = new File([ics], 'evenement-lwscout.ics', { type: 'text/calendar' })
  try {
    if (navigator.canShare?.({ files: [fichier] })) {
      await navigator.share({ files: [fichier], title: titre })
      return false
    }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return false
  }
  const url = URL.createObjectURL(fichier)
  const a = document.createElement('a')
  a.href = url
  a.download = 'evenement-lwscout.ics'
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return true
}

const Icone = ({ d, taille = 18 }: { d: string; taille?: number }) => (
  <svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)
const CRAYON = 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'
const PLUS = 'M12 5v14M5 12h14'
const CLOCHE = 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0'
const CALENDRIER = 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z'

// ──────────────────────────────────────────────────────────────── la page

interface Ouverture {
  ev: Evenement
  nouveau: boolean
  /** L'occurrence d'où l'on vient (pour « annuler ce jour seulement »). */
  occurrence: Occurrence | null
}

export function PageEvenements() {
  const ctx = useCtx()
  const { admin } = useAcces()
  const allianceId = ctx.alliance?.allianceId ?? ''
  const agenda = useAgenda(allianceId)
  const [edition, setEdition] = useState(false)
  const [ouvert, setOuvert] = useState<Ouverture | null>(null)
  const [note, setNote] = useState('')
  // Téléphone : les jours passés de la semaine se replient (un tap les rouvre).
  const [deplies, setDeplies] = useState<Set<number>>(() => new Set())

  const lundi = lundiDe(ctx.ouverte)
  const semaine = useMemo(() => (lundi === null ? [] : semaineAgenda(agenda.liste, lundi)), [agenda.liste, lundi])
  const aujourdhui = minuitLocalDe(ctx.maintenant)
  const total = semaine.reduce((s, j) => s + j.occurrences.length, 0)

  useEffect(() => {
    if (!admin) setEdition(false)
  }, [admin])

  if (!allianceId)
    return (
      <div className="rf ev">
        <section className="card rf-vide">
          <div className="rf-vide-texte">{t('evenements.sans-alliance')}</div>
        </section>
      </div>
    )

  const enregistre = async (liste: Evenement[]): Promise<string | null> => enregistreAgenda(allianceId, liste)

  const ouvre = (o: Occurrence) => setOuvert({ ev: o.ev, nouveau: false, occurrence: o })
  const ajoute = () => {
    const ev = evenementVide(nouvelId(agenda.liste))
    // Un nouvel événement part sur le jour de jeu d'aujourd'hui.
    setOuvert({ ev: { ...ev, jours: [(new Date(ctx.maintenant - 2 * 3_600_000).getUTCDay() + 6) % 7] }, nouveau: true, occurrence: null })
  }

  return (
    <div className="rf ev">
      <div className="ev-barre">
        <p className="ev-fuseau">
          <Icone d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 6v6l4 2" taille={16} />
          <span>{t('evenements.heure-locale', { fuseau: fuseau() || '—' })}</span>
        </p>
        {admin && (
          <div className="ev-actions">
            {edition && (
              <button type="button" className="savebtn" onClick={ajoute} disabled={agenda.liste.length >= EVENEMENTS_MAX} title={agenda.liste.length >= EVENEMENTS_MAX ? t('evenements.limite') : undefined}>
                <Icone d={PLUS} />
                {t('evenements.ajouter')}
              </button>
            )}
            <button type="button" className={`rf-bouton ev-crayon${edition ? ' on' : ''}`} aria-pressed={edition} onClick={() => setEdition(!edition)}>
              <Icone d={edition ? 'M20 6 9 17l-5-5' : CRAYON} />
              {edition ? t('evenements.terminer') : t('evenements.modifier')}
            </button>
          </div>
        )}
      </div>

      {note && <div className="rf-alerte rouge">{note}</div>}

      {agenda.statut === 'chargement' ? (
        <section className="card rf-vide">
          <div className="rf-vide-texte">{t('evenements.lecture')}</div>
        </section>
      ) : agenda.statut === 'erreur' ? (
        <div className="rf-alerte ambre">{t('evenements.erreur')}</div>
      ) : (
        <>
          {agenda.liste.length === 0 && (
            <section className="card ev-vide">
              <span className="rf-icone" aria-hidden="true">
                <Icone d={CALENDRIER} taille={20} />
              </span>
              <div>
                <div className="rf-vide-titre">{t('evenements.vide-titre')}</div>
                <div className="rf-vide-texte">{admin ? t('evenements.vide-admin') : t('evenements.vide-membre')}</div>
              </div>
            </section>
          )}
          {(agenda.liste.length > 0 || total > 0) && (
            <div className="ev-semaine">
              {semaine.map((j) => {
                const estAujourdhui = j.minuit === aujourdhui
                const passe = j.minuit < aujourdhui
                return (
                  <section key={j.jour} className={`card ev-jour${estAujourdhui ? ' auj' : ''}${passe ? ' passe' : ''}${deplies.has(j.jour) ? ' deplie' : ''}`} aria-label={formatDate(j.minuit, { weekday: 'long', day: 'numeric', month: 'long' })}>
                    <header className="ev-jour-tete">
                      <span className="disp ev-jour-nom">{majuscule(formatDate(j.minuit, { weekday: 'long' }))}</span>
                      <span className="ev-jour-date">{formatDate(j.minuit, { day: 'numeric', month: 'short' })}</span>
                      {estAujourdhui && <span className="chip ev-chip-auj">{t('evenements.aujourdhui')}</span>}
                      {passe && j.occurrences.length > 0 && (
                        <button
                          type="button"
                          className="ev-deplie"
                          aria-expanded={deplies.has(j.jour)}
                          onClick={() => setDeplies((d) => { const n = new Set(d); if (n.has(j.jour)) n.delete(j.jour); else n.add(j.jour); return n })}
                        >
                          {t('evenements.n-passes', { n: j.occurrences.length })}
                          <Icone d="m6 9 6 6 6-6" taille={14} />
                        </button>
                      )}
                    </header>
                    {j.occurrences.length === 0 ? (
                      <p className="ev-rien">{t('evenements.aucun-jour')}</p>
                    ) : (
                      <div className="ev-liste">
                        {j.occurrences.map((o) => (
                          <MiniCarte
                            key={`${o.ev.id}|${o.dateServeur}`}
                            o={o}
                            maintenant={ctx.maintenant}
                            edition={edition}
                            surOuvre={() => ouvre(o)}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                )
              })}
            </div>
          )}
        </>
      )}

      {ouvert && (
        <Formulaire
          ouverture={ouvert}
          liste={agenda.liste}
          maintenant={ctx.maintenant}
          surFerme={() => setOuvert(null)}
          surEnregistre={async (liste) => {
            const err = await enregistre(liste)
            setNote(err ?? '')
            return err
          }}
        />
      )}
    </div>
  )
}

// ──────────────────────────────────────────────────────────────── une mini-carte

function MiniCarte({ o, maintenant, edition, surOuvre }: { o: Occurrence; maintenant: number; edition: boolean; surOuvre: () => void }) {
  const [telecharge, setTelecharge] = useState(false)
  const passe = o.debut < maintenant
  const local = heureLocale(o.debut)
  const serveur = o.ev.heure
  const memeHeure = memeHeureQueServeur(o.debut)
  const corps: ReactNode = (
    <>
      <span className="mono ev-heure">{local}</span>
      <span className="ev-nom" dir="auto">{nomEvenement(o.ev)}</span>
      {o.ev.note && <span className="ev-note" dir="auto">{o.ev.note}</span>}
      <span className="ev-pied">
        {!memeHeure && <span className="mono">{t('evenements.serveur', { heure: serveur })}</span>}
        {o.annulee && <span className="chip ev-chip-annule">{t('evenements.annule')}</span>}
      </span>
    </>
  )
  const classe = `ev-mini${o.annulee ? ' annulee' : ''}${passe ? ' passee' : ''}${edition ? ' editable' : ''}`
  if (edition)
    return (
      <button type="button" className={classe} onClick={surOuvre} aria-label={`${t('evenements.edition')} : ${nomEvenement(o.ev)} ${local}`}>
        {corps}
        <span className="ev-mini-crayon" aria-hidden="true">
          <Icone d={CRAYON} taille={15} />
        </span>
      </button>
    )
  return (
    <div className={classe}>
      {corps}
      {!passe && !o.annulee && (
        <button
          type="button"
          className="ev-rappel"
          aria-label={t('evenements.rappel')}
          title={telecharge ? t('accueil.rappel-telecharge') : t('evenements.rappel')}
          onClick={async () => setTelecharge(await ajouteRappel(o))}
        >
          <Icone d={CLOCHE} taille={16} />
        </button>
      )}
    </div>
  )
}

// ──────────────────────────────────────────────────────────────── le formulaire

function Formulaire({
  ouverture,
  liste,
  maintenant,
  surFerme,
  surEnregistre,
}: {
  ouverture: Ouverture
  liste: Evenement[]
  maintenant: number
  surFerme: () => void
  surEnregistre: (liste: Evenement[]) => Promise<string | null>
}) {
  const [ev, setEv] = useState<Evenement>(ouverture.ev)
  // L'heure, les jours et la date se saisissent à l'heure de l'APPAREIL ; la base garde
  // l'heure serveur (demande d'Anthony du 2026-12-20).
  const [saisie, setSaisie] = useState<SaisieLocale>(() => versLocale(ouverture.ev, maintenant))
  const [unique, setUnique] = useState(Boolean(ouverture.ev.date))
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const [confirme, setConfirme] = useState(false)
  const maj = (p: Partial<Evenement>) => {
    setEv((e) => ({ ...e, ...p }))
    setErreur('')
  }
  const majSaisie = (p: Partial<SaisieLocale>) => {
    setSaisie((x) => ({ ...x, ...p }))
    setErreur('')
  }

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && surFerme()
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [surFerme])

  const dateSaisie = saisie.date || dateLocale(maintenant)
  const serveur = versServeur(unique ? { ...saisie, jours: [], date: dateSaisie } : { ...saisie, date: '' }, maintenant)
  const final: Evenement = { ...ev, ...serveur }

  // L'aperçu « soit 19:00 serveur », sauf pour un joueur déjà à l'heure du serveur.
  const apercu = heureValide(final.heure) && !memeHeureQueServeur(maintenant) ? final.heure : ''

  const envoie = async (nouvelle: Evenement[]) => {
    setEnvoi(true)
    const err = await surEnregistre(nouvelle)
    setEnvoi(false)
    if (err) setErreur(err)
    else surFerme()
  }

  const enregistrer = () => {
    const e = erreurEvenement(final)
    if (e) return setErreur(t(e))
    void envoie(avecEvenement(liste, final))
  }

  const occ = ouverture.occurrence
  const peutAnnulerJour = !ouverture.nouveau && occ && estRecurrent(ouverture.ev) && occ.debut >= minuitLocalDe(maintenant)

  // Rendu dans la racine de la console (`.lw` / `.lwd`, qui porte les couleurs), hors des
  // pages : une page qui glisse ne doit pas emporter le dialogue avec elle.
  const ancre = useRef<HTMLElement | null>(null)
  if (!ancre.current) ancre.current = (document.querySelector('.lw, .lwd') as HTMLElement | null) ?? document.body
  return createPortal(
    <div className="rf ev-voile" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && surFerme()}>
      <div className="ev-dialogue card" role="dialog" aria-modal="true" aria-label={ouverture.nouveau ? t('evenements.nouveau') : t('evenements.edition')}>
        <header className="ev-dialogue-tete">
          <button type="button" className="ev-x" onClick={surFerme} aria-label={t('evenements.fermer')}>
            <Icone d="M18 6 6 18M6 6l12 12" />
          </button>
          <h2 className="rf-titre">{ouverture.nouveau ? t('evenements.nouveau') : t('evenements.edition')}</h2>
          <button type="button" className="ev-ok" onClick={enregistrer} disabled={envoi} aria-label={t('evenements.enregistrer')} title={t('evenements.enregistrer')}>
            <Icone d="M20 6 9 17l-5-5" taille={20} />
          </button>
        </header>

        <div className="ev-form">
          <div>
            <span className="rf-label">{t('evenements.type')}</span>
            <div className="ev-puces">
              {TYPES_EVENEMENT.map((ty) => (
                <button key={ty} type="button" className={`ev-puce${ev.type === ty ? ' on' : ''}`} aria-pressed={ev.type === ty} onClick={() => maj({ type: ty })}>
                  {t(CLE_TYPE[ty])}
                </button>
              ))}
            </div>
          </div>

          <label>
            <span className="rf-label">{ev.type === 'autre' ? t('evenements.nom-autre') : t('evenements.precision')}</span>
            <input className="rf-champ texte" value={ev.nom} maxLength={NOM_MAX} onChange={(e) => maj({ nom: e.target.value })} placeholder={ev.type === 'autre' ? t('evenements.nom-ex') : t('evenements.precision-ex')} />
          </label>

          <label>
            <span className="rf-label">{t('heure.locale')}</span>
            <div className="rf-rangee">
              <ChampHeure valeur={saisie.heure} surChange={(heure) => majSaisie({ heure })} libelle={t('heure.locale')} className="ev-heure-champ" />
              {apercu && <span className="ev-apercu">{t('heure.soit-serveur', { heure: apercu })}</span>}
            </div>
          </label>

          <div>
            <span className="rf-label">{t('evenements.repetition')}</span>
            <div className="ev-puces">
              <button type="button" className={`ev-puce${!unique ? ' on' : ''}`} aria-pressed={!unique} onClick={() => { setUnique(false); setErreur('') }}>
                {t('evenements.chaque-semaine')}
              </button>
              <button type="button" className={`ev-puce${unique ? ' on' : ''}`} aria-pressed={unique} onClick={() => { setUnique(true); setErreur('') }}>
                {t('evenements.une-fois')}
              </button>
            </div>
          </div>

          {unique ? (
            <label>
              <span className="rf-label">{t('evenements.date')}</span>
              <input type="date" className="rf-champ ev-date-champ" value={dateSaisie} onChange={(e) => majSaisie({ date: e.target.value })} />
            </label>
          ) : (
            <div>
              <span className="rf-label">{t('evenements.jours')}</span>
              <div className="ev-jours">
                {Array.from({ length: 7 }, (_, i) => {
                  const on = saisie.jours.includes(i)
                  return (
                    <button
                      key={i}
                      type="button"
                      className={`ev-jour-puce${on ? ' on' : ''}`}
                      aria-pressed={on}
                      onClick={() => majSaisie({ jours: on ? saisie.jours.filter((x) => x !== i) : [...saisie.jours, i].sort() })}
                    >
                      {nomDuJour(i, 'court')}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          <label>
            <span className="rf-label">{t('evenements.note')}</span>
            <input className="rf-champ texte" value={ev.note} maxLength={NOTE_MAX} onChange={(e) => maj({ note: e.target.value })} placeholder={t('evenements.note-ex')} />
          </label>

          {erreur && <div className="rf-alerte rouge">{erreur}</div>}

          {!ouverture.nouveau && (
            <div className="ev-secondaires">
              {peutAnnulerJour && occ && (
                <button
                  type="button"
                  className="rf-bouton"
                  disabled={envoi}
                  onClick={() => void envoie(basculeAnnulation(liste, ouverture.ev.id, occ.dateServeur, maintenant))}
                >
                  {occ.annulee
                    ? t('evenements.retablir-jour', { date: libelleDateServeur(occ.dateServeur) })
                    : t('evenements.annuler-jour', { date: libelleDateServeur(occ.dateServeur) })}
                </button>
              )}
              <button
                type="button"
                className={`rf-bouton ev-supprimer${confirme ? ' confirme' : ''}`}
                disabled={envoi}
                onClick={() => (confirme ? void envoie(sansEvenement(liste, ouverture.ev.id)) : setConfirme(true))}
              >
                {confirme ? t('evenements.confirmer-suppression') : t('evenements.supprimer')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    ancre.current,
  )
}
