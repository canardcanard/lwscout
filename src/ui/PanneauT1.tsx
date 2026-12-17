/**
 * LE T1 DES MEMBRES, POUR UNE LIGUE — sur la page Puissance (import / export) et, en simple
 * report, dans la page Train.
 *
 * L'import écrit tout de suite dans Firestore (`reglages/t1.ts`) : une écriture par
 * fichier importé, fusionnée avec ce qui était déjà enregistré.
 */

import { useAcces } from '../acces/Acces'
import { useMemo, useRef, useState } from 'react'
import { duree, nombre } from '../data/format'
import { useHorloge, usePuissances } from '../data/hooks'
import { ligueDe } from '../data/ligue'
import { puissancesDe } from '../data/membres'
import { gabaritT1, lisImportT1 } from '../data/train'
import type { SemaineVs } from '../data'
import { oublieT1Local, t1Local, useT1 } from '../reglages/t1'
import { BoutonCopier, TeteTableau } from './BoutonCopier'
import { Avertissement, Vide } from './Briques'
import { toast } from './Toast'

/**
 * LES MEMBRES À QUI DEMANDER UN T1 : ceux des relevés de puissance de la ligue, sinon du
 * dernier relevé de puissance, sinon de la dernière semaine VS. Le nom retenu est le plus
 * récent.
 */
function useMembresLigue(alliance: string, ligue: number, vs: SemaineVs[]) {
  const puiss = usePuissances()
  return useMemo(() => {
    const docs = [...puissancesDe(puiss.donnees, alliance).entries()].sort(([a], [b]) =>
      a.localeCompare(b),
    )
    const dansLigue = docs.filter(([iso]) => ligueDe(iso)?.ligue === ligue)
    const sources = dansLigue.length ? dansLigue : docs.slice(-1)
    const out = new Map<string, string>()
    for (const [, d] of sources)
      for (const [uid, m] of Object.entries(d.membres)) out.set(uid, m.nom || uid)
    if (out.size === 0) {
      const dernier = [...vs].sort((a, b) => a.semaineIso.localeCompare(b.semaineIso)).pop()
      for (const j of Object.values(dernier?.jours ?? {}).flatMap((r) => r.joueurs)) {
        if (j.alliance_id === dernier?.allianceId) out.set(j.uid, j.nom || j.uid)
      }
    }
    return [...out.entries()]
      .map(([uid, nom]) => ({ uid, nom }))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }))
  }, [puiss.donnees, alliance, ligue, vs])
}

