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

import { ListeMobile } from '../ui/ListeMobile'
import { useMemo, useState } from 'react'
import { duree, nombre, puissance } from '../data/format'
import { nomDuJour, t, type Cle } from '../i18n'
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
import { NOMS_JOURS, VS_JOURS, cleAlliance } from '../data/vs'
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
        titre={t('page.train')}
        quoi={t('train.quoi')}
      />

      {alliance ? (
        <SelecteurAllianceSuivie
          alliances={alliances}
          retenue={alliance}
          surChoix={memorise}
          collection={t('train.collections')}
        />
      ) : (
        !charge && (
          <Vide
            ton="ambre"
            titre={t('train.aucune-alliance')}
            quoi={t('train.aucune-alliance-quoi')}
          />
        )
      )}

      <div className="rangee selecteur-ligue" style={{ justifyContent: 'space-between' }}>
        <label className="champ champ-en-ligne">
          <span className="tertiaire" style={{ fontSize: 11.5 }}>
            {t('ligue.ligue')}
          </span>
          <select
            value={ligue}
            onChange={(e) => ouvreLigue(Number(e.target.value))}
            aria-label={t('ligue.ligue')}
          >
            {liguesProposees([...toutesSemaines, courante, ouverte]).map((l) => (
              <option key={l} value={l}>
                S{l}
              </option>
            ))}
          </select>
        </label>
        <Segments<Onglet>
          className="onglets-principaux"
          label={t('commun.sous-onglet')}
          valeur={onglet}
          surChoix={setOnglet}
          options={[
            ['vs', 'Vs'],
            ['dons', t('page.dons')],
            ['puissance', t('page.puissance')],
            ['train', t('page.train')],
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
const verrou = () => t('train.verrou')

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
    if (await enregistre(resultatsDe(parSemaine))) toast(t('train.ligue-enregistree', { l: ligue }))
  }

  const occupe = statut.etat === 'lecture' || statut.etat === 'enregistrement'
  const etat =
    statut.etat === 'lecture'
      ? t('train.lecture-version')
      : statut.etat === 'enregistrement'
        ? t('train.enregistrement')
        : sale
          ? t('train.non-enregistre')
          : enregistreAt
            ? t('train.enregistre-il-y-a', { duree: duree(maintenant - enregistreAt) })
            : t('train.rien-enregistre')

  return (
    <>
      <div className="rangee barre-enregistrement">
        <button
          type="button"
          className="bouton primaire"
          disabled={!sale || occupe}
          onClick={() => void valide()}
          title={t('train.enregistrer-titre')}
        >
          {t('train.enregistrer')}
        </button>
        {sale && aUneBase && (
          <button type="button" className="bouton" disabled={occupe} onClick={annule}>
            {t('train.annuler')}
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
            ['perso', t('train.personnalisation')],
            ['objectif', t('train.objectif')],
          ]}
        />
      </div>
      {sous === 'objectif' ? (
        <Objectifs alliance={alliance} ligue={ligue} />
      ) : (
        <Flux
          etat={flux}
          quoi={t('vs.chargement')}
          titreVide={t('vs.aucune-semaine')}
          quoiVide={t('vs.collection-vide')}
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
    if (texte.trim() && v === null) toast(t('train.pas-un-nombre', { texte }), 'erreur')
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
      title={disabled ? verrou() : undefined}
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
  const [expl, setExpl] = useState(false)

  return (
    <>
      <div className="carte" style={{ marginBottom: 12 }}>
        <div className="rangee" style={{ alignItems: 'center' }}>
          <label className="champ champ-en-ligne champ-eco">
            <span>{t('train.eco-facultatif')}</span>
            <ChampNombre
              label={t('train.eco')}
              valeur={reglage.eco}
              placeholder={t('train.aucun-plafond')}
              disabled={!admin}
              surValeur={(v) => fixeEco(alliance, ligue, iso, v)}
            />
          </label>
          <span
            className={`tertiaire explication-eco${expl ? ' deplie' : ''}`}
            style={{ fontSize: 11.5 }}
            onClick={() => setExpl(!expl)}
          >
            {reglage.eco === null
              ? t('train.sans-plafond')
              : t('train.plafond', { n: nombre(reglage.eco) })}{' '}
            {t('train.explication', { eco: nombre(PLAFOND_ECO_JOUR) })}
          </span>
        </div>
      </div>

      {!semaine.allianceId ? (
        <Avertissement ton="ambre">
          {t('train.sans-alliance-id', { doc: `vs/${semaine.id}` })}
        </Avertissement>
      ) : lignes.length === 0 ? (
        <Vide
          ton="ambre"
          titre={t('train.aucun-membre-semaine')}
          quoi={t('train.aucun-joueur-alliance')}
        />
      ) : (
        <>
          <TeteTableau
            compte={`${t('commun.n-membres', { n: nombre(lignes.length) })} · ${libelleLigue(iso)}`}
          >
            <BoutonCopier
              quoi="membre"
              entetes={['joueur', ...NOMS_JOURS, 'total']}
              lignes={lignes.map((l) => [l.nom, ...l.jours.map((c) => c.retenu), l.total])}
            />
          </TeteTableau>
          <PersonnalisationMobile
            alliance={alliance}
            ligue={ligue}
            iso={iso}
            lignes={lignes}
          />
          <div className="cadre-tableau remplace-mobile">
            <table className="donnees table-train">
              <thead>
                <tr>
                  <th>{t('col.joueur')}</th>
                  {jours.map((i) => {
                    const obj = objectifDuJour(objectifs, i)
                    return (
                      <th key={i} className="num">
                        <div>{nomDuJour(i, 'court')}</div>
                        <select
                          className="select-mode"
                          disabled={!admin}
                          title={admin ? undefined : verrou()}
                          aria-label={t('train.mode-du', { jour: nomDuJour(i) })}
                          value={reglage.modes[i] ?? 'normal'}
                          onChange={(e) =>
                            fixeMode(alliance, ligue, iso, i, e.target.value as ModeJour)
                          }
                        >
                          {MODES_JOUR.map((m) => (
                            <option key={m.cle} value={m.cle}>
                              {t(`mode.${m.cle}` as Cle)}
                            </option>
                          ))}
                        </select>
                        <div className="tertiaire obj-jour">
                          {obj === null ? t('train.sans-objectif') : t('train.obj', { n: puissance(obj) })}
                        </div>
                      </th>
                    )
                  })}
                  <th className="num">{t('commun.total')}</th>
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
                                  ? t('train.jour-non-releve')
                                  : t('train.score-brut', { n: nombre(c.brut) }) +
                                    (c.atteint === null
                                      ? ''
                                      : c.atteint
                                        ? ` · ${t('train.atteint')}`
                                        : ` · ${t('train.manque')}`)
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
                                  ? verrou()
                                  : sansReleve
                                    ? t('train.derog-sans-releve')
                                    : sansObjectif
                                      ? t('train.derog-sans-objectif')
                                      : t('train.derog')
                              }
                              aria-label={t('train.derog-label', { nom: l.nom, jour: nomDuJour(i) })}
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
                          ? t('train.avant-plafond', { n: nombre(l.somme) })
                          : undefined
                      }
                    >
                      {nombre(l.total)}
                      {l.total < l.somme && (
                        <span className="tertiaire"> ({t('train.plafonne')})</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>{t('commun.total')}</td>
                  {jours.map((i) => {
                    const cases = lignes.map((l) => l.jours[i])
                    const releve = cases.some((c) => c.retenu !== null)
                    const ok = cases.filter((c) => c.atteint).length
                    const juges = cases.filter((c) => c.atteint !== null).length
                    return (
                      <td
                        key={i}
                        className="num"
                        title={juges ? t('train.a-l-objectif', { ok, n: juges }) : ''}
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

/**
 * LA PERSONNALISATION SUR TÉLÉPHONE — un jour à la fois.
 *
 * Le tableau fait un joueur × six jours × (score + case) : 1 100 px de large. Sur un
 * téléphone on choisit le JOUR en haut (puce), puis on lit la liste des joueurs avec leur
 * score et leur case de dérogation à portée de pouce. « Total » montre la semaine.
 * Mêmes données, mêmes gestes (`fixeMode`, `basculeDerogation`) que le tableau.
 */
function PersonnalisationMobile({
  alliance,
  ligue,
  iso,
  lignes,
}: {
  alliance: string
  ligue: number
  iso: string
  lignes: LigneTrainVs[]
}) {
  const { admin } = useAcces()
  const reglage = useReglageSemaine(alliance, ligue, iso)
  const objectifs = useDossier(alliance, ligue).objectifs
  const [jour, setJour] = useState<number | 'total'>(0)
  const jours = Array.from({ length: VS_JOURS }, (_, i) => i)

  if (jour === 'total') {
    return (
      <div className="seulement-mobile">
        <Segments<string>
          label={t('train.personnalisation')}
          valeur="total"
          surChoix={(v) => setJour(v === 'total' ? 'total' : Number(v))}
          options={[...jours.map((i): [string, string] => [String(i), nomDuJour(i, 'court')]), ['total', t('commun.total')]]}
        />
        <ListeMobile
          lignes={[...lignes]
            .sort((a, b) => b.total - a.total)
            .map((l, k) => ({
              cle: l.uid,
              rang: k + 1,
              titre: l.nom,
              sous: l.total < l.somme ? `${t('train.plafonne')} · ${nombre(l.somme)}` : undefined,
              valeur: nombre(l.total),
            }))}
          total={{ libelle: t('commun.total'), valeur: nombre(lignes.reduce((x, l) => x + l.total, 0)) }}
        />
      </div>
    )
  }

  const obj = objectifDuJour(objectifs, jour)
  const sansObjectif = obj === null
  const cases = lignes.map((l) => l.jours[jour])
  const ok = cases.filter((c) => c.atteint).length
  const juges = cases.filter((c) => c.atteint !== null).length
  const releve = cases.some((c) => c.retenu !== null)

  return (
    <div className="seulement-mobile perso-mobile">
      <Segments<string>
        label={t('train.personnalisation')}
        valeur={String(jour)}
        surChoix={(v) => setJour(v === 'total' ? 'total' : Number(v))}
        options={[...jours.map((i): [string, string] => [String(i), nomDuJour(i, 'court')]), ['total', t('commun.total')]]}
      />
      <div className="perso-mobile-jour">
        <label className="champ">
          <span>{t('train.mode-du', { jour: nomDuJour(jour) })}</span>
          <select
            disabled={!admin}
            value={reglage.modes[jour] ?? 'normal'}
            onChange={(e) => fixeMode(alliance, ligue, iso, jour, e.target.value as ModeJour)}
          >
            {MODES_JOUR.map((m) => (
              <option key={m.cle} value={m.cle}>
                {t(`mode.${m.cle}` as Cle)}
              </option>
            ))}
          </select>
        </label>
        <div className="perso-mobile-obj">
          <span>{sansObjectif ? t('train.sans-objectif') : t('train.obj', { n: puissance(obj) })}</span>
          {juges > 0 && <strong>{ok}/{juges} ✔</strong>}
        </div>
      </div>
      <ul className="perso-mobile-liste">
        {lignes.map((l) => {
          const c = l.jours[jour]
          const sansReleve = c.brut === null
          return (
            <li key={l.uid}>
              <label>
                <span className="lm-corps">
                  <span className="lm-titre">{l.nom}</span>
                  {c.brut !== null && c.brut !== c.retenu && (
                    <span className="lm-sous">{t('train.score-brut', { n: nombre(c.brut) })}</span>
                  )}
                </span>
                <span
                  className={`lm-valeur ${c.atteint === null ? 'tertiaire' : c.atteint ? 'atteint' : 'manque'}`}
                >
                  {c.retenu === null ? '—' : nombre(c.retenu)}
                  {c.atteint !== null && (c.atteint ? ' ✔' : ' ✘')}
                </span>
                <input
                  type="checkbox"
                  checked={c.derogation}
                  disabled={!admin || sansObjectif || sansReleve}
                  aria-label={t('train.derog-label', { nom: l.nom, jour: nomDuJour(jour) })}
                  onChange={() => basculeDerogation(alliance, ligue, iso, l.uid, jour)}
                />
              </label>
            </li>
          )
        })}
      </ul>
      <div className="lm-total">
        <span>{t('commun.total')}</span>
        <span>{releve ? nombre(cases.reduce((x, c) => x + (c.retenu ?? 0), 0)) : '—'}</span>
      </div>
    </div>
  )
}

function Objectifs({ alliance, ligue }: { alliance: string; ligue: number }) {
  const { admin } = useAcces()
  const objectifs = useDossier(alliance, ligue).objectifs
  return (
    <div className="carte" style={{ maxWidth: 920 }}>
      <h2 style={{ marginTop: 0 }}>{t('train.objectif-titre')}</h2>
      <p className="tertiaire" style={{ fontSize: 11.5 }}>
        {t('train.objectif-quoi')}
      </p>
      <table className="donnees table-objectifs">
        <thead>
          <tr>
            {Array.from({ length: JOURS_OBJECTIF }, (_, i) => (
              <th key={i}>{nomDuJour(i)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {Array.from({ length: JOURS_OBJECTIF }, (_, i) => (
              <td key={i} data-jour={nomDuJour(i)} style={{ padding: '6px 8px' }}>
                <ChampNombre
                  label={t('train.objectif-du', { jour: nomDuJour(i) })}
                  valeur={objectifs[i] ?? null}
                  placeholder={t('train.aucun')}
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
          label={t('page.puissance')}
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
