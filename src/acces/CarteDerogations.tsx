/**
 * « DÉROGATIONS » — dans les Réglages, les R4/R5 ouvrent l'administration à des R3 de leur
 * alliance (2026-12-17). On coche, on enregistre ; décocher puis enregistrer RÉVOQUE.
 *
 * La liste vit dans `derogations/{allianceId}`. Les règles Firestore ne laissent l'écrire
 * qu'aux R4/R5 de CETTE alliance, au super-utilisateur et au compte mot de passe : un R3 en
 * dérogation voit la liste mais ne peut pas s'en ajouter d'autres.
 *
 * Les membres proposés sont ceux du document de dons le plus récent de l'alliance — c'est
 * lui qui porte les rangs. Un R4/R5 n'est pas proposé : il administre déjà.
 *
 * ── LE SUPER-UTILISATEUR (2026-12-20) ───────────────────────────────────────────────
 *
 * Il voit l'UID de chaque membre, R4/R5 compris, avec un bouton qui le copie ; et il peut
 * ajouter à la liste un UID PERSONNALISÉ, celui d'un joueur d'une autre alliance. Cet UID
 * ouvre alors l'alliance (lecture et administration) : un R4 de deux alliances y entre avec
 * un seul UID. Les règles Firestore relisent la même liste (`derogeDe`).
 */

import { useEffect, useMemo, useState } from 'react'
import { estR4R5, libelleRang, RANG_ADMIN } from '../data/acces'
import { uidValide, UID_LONGUEUR } from '../reglages/uid'
import { useSemainesDons } from '../data/hooks'
import { alliancesDesDocs, libelleAllianceSuivie } from '../data/membres'
import { duree } from '../data/format'
import { useHorloge } from '../data/hooks'
import { enregistreDerogations, useAcces, useDerogations } from './Acces'
import { Carte, IconeEquipe } from '../refonte/briques'

