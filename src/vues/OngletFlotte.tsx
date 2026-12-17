/**
 * L'ONGLET « TRAIN » DE LA PAGE TRAIN — la flotte de la ligue suivante (lot 2).
 *
 *   • **Paramétrage** : quatre semaines (celles de la ligue suivante), sept jours, deux
 *     horaires, et pour chacun un Conducteur et un VIP. On choisit un classement (Vs,
 *     Dons, T1, THP, Jeu) et un rôle, puis on clique les cases : elles prennent la couleur
 *     du classement et un rang à saisir.
 *   • **Attribution des trains** : la même grille, avec le joueur que chaque case désigne
 *     dans les classements de la ligue affichée, et un récapitulatif par joueur.
 *
 * Les calculs sont dans `data/flotte.ts` ; les saisies rejoignent le brouillon de la ligue
 * (`reglages/train.ts`) et partent avec le bouton « Enregistrer ».
 */

import { useMemo, useState } from 'react'
import { PorteAdmin, useAcces } from '../acces/Acces'
import {
  CASES_MAX,
  HORAIRES_FLOTTE,
  JOURS_FLOTTE,
  ROLES,
  SEMAINES_FLOTTE,
  TYPES_CLASSEMENT,
  attribue,
  classementDons,
  classementT1,
  classementThp,
  classementVs,
  cleCase,
  infoType,
  modeleVs,
  horsTrains,
  planningTexte,
  sansExclus,
  TEXTE_MAX,
  type HorsTrains,
  parametrageVide,
  recapitulatif,
  type Attribution,
  type CaseTrain,
  type Classements,
  type ParametrageTrains,
  type Role,
  type TypeClassement,
} from '../data/flotte'
import { nombre } from '../data/format'
import { useSemainesDons, usePuissances } from '../data/hooks'
import { datesDe, isoDeLigue, ligueDe } from '../data/ligue'
import { cleAllianceDoc, puissancesDe } from '../data/membres'
import { lignesTrainVs, reglageVide } from '../data/train'
import type { SemaineVs } from '../data'
import { useT1 } from '../reglages/t1'
import { fixeCase, fixeCases, fixeHoraire, useDossier } from '../reglages/train'
import { BoutonCopier, TeteTableau } from '../ui/BoutonCopier'
import { Avertissement, Vide } from '../ui/Briques'
import { IconeCopier } from '../ui/Icones'
import { toast } from '../ui/Toast'
import { Segments } from '../ui/Segments'

type Sous = 'attribution' | 'parametrage'
let sousMemoire: Sous = 'attribution'
let typeMemoire: TypeClassement = 'vs'
let roleMemoire: Role = 'c'

/** Les classements de la ligue affichée, tels que l'attribution les lit. */
function useClassements(
  alliance: string,
  ligue: number,
  vs: SemaineVs[],
): { classements: Classements; exclus: HorsTrains[] } {
  const dossier = useDossier(alliance, ligue)
  const dons = useSemainesDons()
  const puiss = usePuissances()
  const t1 = useT1(alliance, ligue)
  return useMemo(() => {
    const dansLigue = (iso: string) => ligueDe(iso)?.ligue === ligue
    const semainesVs = vs
      .filter((s) => dansLigue(s.semaineIso))
      .map((s) => ({
        semaine: ligueDe(s.semaineIso)?.semaine ?? 0,
        lignes: lignesTrainVs(
          s,
          dossier.semaines[s.semaineIso] ?? reglageVide(),
          dossier.objectifs,
        ),
      }))
    const exclus = horsTrains(semainesVs)
    const tous: Classements = {
      vs: classementVs(semainesVs.map((s) => s.lignes)),
      dons: classementDons(
        dons.donnees.filter((d) => cleAllianceDoc(d) === alliance && dansLigue(d.semaineIso)),
      ),
      t1: classementT1(t1.dossier.valeurs, t1.dossier.noms),
      thp: classementThp(
        [...puissancesDe(puiss.donnees, alliance).values()].filter((d) => dansLigue(d.semaineIso)),
      ),
    }
    return { classements: sansExclus(tous, exclus), exclus }
  }, [alliance, ligue, vs, dossier, dons.donnees, puiss.donnees, t1.dossier])
}

