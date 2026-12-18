/**
 * TRAIN — la page de gestion de l'alliance, ligue par ligue (lot 1, demande d'Anthony du
 * 2026-12-16, sur le modèle de son classeur Google).
 *
 * En tête : l'alliance et la LIGUE. Dessous, quatre sous-onglets :
 *
 *   • **Vs** — « Personnalisation » (la semaine, son économie, le mode de chaque jour, les
 *     dérogations par joueur) et « Objectif » (le minimum du lundi au samedi) ;
 *   • **Dons** — la page Dons, telle quelle ;
 *   • **Puissance** — « T1 » (report du T1 enregistré ; il s'importe depuis la page
 *     Puissance, collection `t1`) et « THP » (la page Puissance, telle quelle) ;
 *   • **Train** — « Attribution des trains » et « Paramétrage » : la flotte de la ligue
 *     suivante (`OngletFlotte.tsx`, `data/flotte.ts`).
 *
 * Les calculs vivent dans `data/train.ts` ; les saisies dans `reglages/train.ts`, un
 * brouillon de ce navigateur jusqu'au bouton « Enregistrer » (collection `train`).
 */

import { useMemo, useState } from 'react'
import { duree, nombre, puissance } from '../data/format'
import { useHorloge, usePuissances, useSemainesDons, useSemainesVs } from '../data/hooks'
import { isoDeLigue, libelleLigue, ligueDe, liguesProposees, semaineOuverte } from '../data/ligue'
import {
  alliancesDesDocs,
  allianceSuivieRetenue,
  cleAllianceDoc,
  jourDeJeu,
  puissancesDe,
} from '../data/membres'
import {
  JOURS_OBJECTIF,
  MODES_JOUR,
  PLAFOND_ECO_JOUR,
  lignesTrainVs,
  nombreSaisi,
  objectifDuJour,
  reglageVide,
  type LigneTrainVs,
  type ModeJour,
} from '../data/train'
import { resultatsDe } from '../data/trainFirestore'
import { NOMS_JOURS, VS_JOURS, JOURS_COURTS, cleAlliance } from '../data/vs'
import type { SemaineVs } from '../data'
import { useAllianceVs } from '../reglages/allianceVs'
import { useAcces, useAllianceAutorisee } from '../acces/Acces'
import { choisisSemaine, useSemaineChoisie } from '../reglages/semaineLigue'
import {
  basculeDerogation,
  fixeEco,
  fixeMode,
  fixeObjectif,
  useDossier,
  useReglageSemaine,
  useSauvegarde,
} from '../reglages/train'
import { BoutonCopier, TeteTableau } from '../ui/BoutonCopier'
import { Avertissement, EnteteVue, Flux, Vide } from '../ui/Briques'
import { SelecteurAllianceSuivie } from '../ui/SelecteurAllianceSuivie'
import { PanneauT1 } from '../ui/PanneauT1'
import { Segments } from '../ui/Segments'
import { SelecteurLigue, SemaineSansReleve } from '../ui/SelecteurLigue'
import { toast } from '../ui/Toast'
import { OngletFlotte } from './OngletFlotte'
import { VueDons } from './VueDons'
import { VuePuissance } from './VuePuissance'

type Onglet = 'vs' | 'dons' | 'puissance' | 'train'
type OngletVs = 'perso' | 'objectif'
type OngletPuissance = 't1' | 'thp'

// Les sous-onglets survivent à un passage sur une autre page, le temps de la visite.
const memoire: { onglet: Onglet; vs: OngletVs; puissance: OngletPuissance } = {
  onglet: 'train',
  vs: 'perso',
  puissance: 't1',
}

function useOnglet<K extends keyof typeof memoire>(cle: K) {
  const [v, setV] = useState(memoire[cle])
  return [
    v,
    (x: (typeof memoire)[K]) => {
      memoire[cle] = x
      setV(x)
    },
  ] as const
}