export function CarteDerogations() {
  const { acces, comptes, tout, motDePasse } = useAcces()
  const dons = useSemainesDons()
  const maintenant = useHorloge(30_000)
  // Vue combinée : chaque UID R4/R5 gère la liste de son alliance.
  const gerables = comptes.filter(estR4R5).map((c) => (c.etat === 'membre' ? c.allianceId : ''))
  const peutGerer = gerables.length > 0 || tout || motDePasse
  // Le super-utilisateur et le mot de passe gèrent TOUTES les alliances : un sélecteur,
  // dont le défaut est l'alliance de leur UID. Un R4/R5 ne gère que la sienne.
  const multi = tout || motDePasse

  // L'alliance : celle de l'UID ; à défaut (super-utilisateur, mot de passe), au choix.
  const gerablesCle = gerables.join(',')
  const alliances = useMemo(
    () =>
      alliancesDesDocs(dons.donnees).filter(
        (a) => a.allianceId && (multi || gerablesCle.split(',').includes(a.allianceId)),
      ),
    [dons.donnees, multi, gerablesCle],
  )
  const [choisie, setChoisie] = useState('')
  const sienne = acces.etat === 'membre' && estR4R5(acces) ? acces.allianceId : gerables[0] ?? ''
  const allianceId =
    multi || gerables.includes(choisie) ? choisie || sienne || alliances[0]?.allianceId || '' : sienne

  const derog = useDerogations(allianceId)

  // Qui porte un UID, d'après le relevé de dons le plus récent qui le contient (toutes
  // alliances) : sert à nommer un UID ajouté à la main ou venu d'une autre alliance.
  const annuaire = useMemo(() => {
    const out = new Map<string, { nom: string; rang: number; alliance: string; allianceId: string }>()
    const docs = [...dons.donnees].sort(
      (a, b) => a.semaineIso.localeCompare(b.semaineIso) || (a.publieAt ?? 0) - (b.publieAt ?? 0),
    )
    for (const d of docs) {
      const libelle = d.alliance && d.tag ? `${d.alliance} [${d.tag}]` : d.alliance || (d.tag ? `[${d.tag}]` : '')
      for (const m of Object.values(d.membres))
        out.set(m.uid, { nom: m.nom, rang: m.rang, alliance: libelle, allianceId: d.allianceId })
    }
    return out
  }, [dons.donnees])

  // Les membres, du document de dons le plus récent de l'alliance.
  const membres = useMemo(() => {
    const doc = [...dons.donnees]
      .filter((d) => d.allianceId === allianceId)
      .sort((a, b) => b.semaineIso.localeCompare(a.semaineIso) || (b.publieAt ?? 0) - (a.publieAt ?? 0))[0]
    return doc
      ? Object.values(doc.membres).sort((a, b) => b.rang - a.rang || a.nom.localeCompare(b.nom))
      : []
  }, [dons.donnees, allianceId])

  // Le brouillon : `null` = pas touché, on montre la liste enregistrée.
  const [brouillon, setBrouillon] = useState<Record<string, string> | null>(null)
  const [cleBrouillon, setCleBrouillon] = useState(allianceId)
  if (cleBrouillon !== allianceId) {
    setCleBrouillon(allianceId)
    setBrouillon(null)
  }
  const coches = brouillon ?? derog.uids
  const sale = brouillon !== null && JSON.stringify(Object.keys(brouillon).sort()) !== JSON.stringify(Object.keys(derog.uids).sort())

  const [dit, setDit] = useState<{ ok: boolean; texte: string } | null>(null)
  const [occupe, setOccupe] = useState(false)
  const [perso, setPerso] = useState('')
  const persoConnu = uidValide(perso) ? annuaire.get(perso) : undefined

  const bascule = (uid: string, nom: string) => {
    const n = { ...coches }
    if (n[uid] !== undefined) delete n[uid]
    else n[uid] = nom
    setBrouillon(n)
    setDit(null)
  }

  const ajoutePerso = () => {
    if (!uidValide(perso)) return
    if (coches[perso] === undefined) setBrouillon({ ...coches, [perso]: persoConnu?.nom ?? '' })
    setPerso('')
    setDit(null)
  }

  const enregistre = async () => {
    setOccupe(true)
    const err = await enregistreDerogations(allianceId, coches)
    setOccupe(false)
    setDit(err ? { ok: false, texte: err } : { ok: true, texte: 'Dérogations enregistrées.' })
    if (!err) setBrouillon(null)
  }

  // Réservé aux R4/R5 (et au super-utilisateur, au mot de passe) : un R3 en dérogation
  // administre, mais ne voit pas cette liste.
  if (!peutGerer) return null

  const candidats = membres.filter((m) => m.rang < RANG_ADMIN)
  const d_office = multi ? membres.filter((m) => m.rang >= RANG_ADMIN) : []
  // Ce qu'on dit d'un UID qui n'est pas (ou plus) dans le relevé de l'alliance.
  const sousExterne = (u: string): string => {
    const a = annuaire.get(u)
    if (a && a.allianceId !== allianceId) return `${a.alliance || 'autre alliance'} · ${libelleRang(a.rang)}`
    return multi ? 'UID ajouté à la main' : 'absent du dernier relevé'
  }
  // Un uid en dérogation qui n'est plus dans le relevé (parti de l'alliance) reste visible,
  // pour pouvoir le retirer.
  const partis = Object.entries(coches).filter(([u]) => !membres.some((m) => m.uid === u))

  return (
    <Carte
      large
      titre="Dérogations"
      sous="L’administration ouverte à des R3 de l’alliance"
      icone={<IconeEquipe />}
    >
      <p className="rf-aide" style={{ marginTop: 0 }}>
        Les R4 et R5 administrent d’office. Coche les membres à qui tu ouvres aussi la
        personnalisation VS, le train, l’import T1 et les Réglages, puis enregistre. Décocher
        puis enregistrer <strong>révoque</strong>.
      </p>

      {(multi || gerables.length > 1) && alliances.length > 0 && (
        <div className="rf-rangee" style={{ marginTop: 14 }}>
          <select className="rf-select" aria-label="Alliance" value={allianceId} onChange={(e) => setChoisie(e.target.value)}>
            {alliances.map((a) => (
              <option key={a.allianceId} value={a.allianceId}>
                {libelleAllianceSuivie(a)}
              </option>
            ))}
          </select>
        </div>
      )}

      {!allianceId ? (
        <p className="rf-aide">Aucune alliance n’a encore publié de dons : rien à proposer.</p>
      ) : derog.statut === 'chargement' || dons.statut === 'chargement' ? (
        <p className="rf-aide">Chargement…</p>
      ) : (
        <>
          {derog.statut === 'erreur' && (
            <p className="rf-aide rf-ko">
              Lecture de la liste refusée : les règles Firestore ne sont peut-être pas encore
              déployées.
            </p>
          )}
          {d_office.length > 0 && (
            <>
              <p className="rf-label" style={{ marginTop: 16, marginBottom: 0 }}>
                R4 et R5 · administrent d’office
              </p>
              <div className="rf-membres rf-membres-court">
                {d_office.map((m) => (
                  <Membre key={m.uid} nom={m.nom} sous={libelleRang(m.rang)} uid={m.uid} />
                ))}
              </div>
              <p className="rf-label" style={{ marginTop: 16, marginBottom: 0 }}>
                R1 à R3 · dérogation possible
              </p>
            </>
          )}
          <div className="rf-membres">
            {candidats.map((m) => (
              <Membre
                key={m.uid}
                nom={m.nom}
                sous={libelleRang(m.rang)}
                uid={multi ? m.uid : undefined}
                on={coches[m.uid] !== undefined}
                surClic={() => bascule(m.uid, m.nom)}
              />
            ))}
            {partis.map(([u, nom]) => (
              <Membre
                key={u}
                nom={nom || annuaire.get(u)?.nom || '(sans nom)'}
                sous={sousExterne(u)}
                uid={multi ? u : undefined}
                on
                surClic={() => bascule(u, nom)}
              />
            ))}
          </div>
          {candidats.length + partis.length === 0 && (
            <p className="rf-aide">Aucun membre R1–R3 dans le dernier relevé de dons.</p>
          )}

          {multi && (
            <form
              className="rf-perso"
              onSubmit={(e) => {
                e.preventDefault()
                ajoutePerso()
              }}
            >
              <label className="rf-label" htmlFor="derog-perso">
                Ajouter un UID personnalisé
              </label>
              <div className="rf-rangee">
                <input
                  id="derog-perso"
                  className="rf-champ"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={UID_LONGUEUR}
                  placeholder={`${UID_LONGUEUR} chiffres`}
                  value={perso}
                  onChange={(e) => setPerso(e.target.value.replace(/\D/g, '').slice(0, UID_LONGUEUR))}
                />
                <button type="submit" className="rf-bouton" disabled={!uidValide(perso)}>
                  Ajouter
                </button>
              </div>
              <p className="rf-aide" style={{ marginTop: 8 }}>
                {!uidValide(perso)
                  ? 'Un joueur d’une autre alliance : son UID lui ouvre aussi celle-ci, en lecture et en administration, une fois la liste enregistrée.'
                  : coches[perso] !== undefined
                    ? 'Cet UID est déjà dans la liste.'
                    : persoConnu
                      ? `${persoConnu.nom} · ${persoConnu.alliance || 'alliance inconnue'} · ${libelleRang(persoConnu.rang)}`
                      : 'UID absent des relevés de dons : il sera ajouté sans pseudo.'}
              </p>
            </form>
          )}
          <div className="rf-rangee" style={{ marginTop: 16 }}>
            <button type="button" className="savebtn" disabled={!sale || occupe} onClick={() => void enregistre()}>
              {occupe && <span className="spin" />}
              {occupe ? 'Enregistrement' : 'Enregistrer la liste'}
            </button>
            {sale && (
              <button type="button" className="rf-bouton" onClick={() => setBrouillon(null)}>
                Annuler
              </button>
            )}
            <span style={{ fontSize: 13, color: 'var(--mu)' }}>
              {Object.keys(coches).length} en dérogation
              {derog.majAt && !sale ? ` · enregistré il y a ${duree(maintenant - derog.majAt)}` : ''}
            </span>
          </div>
          {dit && <p className={`rf-aide ${dit.ok ? 'rf-ok' : 'rf-ko'}`}>{dit.texte}</p>}
        </>
      )}
    </Carte>
  )
}

