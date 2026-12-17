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
 */

import { useMemo, useState } from 'react'
import { estR4R5, libelleRang, RANG_ADMIN } from '../data/acces'
import { useSemainesDons } from '../data/hooks'
import { alliancesDesDocs, libelleAllianceSuivie } from '../data/membres'
import { duree } from '../data/format'
import { useHorloge } from '../data/hooks'
import { enregistreDerogations, useAcces, useDerogations } from './Acces'

export function CarteDerogations() {
  const { acces, tout, motDePasse } = useAcces()
  const dons = useSemainesDons()
  const maintenant = useHorloge(30_000)
  const peutGerer = estR4R5(acces) || tout || motDePasse
  // Le super-utilisateur et le mot de passe gèrent TOUTES les alliances : un sélecteur,
  // dont le défaut est l'alliance de leur UID. Un R4/R5 ne gère que la sienne.
  const multi = tout || motDePasse

  // L'alliance : celle de l'UID ; à défaut (super-utilisateur, mot de passe), au choix.
  const alliances = useMemo(
    () => alliancesDesDocs(dons.donnees).filter((a) => a.allianceId),
    [dons.donnees],
  )
  const [choisie, setChoisie] = useState('')
  const sienne = acces.etat === 'membre' ? acces.allianceId : ''
  const allianceId = multi
    ? choisie || sienne || alliances[0]?.allianceId || ''
    : sienne

  const derog = useDerogations(allianceId)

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

  const bascule = (uid: string, nom: string) => {
    const n = { ...coches }
    if (n[uid] !== undefined) delete n[uid]
    else n[uid] = nom
    setBrouillon(n)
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
  // Un uid en dérogation qui n'est plus dans le relevé (parti de l'alliance) reste visible,
  // pour pouvoir le retirer.
  const partis = Object.entries(coches).filter(([u]) => !membres.some((m) => m.uid === u))

  return (
    <section className="carte">
      <h2 className="carte-titre">Dérogations — l’administration ouverte à des R3</h2>
      <p className="aide">
        Les R4 et R5 administrent d’office. Coche ici les membres à qui tu ouvres aussi la
        personnalisation VS, le train, l’import T1 et les Réglages, puis enregistre. Décocher
        puis enregistrer <strong>révoque</strong>.
      </p>

      {multi && alliances.length > 0 && (
        <label className="champ" style={{ maxWidth: 360 }}>
          <span>Alliance</span>
          <select value={allianceId} onChange={(e) => setChoisie(e.target.value)}>
            {alliances.map((a) => (
              <option key={a.allianceId} value={a.allianceId}>
                {libelleAllianceSuivie(a)}
              </option>
            ))}
          </select>
        </label>
      )}

      {!allianceId ? (
        <p className="aide">Aucune alliance n’a encore publié de dons : rien à proposer.</p>
      ) : derog.statut === 'chargement' || dons.statut === 'chargement' ? (
        <p className="aide">Chargement…</p>
      ) : (
        <>
          {derog.statut === 'erreur' && (
            <p className="aide" style={{ color: 'var(--err)' }}>
              Lecture de la liste refusée : les règles Firestore ne sont peut-être pas encore
              déployées.
            </p>
          )}
          <div className="tableau-derogations">
            <table className="donnees">
              <thead>
                <tr>
                  <th style={{ width: 40 }}>Dérog.</th>
                  <th>Membre</th>
                  <th>Rang</th>
                </tr>
              </thead>
              <tbody>
                {candidats.map((m) => (
                  <tr key={m.uid}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Dérogation pour ${m.nom}`}
                        checked={coches[m.uid] !== undefined}
                        onChange={() => bascule(m.uid, m.nom)}
                      />
                    </td>
                    <td>
                      {m.nom} <span className="tertiaire num" style={{ fontSize: 11 }}>{m.uid}</span>
                    </td>
                    <td>{libelleRang(m.rang)}</td>
                  </tr>
                ))}
                {partis.map(([u, nom]) => (
                  <tr key={u}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Dérogation pour ${nom || u}`}
                        checked
                        onChange={() => bascule(u, nom)}
                      />
                    </td>
                    <td>
                      {nom || '(sans nom)'} <span className="tertiaire num" style={{ fontSize: 11 }}>{u}</span>
                    </td>
                    <td className="tertiaire">absent du dernier relevé</td>
                  </tr>
                ))}
                {candidats.length + partis.length === 0 && (
                  <tr>
                    <td colSpan={3} className="tertiaire">
                      Aucun membre R1–R3 dans le dernier relevé de dons.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="rangee" style={{ marginTop: 10 }}>
            <button
              type="button"
              className="bouton primaire"
              disabled={!sale || occupe}
              onClick={() => void enregistre()}
            >
              {occupe ? 'Enregistrement…' : 'Enregistrer la liste'}
            </button>
            {sale && (
              <button type="button" className="bouton" onClick={() => setBrouillon(null)}>
                Annuler
              </button>
            )}
            <span className="tertiaire" style={{ fontSize: 11.5 }}>
              {Object.keys(coches).length} en dérogation
              {derog.majAt && !sale ? ` · enregistré il y a ${duree(maintenant - derog.majAt)}` : ''}
            </span>
          </div>
          {dit && (
            <p className="aide" style={{ color: dit.ok ? 'var(--acc)' : 'var(--err)' }}>
              {dit.texte}
            </p>
          )}
        </>
      )}
    </section>
  )
}