export function VueTrain() {
  const maintenant = useHorloge(30_000)
  const vs = useSemainesVs()
  const dons = useSemainesDons()
  const puiss = usePuissances()
  const { choisie: memorisee, memorise } = useAllianceVs()
  const semaineChoisie = useSemaineChoisie()
  const [onglet, setOnglet] = useOnglet('onglet')

  const autorisee = useAllianceAutorisee()
  const alliances = useMemo(
    () =>
      alliancesDesDocs([...vs.donnees, ...dons.donnees, ...puiss.donnees]).filter(
        (a) => autorisee(a.cle),
      ),
    [vs.donnees, dons.donnees, puiss.donnees, autorisee],
  )
  const alliance = allianceSuivieRetenue(alliances, memorisee)
  const cle = alliance?.cle ?? ''

  // Toutes les semaines publiées par l'alliance, toutes collections confondues : ce sont
  // elles qui disent quelles ligues proposer.
  const semainesVs = useMemo(
    () => vs.donnees.filter((s) => cleAlliance(s) === cle),
    [vs.donnees, cle],
  )
  const toutesSemaines = useMemo(
    () => [
      ...semainesVs.map((s) => s.semaineIso),
      ...dons.donnees.filter((d) => cleAllianceDoc(d) === cle).map((d) => d.semaineIso),
      ...[...puissancesDe(puiss.donnees, cle).keys()],
    ],
    [semainesVs, dons.donnees, puiss.donnees, cle],
  )
  const publieesVs = semainesVs.map((s) => s.semaineIso)
  const courante = jourDeJeu(maintenant).semaineIso
  // Sans choix, la page s'ouvre sur la LIGUE PRÉCÉDENTE (demande d'Anthony du 2026-12-17) :
  // c'est elle qui fait la flotte de la ligue en cours. Sa dernière semaine publiée, sinon
  // sa semaine 4.
  //
  // MAIS SEULEMENT SI ELLE A UN VS (demande d'Anthony du 2026-12-18) : sans aucune semaine
  // VS publiée dans la ligue précédente, l'attribution n'aurait aucun classement à lire et
  // tomberait sur une grille vide. La page s'ouvre alors sur la ligue en cours.
  const precedente = (ligueDe(courante)?.ligue ?? 1) - 1
  const precedenteAUnVs = publieesVs.some((i) => ligueDe(i)?.ligue === precedente)
  const parDefaut =
    precedente > 0 && precedenteAUnVs
      ? (toutesSemaines
          .filter((i) => ligueDe(i)?.ligue === precedente)
          .sort()
          .pop() ?? isoDeLigue(precedente, 4))
      : courante
  const ouverte = semaineOuverte(semaineChoisie ?? parDefaut, publieesVs, courante)
  const ligue = ligueDe(ouverte)?.ligue ?? 0

  const ouvreLigue = (l: number) => {
    const dedans = toutesSemaines.filter((i) => ligueDe(i)?.ligue === l).sort()
    choisisSemaine(dedans.pop() ?? isoDeLigue(l, 1))
  }

  const charge = [vs, dons, puiss].some((f) => f.statut === 'chargement')

  return (
    <>
      <EnteteVue
        titre="Train"
        quoi="La gestion de l’alliance ligue par ligue : objectifs VS, dons et puissance. Les saisies restent un brouillon de ce navigateur jusqu’au bouton « Enregistrer », qui les écrit dans Firestore."
      />

      {alliance ? (
        <SelecteurAllianceSuivie
          alliances={alliances}
          retenue={alliance}
          surChoix={memorise}
          collection="vs, dons et puissance"
        />
      ) : (
        !charge && (
          <Vide
            ton="ambre"
            titre="Aucune alliance publiée"
            quoi="Ni `vs`, ni `dons`, ni `puissance` ne portent encore de document. Dans l’application, tire la liste vers le bas pour mettre à jour."
          />
        )
      )}

      <div className="rangee selecteur-ligue" style={{ justifyContent: 'space-between' }}>
        <label className="champ champ-en-ligne">
          <span className="tertiaire" style={{ fontSize: 11.5 }}>
            Ligue
          </span>
          <select
            value={ligue}
            onChange={(e) => ouvreLigue(Number(e.target.value))}
            aria-label="Ligue"
          >
            {liguesProposees([...toutesSemaines, courante, ouverte]).map((l) => (
              <option key={l} value={l}>
                S{l}
              </option>
            ))}
          </select>
        </label>
        <Segments<Onglet>
          label="Sous-onglet"
          valeur={onglet}
          surChoix={setOnglet}
          options={[
            ['vs', 'Vs'],
            ['dons', 'Dons'],
            ['puissance', 'Puissance'],
            ['train', 'Train'],
          ]}
        />
      </div>

      {alliance && ligue > 0 && (
        <AdminSeulement>
          <BarreEnregistrement alliance={cle} ligue={ligue} semaines={semainesVs} />
        </AdminSeulement>
      )}

      {alliance &&
        (onglet === 'vs' ? (
          <OngletVs
            flux={vs}
            alliance={cle}
            ligue={ligue}
            semaines={semainesVs}
            ouverte={ouverte}
            courante={courante}
          />
        ) : onglet === 'dons' ? (
          <VueDons integree={{ allianceCle: cle, semaine: ouverte }} />
        ) : onglet === 'puissance' ? (
          <OngletPuissance alliance={cle} ligue={ligue} ouverte={ouverte} vs={semainesVs} />
        ) : (
          <OngletFlotte alliance={cle} ligue={ligue} vs={semainesVs} />
        ))}
    </>
  )
}