function Membre({
  nom,
  sous,
  uid,
  on,
  surClic,
}: {
  nom: string
  sous: string
  /** Affiché (et copiable) pour le super-utilisateur seulement. */
  uid?: string
  on?: boolean
  /** Absent : la tuile ne se coche pas (un R4/R5, qui administre d'office). */
  surClic?: () => void
}) {
  const corps = (
    <span style={{ minWidth: 0 }}>
      <span className="rf-membre-nom" dir="auto">
        {nom}
      </span>
      <span className="rf-membre-sous">{sous}</span>
      {uid && <span className="rf-membre-uid">{uid}</span>}
    </span>
  )
  return (
    <div className="rf-membre-boite">
      {surClic ? (
        <button
          type="button"
          className={`rf-membre${on ? ' on' : ''}${uid ? ' avec-uid' : ''}`}
          aria-pressed={!!on}
          aria-label={`Dérogation pour ${nom}`}
          onClick={surClic}
        >
          <span className="rf-coche">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12l5 5L20 7" />
            </svg>
          </span>
          {corps}
        </button>
      ) : (
        <div className={`rf-membre fixe${uid ? ' avec-uid' : ''}`}>{corps}</div>
      )}
      {uid && <BoutonCopie texte={uid} nom={nom} />}
    </div>
  )
}

/** Copie l'UID dans le presse-papiers ; une coche le confirme une seconde et demie. */
function BoutonCopie({ texte, nom }: { texte: string; nom: string }) {
  const [copie, setCopie] = useState(false)
  useEffect(() => {
    if (!copie) return
    const id = window.setTimeout(() => setCopie(false), 1500)
    return () => window.clearTimeout(id)
  }, [copie])
  const copier = async () => {
    try {
      await navigator.clipboard.writeText(texte)
    } catch {
      // Contexte sans presse-papiers asynchrone (http, vieux navigateur) : l'ancienne voie.
      const zone = document.createElement('textarea')
      zone.value = texte
      zone.style.position = 'fixed'
      zone.style.opacity = '0'
      document.body.appendChild(zone)
      zone.select()
      document.execCommand('copy')
      zone.remove()
    }
    setCopie(true)
  }
  return (
    <button
      type="button"
      className={`rf-copie${copie ? ' ok' : ''}`}
      title={copie ? 'UID copié' : 'Copier l’UID'}
      aria-label={`Copier l’UID de ${nom}`}
      onClick={() => void copier()}
    >
      {copie ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 12l5 5L20 7" />
        </svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="9" y="9" width="12" height="12" rx="2.5" />
          <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
        </svg>
      )}
    </button>
  )
}