export function OngletFlotte({
  alliance,
  ligue,
  vs,
}: {
  alliance: string
  ligue: number
  vs: SemaineVs[]
}) {
  const [sous, setSous] = useState(sousMemoire)
  const { admin } = useAcces()
  const dossier = useDossier(alliance, ligue)
  const p = dossier.trains ?? parametrageVide()
  const { classements, exclus } = useClassements(alliance, ligue, vs)
  const suivante = ligue + 1

  return (
    <>
      <div className="rangee" style={{ marginBottom: 12, alignItems: 'center' }}>
        <Segments<Sous>
          label="Train"
          valeur={sous}
          surChoix={(s) => {
            sousMemoire = s
            setSous(s)
          }}
          options={[
            ['attribution', 'Attribution des trains'],
            ['parametrage', admin ? 'Paramétrage' : '🔒 Paramétrage'],
          ]}
        />
        <span className="tertiaire" style={{ fontSize: 11.5 }}>
          Flotte de la ligue <strong>S{suivante}</strong>, rangs lus dans les classements de la
          ligue <strong>S{ligue}</strong>.
        </span>
      </div>
      {sous === 'parametrage' ? (
        <PorteAdmin quoi="le paramétrage des trains">
          <Parametrage alliance={alliance} ligue={ligue} p={p} />
        </PorteAdmin>
      ) : (
        <AttributionFlotte ligue={ligue} p={p} classements={classements} exclus={exclus} />
      )}
    </>
  )
}

// ──────────────────────────────────────────────────────────────── la grille

const fond = (t: TypeClassement) => `${infoType(t).couleur}40`
const bord = (t: TypeClassement) => `inset 3px 0 0 ${infoType(t).couleur}`