function telecharge(nom: string, contenu: string) {
  const url = URL.createObjectURL(new Blob([contenu], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nom
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * `report` : la page Train, qui ne fait que montrer le T1 enregistré. L'import et l'export
 * vivent sur la page Puissance.
 */
export function PanneauT1({
  alliance,
  ligue,
  vs,
  report = false,
}: {
  alliance: string
  ligue: number
  vs: SemaineVs[]
  report?: boolean
}) {
  const maintenant = useHorloge(30_000)
  const membres = useMembresLigue(alliance, ligue, vs)
  const t1 = useT1(alliance, ligue)
  const { dossier, statut } = t1
  const fichier = useRef<HTMLInputElement>(null)
  const [rapport, setRapport] = useState<{
    inconnus: string[]
    illisibles: string[]
  } | null>(null)
  const [local, setLocal] = useState(() => t1Local(alliance, ligue))
  const [localDe, setLocalDe] = useState(`${alliance}|${ligue}`)
  if (localDe !== `${alliance}|${ligue}`) {
    setLocalDe(`${alliance}|${ligue}`)
    setLocal(t1Local(alliance, ligue))
  }
  const occupe = statut.etat === 'lecture' || statut.etat === 'ecriture'
  // L'IMPORT est réservé à l'administration ; le tableau et l'export restent à tous.
  const { admin } = useAcces()

  // Les membres, plus ceux qui ont une valeur enregistrée mais ne sont plus dans les relevés.
  const lignes = useMemo(() => {
    const connus = new Set(membres.map((m) => m.uid))
    const partis = Object.keys(dossier.valeurs)
      .filter((uid) => !connus.has(uid))
      .map((uid) => ({ uid, nom: dossier.noms[uid] ?? uid }))
    return [...membres, ...partis].map((m) => ({
      ...m,
      t1: dossier.valeurs[m.uid] ?? null,
    }))
  }, [membres, dossier])
  const renseignes = lignes.filter((l) => l.t1 !== null).length

  const exporte = () => {
    telecharge(`T1_S${ligue}.csv`, gabaritT1(membres, dossier.valeurs))
    toast(`Gabarit de ${membres.length} joueur(s) téléchargé.`)
  }

  const importe = async (f: File) => {
    const r = lisImportT1(await f.text(), lignes)
    const n = Object.keys(r.valeurs).length
    setRapport(r.inconnus.length || r.illisibles.length ? r : null)
    if (n === 0) {
      toast('Aucune valeur T1 reconnue dans ce fichier.', 'erreur')
      return
    }
    const noms = Object.fromEntries(
      lignes.filter((l) => l.uid in r.valeurs).map((l) => [l.uid, l.nom]),
    )
    const ok = await t1.importe(r.valeurs, noms)
    toast(
      ok
        ? `T1 enregistré pour ${n} joueur(s) sur la ligue S${ligue}.`
        : 'Import non enregistré : voir le message au-dessus du tableau.',
      ok ? 'ok' : 'erreur',
    )
  }

  const envoieLocal = async () => {
    if (!local) return
    const ok = await t1.importe(local.valeurs, local.noms)
    if (ok) {
      oublieT1Local(alliance, ligue)
      setLocal(null)
      toast(`T1 de ${Object.keys(local.valeurs).length} joueur(s) enregistré(s).`, 'ok')
    }
  }

  return (
    <>
      {report ? (
        <p className="tertiaire" style={{ fontSize: 12, margin: '0 0 12px' }}>
          Report du T1 enregistré pour la ligue S{ligue}. Il s’importe depuis la page{' '}
          <a href="#puissance">Puissance</a>, onglet T1.
          {dossier.importeAt !== null &&
            ` Dernier import il y a ${duree(maintenant - dossier.importeAt)}.`}
        </p>
      ) : (
        <div className="carte" style={{ marginBottom: 12 }}>
          <div className="rangee" style={{ alignItems: 'center' }}>
            <button
              type="button"
              className="bouton"
              onClick={exporte}
              disabled={membres.length === 0}
            >
              Exporter le gabarit
            </button>
            <button
              type="button"
              className="bouton primaire"
              onClick={() => fichier.current?.click()}
              disabled={!admin || !t1.lu || occupe}
              title={
                !admin
                  ? 'Réservé aux R4/R5 de l’alliance (ou à une dérogation).'
                  : t1.lu
                    ? undefined
                    : 'Le T1 enregistré doit d’abord être lu.'
              }
            >
              {!admin ? '🔒 Importer' : statut.etat === 'ecriture' ? 'Enregistrement…' : 'Importer'}
            </button>
            <input
              ref={fichier}
              type="file"
              accept=".csv,.tsv,.txt,text/csv"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void importe(f)
                e.target.value = ''
              }}
            />
            {Object.keys(dossier.valeurs).length > 0 && (
              <button
                type="button"
                className="bouton"
                disabled={!admin || occupe}
                onClick={() => {
                  if (window.confirm(`Effacer les T1 de la ligue S${ligue} ?`)) void t1.efface()
                }}
              >
                Effacer
              </button>
            )}
            <span className="tertiaire" style={{ fontSize: 11.5 }}>
              Le gabarit a deux colonnes, <strong>Joueur</strong> (prérempli) et <strong>T1</strong>
              . Remplis-le, puis importe-le : la valeur vaut pour toute la ligue S{ligue} et elle
              est enregistrée dans Firestore tout de suite. Un joueur laissé vide garde sa valeur.
              {dossier.importeAt !== null &&
                ` Dernier import il y a ${duree(maintenant - dossier.importeAt)}.`}
            </span>
          </div>
        </div>
      )}

      {statut.etat === 'erreur' && (
        <Avertissement ton="rouge">
          {statut.message}{' '}
          {!t1.lu && (
            <button type="button" className="bouton" onClick={t1.relis}>
              Réessayer
            </button>
          )}
        </Avertissement>
      )}

      {!report && admin && local && t1.lu && (
        <Avertissement ton="ambre">
          {Object.keys(local.valeurs).length} T1 importé(s) avant ce changement sont restés dans ce
          navigateur, sans être enregistrés.{' '}
          <button type="button" className="bouton primaire" onClick={() => void envoieLocal()}>
            Les enregistrer
          </button>{' '}
          <button
            type="button"
            className="bouton"
            onClick={() => {
              oublieT1Local(alliance, ligue)
              setLocal(null)
            }}
          >
            Les écarter
          </button>
        </Avertissement>
      )}

      {rapport && !report && (
        <Avertissement ton="ambre">
          {rapport.inconnus.length > 0 &&
            `Joueur(s) introuvable(s) dans l’alliance, ignoré(s) : ${rapport.inconnus.join(', ')}. `}
          {rapport.illisibles.length > 0 &&
            `Valeur T1 illisible, ignorée : ${rapport.illisibles.join(', ')}.`}
        </Avertissement>
      )}

      {lignes.length === 0 ? (
        <Vide
          ton="ambre"
          titre="Aucun membre connu"
          quoi="Aucun relevé de puissance ni de VS ne nomme les membres de l’alliance : le gabarit serait vide."
        />
      ) : (
        <>
          <TeteTableau
            compte={
              statut.etat === 'lecture'
                ? 'Lecture du T1 enregistré…'
                : `${nombre(renseignes)} T1 renseigné(s) sur ${nombre(lignes.length)}`
            }
          >
            <BoutonCopier
              quoi="joueur"
              entetes={['joueur', 't1']}
              lignes={lignes.map((l) => [l.nom, l.t1])}
            />
          </TeteTableau>
          <div className="cadre-tableau">
            <table className="donnees">
              <thead>
                <tr>
                  <th>Joueur</th>
                  <th className="num">T1</th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((l) => (
                  <tr key={l.uid}>
                    <td>
                      <span className="nom">{l.nom}</span>
                    </td>
                    <td className={`num${l.t1 === null ? ' tertiaire' : ''}`}>
                      {l.t1 === null ? '—' : nombre(l.t1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  )
}