/** Le motif affiché sur un champ grisé. */
const VERROU = '🔒 Réservé aux R4/R5 de l’alliance (ou à une dérogation).'

/** Rien du tout hors administration : la porte est déjà dite par le sous-onglet. */
function AdminSeulement({ children }: { children: React.ReactNode }) {
  return useAcces().admin ? <>{children}</> : null
}

// ──────────────────────────────────────────────────────────────── l'enregistrement

/**
 * « ENREGISTRER » — une écriture Firestore pour tout le dossier de la ligue (objectifs,
 * économies, modes, dérogations, T1) et les résultats calculés de ses semaines.
 * Les saisies restent un brouillon de ce navigateur tant que le bouton n'est pas pressé.
 */
function BarreEnregistrement({
  alliance,
  ligue,
  semaines,
}: {
  alliance: string
  ligue: number
  semaines: SemaineVs[]
}) {
  const maintenant = useHorloge(30_000)
  const dossier = useDossier(alliance, ligue)
  const { statut, sale, enregistreAt, aUneBase, enregistre, annule } = useSauvegarde(
    alliance,
    ligue,
  )

  const valide = async () => {
    const parSemaine: Record<string, LigneTrainVs[]> = {}
    for (const s of semaines) {
      if (ligueDe(s.semaineIso)?.ligue !== ligue) continue
      parSemaine[s.semaineIso] = lignesTrainVs(
        s,
        dossier.semaines[s.semaineIso] ?? reglageVide(),
        dossier.objectifs,
      )
    }
    if (await enregistre(resultatsDe(parSemaine))) toast(`Ligue S${ligue} enregistrée.`)
  }

  const occupe = statut.etat === 'lecture' || statut.etat === 'enregistrement'
  const etat =
    statut.etat === 'lecture'
      ? 'Lecture de la version enregistrée…'
      : statut.etat === 'enregistrement'
        ? 'Enregistrement…'
        : sale
          ? 'Modifications non enregistrées (gardées dans ce navigateur).'
          : enregistreAt
            ? `Enregistré il y a ${duree(maintenant - enregistreAt)}.`
            : 'Rien d’enregistré pour cette ligue.'

  return (
    <>
      <div className="rangee barre-enregistrement">
        <button
          type="button"
          className="bouton primaire"
          disabled={!sale || occupe}
          onClick={() => void valide()}
          title="Écrit le dossier de la ligue dans Firestore, en une seule écriture."
        >
          Enregistrer
        </button>
        {sale && aUneBase && (
          <button type="button" className="bouton" disabled={occupe} onClick={annule}>
            Annuler les modifications
          </button>
        )}
        <span className={sale ? 'non-enregistre' : 'tertiaire'} style={{ fontSize: 11.5 }}>
          {etat}
        </span>
      </div>
      {statut.etat === 'erreur' && <Avertissement ton="ambre">{statut.message}</Avertissement>}
    </>
  )
}