function Grille({
  ligue,
  semaine,
  horaires,
  entete,
  cellule,
  action,
}: {
  ligue: number
  semaine: number
  horaires: string[]
  action?: React.ReactNode
  entete?: (h: number) => React.ReactNode
  cellule: (jour: number, horaire: number, role: Role) => React.ReactNode
}) {
  const iso = isoDeLigue(ligue + 1, semaine)
  return (
    <div className="carte flotte-semaine">
      <div className="tete-flotte">
        <h3>
          S{ligue + 1} – Semaine {semaine} <span className="tertiaire">· {datesDe(iso)}</span>
        </h3>
        {action}
      </div>
      <div className="cadre-tableau">
        <table className="donnees table-flotte">
          <thead>
            <tr>
              <th rowSpan={2}>Jour</th>
              {Array.from({ length: HORAIRES_FLOTTE }, (_, h) => (
                <th key={h} colSpan={2} className="horaire">
                  {entete ? entete(h) : horaires[h] || `Horaire ${h + 1}`}
                </th>
              ))}
            </tr>
            <tr>
              {Array.from({ length: HORAIRES_FLOTTE }, (_, h) =>
                ROLES.map((r) => <th key={`${h}${r.cle}`}>{r.libelle}</th>),
              )}
            </tr>
          </thead>
          <tbody>
            {JOURS_FLOTTE.map((nom, j) => (
              <tr key={nom}>
                <td>{nom}</td>
                {Array.from({ length: HORAIRES_FLOTTE }, (_, h) =>
                  ROLES.map((r) => cellule(j, h, r.cle)),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ──────────────────────────────────────────────────────────────── le paramétrage

function Parametrage({
  alliance,
  ligue,
  p,
}: {
  alliance: string
  ligue: number
  p: ParametrageTrains
}) {
  const [type, setType] = useState(typeMemoire)
  const [role, setRole] = useState(roleMemoire)
  const posees = Object.keys(p.cases).length

  const clique = (cle: string, actuelle: CaseTrain | undefined) => {
    if (actuelle?.type === type) return
    fixeCase(alliance, ligue, cle, { type, rang: null })
  }

  return (
    <>
      <div className="carte barre-flotte">
        <div className="segments segments-types" role="group" aria-label="Classement">
          {TYPES_CLASSEMENT.map((t) => (
            <button
              key={t.cle}
              type="button"
              className="segment"
              aria-pressed={t.cle === type}
              style={
                t.cle === type
                  ? { background: t.couleur, color: '#0d1117' }
                  : { boxShadow: `inset 0 -2px 0 ${t.couleur}` }
              }
              onClick={() => {
                typeMemoire = t.cle
                setType(t.cle)
              }}
            >
              {t.libelle}
            </button>
          ))}
        </div>
        <Segments<Role>
          label="Rôle"
          valeur={role}
          surChoix={(r) => {
            roleMemoire = r
            setRole(r)
          }}
          options={ROLES.map((r) => [r.cle, r.libelle])}
        />
        <select
          className="select-modele"
          value=""
          aria-label="Appliquer un modèle"
          title="Défaut TsWs — Horaire 1 : Conducteur #1…#24, VIP #49…#72 ; Horaire 2 : Conducteur #25…#48, VIP #1…#24 ; dimanche : Jeu. Tout dans le classement Vs."
          onChange={(e) => {
            const choix = e.target.value
            if (choix !== 'tsws') return
            if (
              posees === 0 ||
              window.confirm(
                `Appliquer « Défaut TsWs » remplace les ${posees} case(s) déjà posée(s). Continuer ?`,
              )
            )
              fixeCases(alliance, ligue, modeleVs())
          }}
        >
          <option value="" disabled>
            Appliquer un modèle
          </option>
          <option value="tsws">Défaut TsWs</option>
        </select>
        <span className="tertiaire" style={{ fontSize: 11.5 }}>
          Clique une case {role === 'c' ? 'Conducteur' : 'VIP'} pour lui donner le classement{' '}
          <strong>{infoType(type).libelle}</strong>, puis saisis le rang. {nombre(posees)} case(s)
          posée(s) sur {CASES_MAX}.
        </span>
      </div>

      {Array.from({ length: SEMAINES_FLOTTE }, (_, i) => i + 1).map((s) => (
        <Grille
          key={s}
          ligue={ligue}
          semaine={s}
          horaires={p.horaires}
          entete={(h) => (
            <input
              className="champ-horaire"
              value={p.horaires[h] ?? ''}
              placeholder={`Horaire ${h + 1}`}
              aria-label={`Horaire ${h + 1}`}
              onChange={(e) => fixeHoraire(alliance, ligue, h, e.target.value)}
            />
          )}
          cellule={(j, h, r) => {
            const cle = cleCase(s, j, h, r)
            const c = p.cases[cle]
            const grisee = r !== role
            return (
              <td
                key={cle}
                className={`case-flotte${grisee ? ' grisee' : ' cliquable'}`}
                style={c ? { background: fond(c.type), boxShadow: bord(c.type) } : undefined}
                onClick={grisee ? undefined : () => clique(cle, c)}
              >
                {c && (
                  <span className="contenu-case" onClick={(e) => e.stopPropagation()}>
                    <span className="etiquette-type">{infoType(c.type).libelle} #</span>
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={c.rang ?? ''}
                      disabled={grisee}
                      aria-label="Rang"
                      onChange={(e) => {
                        const n = Number(e.target.value)
                        fixeCase(alliance, ligue, cle, {
                          type: c.type,
                          rang: e.target.value && Number.isInteger(n) && n > 0 ? n : null,
                        })
                      }}
                    />
                    {!grisee && (
                      <button
                        type="button"
                        className="vider-case"
                        title="Vider la case"
                        onClick={() => fixeCase(alliance, ligue, cle, null)}
                      >
                        ×
                      </button>
                    )}
                  </span>
                )}
              </td>
            )
          }}
        />
      ))}
    </>
  )
}

// ──────────────────────────────────────────────────────────────── l'attribution

function dit(a: Attribution, c: CaseTrain): string {
  switch (a.etat) {
    case 'joueur':
      return a.nom
    case 'jeu':
      return c.rang === null ? 'désigné en jeu' : `désigné en jeu (#${c.rang})`
    case 'sans-rang':
      return 'rang à saisir'
    case 'hors-classement':
      return `personne (${a.taille} classé${a.taille > 1 ? 's' : ''})`
  }
}

async function copieTexte(texte: string) {
  try {
    await navigator.clipboard.writeText(texte)
    toast(`Planning copié : ${texte.length} caractère(s) sur ${TEXTE_MAX}.`)
  } catch {
    toast('Le navigateur a refusé l’accès au presse-papier — rien n’a été copié.', 'erreur')
  }
}

function AttributionFlotte({
  ligue,
  p,
  classements,
  exclus,
}: {
  ligue: number
  p: ParametrageTrains
  classements: Classements
  exclus: HorsTrains[]
}) {
  const recap = useMemo(() => recapitulatif(p, classements), [p, classements])

  if (Object.keys(p.cases).length === 0)
    return (
      <Vide
        titre="Aucune case paramétrée"
        quoi={`Ouvre « Paramétrage » pour choisir, jour par jour, quel classement de la ligue S${ligue} désigne le Conducteur et le VIP de chaque train.`}
      />
    )

  return (
    <>
      <p className="tertiaire" style={{ fontSize: 12, margin: '0 0 12px' }}>
        Classements de la ligue S{ligue} :{' '}
        {(['vs', 'dons', 't1', 'thp'] as const)
          .map((t) => `${infoType(t).libelle} ${classements[t].length}`)
          .join(' · ')}{' '}
        joueur(s). Égalité départagée par le nom.
      </p>

      {exclus.length > 0 && (
        <Avertissement ton="ambre">
          Hors des trains, sous l’objectif minimal un jour de la ligue S{ligue} (rangs resserrés
          sans eux ; une dérogation les y remet) :{' '}
          {exclus.map((x) => `${x.nom} (${x.jours.join(', ')})`).join(' · ')}.
        </Avertissement>
      )}

      {Array.from({ length: SEMAINES_FLOTTE }, (_, i) => i + 1).map((s) => (
        <Grille
          key={s}
          ligue={ligue}
          semaine={s}
          horaires={p.horaires}
          action={
            <button
              type="button"
              className="bouton bouton-icone"
              aria-label={`Copier le planning de la semaine ${s} en texte`}
              title={`Copier le planning de la semaine en texte (${TEXTE_MAX} caractères au plus)`}
              onClick={() =>
                void copieTexte(
                  planningTexte(
                    `Trains S${ligue + 1} – Semaine ${s} (${datesDe(isoDeLigue(ligue + 1, s))})`,
                    s,
                    p,
                    classements,
                  ),
                )
              }
            >
              <IconeCopier />
            </button>
          }
          cellule={(j, h, r) => {
            const cle = cleCase(s, j, h, r)
            const c = p.cases[cle]
            if (!c)
              return (
                <td key={cle} className="case-flotte tertiaire">
                  —
                </td>
              )
            const a = attribue(c, classements)
            return (
              <td
                key={cle}
                className="case-flotte"
                style={{ background: fond(c.type), boxShadow: bord(c.type) }}
                title={a.etat === 'joueur' ? `${nombre(a.valeur)}` : undefined}
              >
                <span className="etiquette-type">
                  {infoType(c.type).libelle}
                  {c.rang !== null && ` #${c.rang}`}
                </span>
                <span className={a.etat === 'joueur' ? 'nom' : 'tertiaire'}>{dit(a, c)}</span>
              </td>
            )
          }}
        />
      ))}

      {recap.length > 0 && (
        <>
          <TeteTableau compte={`${nombre(recap.length)} joueur(s) dans la flotte`}>
            <BoutonCopier
              quoi="joueur"
              entetes={['joueur', 'conducteur', 'vip']}
              lignes={recap.map((r) => [r.nom, r.conducteur, r.vip])}
            />
          </TeteTableau>
          <div className="cadre-tableau">
            <table className="donnees">
              <thead>
                <tr>
                  <th>Joueur</th>
                  <th className="num">Conducteur</th>
                  <th className="num">VIP</th>
                  <th className="num">Total</th>
                </tr>
              </thead>
              <tbody>
                {recap.map((r) => (
                  <tr key={r.uid}>
                    <td>
                      <span className="nom">{r.nom}</span>
                    </td>
                    <td className="num">{r.conducteur}</td>
                    <td className="num">{r.vip}</td>
                    <td className="num">{r.conducteur + r.vip}</td>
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