// ──────────────────────────────────────────────────────────────── Vs

function OngletVs({
  flux,
  alliance,
  ligue,
  semaines,
  ouverte,
  courante,
}: {
  flux: ReturnType<typeof useSemainesVs>
  alliance: string
  ligue: number
  semaines: SemaineVs[]
  ouverte: string
  courante: string
}) {
  const [sous, setSous] = useOnglet('vs')
  const semaine = semaines.find((s) => s.semaineIso === ouverte)
  return (
    <>
      <div className="rangee" style={{ marginBottom: 12 }}>
        <Segments<OngletVs>
          label="Vs"
          valeur={sous}
          surChoix={setSous}
          options={[
            ['perso', 'Personnalisation'],
            ['objectif', 'Objectif'],
          ]}
        />
      </div>
      {sous === 'objectif' ? (
        <Objectifs alliance={alliance} ligue={ligue} />
      ) : (
        <Flux
          etat={flux}
          quoi="Chargement des semaines VS..."
          titreVide="Aucune semaine publiée"
          quoiVide="La collection `vs` est vide : aucune semaine de duel n’y a encore été publiée."
        >
          {() => (
            <>
              <SelecteurLigue
                ouverte={ouverte}
                publiees={semaines.map((s) => s.semaineIso)}
                courante={courante}
                sansLigue
              />
              {semaine ? (
                <Personnalisation
                  key={semaine.id}
                  alliance={alliance}
                  ligue={ligue}
                  semaine={semaine}
                />
              ) : (
                <SemaineSansReleve iso={ouverte} courante={courante} />
              )}
            </>
          )}
        </Flux>
      )}
    </>
  )
}

/** Un champ numérique qui s'enregistre en quittant la case (ou sur Entrée). */
function ChampNombre({
  valeur,
  surValeur,
  placeholder,
  label,
  disabled,
}: {
  valeur: number | null
  surValeur: (v: number | null) => void
  placeholder?: string
  label: string
  disabled?: boolean
}) {
  const [texte, setTexte] = useState<string | null>(null)
  const affiche = texte ?? (valeur === null ? '' : nombre(valeur))
  const valide = () => {
    if (texte === null) return
    const v = nombreSaisi(texte)
    if (texte.trim() && v === null) toast(`« ${texte} » n’est pas un nombre.`, 'erreur')
    else surValeur(v)
    setTexte(null)
  }
  return (
    <input
      className="champ-nombre"
      inputMode="numeric"
      aria-label={label}
      value={affiche}
      placeholder={placeholder}
      disabled={disabled}
      title={disabled ? VERROU : undefined}
      onChange={(e) => setTexte(e.target.value)}
      onBlur={valide}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
        if (e.key === 'Escape') setTexte(null)
      }}
    />
  )
}

function Personnalisation({
  alliance,
  ligue,
  semaine,
}: {
  alliance: string
  ligue: number
  semaine: SemaineVs
}) {
  const { admin } = useAcces()
  const iso = semaine.semaineIso
  const reglage = useReglageSemaine(alliance, ligue, iso)
  const objectifs = useDossier(alliance, ligue).objectifs
  const lignes = useMemo(
    () => lignesTrainVs(semaine, reglage, objectifs),
    [semaine, reglage, objectifs],
  )
  const jours = Array.from({ length: VS_JOURS }, (_, i) => i)

  return (
    <>
      <div className="carte" style={{ marginBottom: 12 }}>
        <div className="rangee" style={{ alignItems: 'center' }}>
          <label className="champ champ-en-ligne champ-eco">
            <span>Économie de la semaine (facultatif)</span>
            <ChampNombre
              label="Économie de la semaine"
              valeur={reglage.eco}
              placeholder="aucun plafond"
              disabled={!admin}
              surValeur={(v) => fixeEco(alliance, ligue, iso, v)}
            />
          </label>
          <span className="tertiaire" style={{ fontSize: 11.5 }}>
            {reglage.eco === null
              ? 'Aucun plafond : le total de la semaine n’est pas bloqué.'
              : `Le total de chaque joueur est bloqué à ${nombre(reglage.eco)}.`}{' '}
            Un jour en <strong>Éco</strong> bloque chaque score du jour à {nombre(PLAFOND_ECO_JOUR)}
            , un jour en <strong>Push</strong> ajoute 10 %. La case à côté d’un score est la{' '}
            <strong>dérogation</strong> : cochée, un score sous l’objectif du jour (onglet Objectif)
            est remonté à l’objectif ; un score au-dessus est gardé. Ce tableau est celui que lit
            l’attribution des trains.
          </span>
        </div>
      </div>

      {!semaine.allianceId ? (
        <Avertissement ton="ambre">
          Le document <code>vs/{semaine.id}</code> ne porte pas d’
          <code>allianceId</code> : impossible de savoir quels joueurs sont les tiens.
        </Avertissement>
      ) : lignes.length === 0 ? (
        <Vide
          ton="ambre"
          titre="Aucun membre dans cette semaine"
          quoi="Le document ne porte aucun joueur de l’alliance."
        />
      ) : (
        <>
          <TeteTableau compte={`${nombre(lignes.length)} membre(s) · ${libelleLigue(iso)}`}>
            <BoutonCopier
              quoi="membre"
              entetes={['joueur', ...NOMS_JOURS, 'total']}
              lignes={lignes.map((l) => [l.nom, ...l.jours.map((c) => c.retenu), l.total])}
            />
          </TeteTableau>
          <div className="cadre-tableau">
            <table className="donnees table-train">
              <thead>
                <tr>
                  <th>Joueur</th>
                  {jours.map((i) => {
                    const obj = objectifDuJour(objectifs, i)
                    return (
                      <th key={i} className="num">
                        <div>{JOURS_COURTS[i]}</div>
                        <select
                          className="select-mode"
                          disabled={!admin}
                          title={admin ? undefined : VERROU}
                          aria-label={`Mode du ${NOMS_JOURS[i]}`}
                          value={reglage.modes[i] ?? 'normal'}
                          onChange={(e) =>
                            fixeMode(alliance, ligue, iso, i, e.target.value as ModeJour)
                          }
                        >
                          {MODES_JOUR.map((m) => (
                            <option key={m.cle} value={m.cle}>
                              {m.libelle}
                            </option>
                          ))}
                        </select>
                        <div className="tertiaire obj-jour">
                          {obj === null ? 'sans objectif' : `obj. ${puissance(obj)}`}
                        </div>
                      </th>
                    )
                  })}
                  <th className="num">Total</th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((l) => (
                  <tr key={l.uid}>
                    <td>
                      <span className="nom">{l.nom}</span>
                    </td>
                    {l.jours.map((c, i) => {
                      const sansObjectif = objectifDuJour(objectifs, i) === null
                      const sansReleve = c.brut === null
                      return (
                        <td key={i} className="num">
                          <span className="case-train">
                            <span
                              className={
                                c.atteint === null ? 'tertiaire' : c.atteint ? 'atteint' : 'manque'
                              }
                              title={
                                c.brut === null
                                  ? 'jour non relevé'
                                  : `score brut ${nombre(c.brut)}` +
                                    (c.atteint === null
                                      ? ''
                                      : c.atteint
                                        ? ' · objectif atteint'
                                        : ' · objectif manqué')
                              }
                            >
                              {c.retenu === null ? '—' : nombre(c.retenu)}
                              {c.atteint !== null && (c.atteint ? ' ✔' : ' ✘')}
                            </span>
                            <input
                              type="checkbox"
                              checked={c.derogation}
                              disabled={!admin || sansObjectif || sansReleve}
                              title={
                                !admin
                                  ? VERROU
                                  : sansReleve
                                    ? 'Jour non relevé : rien à déroger pour l’instant.'
                                    : sansObjectif
                                      ? 'Pas d’objectif ce jour-là : rien à déroger.'
                                      : 'Dérogation : compter au moins l’objectif minimal du jour'
                              }
                              aria-label={`Dérogation ${l.nom} ${NOMS_JOURS[i]}`}
                              onChange={() => basculeDerogation(alliance, ligue, iso, l.uid, i)}
                            />
                          </span>
                        </td>
                      )
                    })}
                    <td
                      className="num"
                      title={
                        l.total < l.somme
                          ? `${nombre(l.somme)} avant le plafond de la semaine`
                          : undefined
                      }
                    >
                      {nombre(l.total)}
                      {l.total < l.somme && <span className="tertiaire"> (plafonné)</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  {jours.map((i) => {
                    const cases = lignes.map((l) => l.jours[i])
                    const releve = cases.some((c) => c.retenu !== null)
                    const ok = cases.filter((c) => c.atteint).length
                    const juges = cases.filter((c) => c.atteint !== null).length
                    return (
                      <td
                        key={i}
                        className="num"
                        title={juges ? `${ok} sur ${juges} à l’objectif` : ''}
                      >
                        {releve ? nombre(cases.reduce((t, c) => t + (c.retenu ?? 0), 0)) : '—'}
                        {juges > 0 && (
                          <span className="tertiaire">
                            {' '}
                            · {ok}/{juges}
                          </span>
                        )}
                      </td>
                    )
                  })}
                  <td className="num">{nombre(lignes.reduce((t, l) => t + l.total, 0))}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </>
  )
}

function Objectifs({ alliance, ligue }: { alliance: string; ligue: number }) {
  const { admin } = useAcces()
  const objectifs = useDossier(alliance, ligue).objectifs
  return (
    <div className="carte" style={{ maxWidth: 920 }}>
      <h2 style={{ marginTop: 0 }}>Objectif minimal par jour</h2>
      <p className="tertiaire" style={{ fontSize: 11.5 }}>
        Le score qu’un joueur doit atteindre chaque jour. Il vaut pour toutes les semaines de
        l’alliance, du lundi au samedi. Un joueur sous l’objectif un seul jour de la ligue sort des
        trains (sauf dérogation). Une case vide = pas d’objectif ce jour-là.
      </p>
      <table className="donnees">
        <thead>
          <tr>
            {Array.from({ length: JOURS_OBJECTIF }, (_, i) => (
              <th key={i}>{NOMS_JOURS[i]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {Array.from({ length: JOURS_OBJECTIF }, (_, i) => (
              <td key={i} style={{ padding: '6px 8px' }}>
                <ChampNombre
                  label={`Objectif du ${NOMS_JOURS[i]}`}
                  valeur={objectifs[i] ?? null}
                  placeholder="aucun"
                  disabled={!admin}
                  surValeur={(v) => fixeObjectif(alliance, ligue, i, v)}
                />
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  )
}

// ──────────────────────────────────────────────────────────────── Puissance

/** T1 : report du T1 enregistré (il s'importe sur la page Puissance). THP : la page Puissance. */
function OngletPuissance({
  alliance,
  ligue,
  ouverte,
  vs,
}: {
  alliance: string
  ligue: number
  ouverte: string
  vs: SemaineVs[]
}) {
  const [sous, setSous] = useOnglet('puissance')
  return (
    <>
      <div className="rangee" style={{ marginBottom: 12 }}>
        <Segments<OngletPuissance>
          label="Puissance"
          valeur={sous}
          surChoix={setSous}
          options={[
            ['t1', 'T1'],
            ['thp', 'THP'],
          ]}
        />
      </div>
      {sous === 'thp' ? (
        <VuePuissance integree={{ allianceCle: alliance, semaine: ouverte }} />
      ) : (
        <PanneauT1 alliance={alliance} ligue={ligue} vs={vs} report />
      )}
    </>
  )
}
