/**
 * LA PAGE D'ACCUEIL — la page d'arrivée du site (demande d'Anthony du 2026-12-20).
 *
 * Trois cartes, toujours sur la SEMAINE EN COURS (pas sur la semaine choisie dans le
 * sélecteur : l'accueil répond à « où en est-on aujourd'hui ? ») :
 *   • **VS** — le type de la semaine, notre total face à l'adversaire, les points du
 *     joueur (plafonnés s'il le faut) et l'objectif du jour ; « Détails → » ouvre le VS ;
 *   • **Train** — le prochain train du joueur, un bouton de rappel pour le téléphone, et
 *     les trains programmés du jour ;
 *   • **Événements du jour** — l'agenda de l'alliance, posé par les R4/R5 sur la page
 *     Événements ; « Détails → » y mène.
 *
 * Montée DANS les deux consoles (téléphone et ordinateur), sous leur `Ctx` : elle partage
 * l'alliance choisie avec le reste du site. Les calculs sont dans `accueil.ts`.
 */

import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { PorteAlliance, useAcces } from '../acces/Acces'
import type { Attribution, CaseTrain } from '../data/flotte'
import { parametrageVide } from '../data/flotte'
import { nombre } from '../data/format'
import { useSemainesVs } from '../data/hooks'
import { libelleLigue, ligueDe } from '../data/ligue'
import { jourDeJeu } from '../data/membres'
import { reglageVide, type ReglageSemaine } from '../data/train'
import type { SemaineVs } from '../data/types'
import { cleAlliance, libelleJour, classement, releveDe, VS_TOTAL } from '../data/vs'
import { formatDate, majuscule, t, type Cle } from '../i18n'
import { useCtx } from '../mobile/selection'
import { useDossierLu, useHorairesAlliance } from '../reglages/train'
import { AlerteSemaine, ValeurPlafonnee } from '../ui/AlerteSemaine'
import { premierDeMesUids, useMesUids } from '../reglages/uid'
import { useClassements } from '../vues/OngletFlotte'
import {
  creneauxDuJoueur,
  duelParJour,
  topSemaine,
  icsDuTrain,
  lienReveilAndroid,
  prochainTrain,
  resumeVs,
  trainsDuJour,
  type CreneauTrain,
} from './accueil'
import { useGlisserVertical, useMoletteVersBas } from './geste'
import { aVenir, heureLocale, minuitLocalDe } from '../data/evenements'
import { useAgenda } from '../data/evenementsFirestore'
import { nomEvenement } from '../evenements/PageEvenements'
import './accueil.css'

export function PageAccueil() {
  const { ouvert } = useAcces()
  if (!ouvert)
    return (
      <div className="acc">
        <PorteAlliance>{null}</PorteAlliance>
      </div>
    )
  return <Accueil />
}

function Accueil() {
  const ctx = useCtx()
  const mesUids = useMesUids()
  const flux = useSemainesVs()
  const courante = ctx.courante
  const ici = ligueDe(courante) ?? { ligue: 0, semaine: 1 }
  const jour = Number(jourDeJeu(ctx.maintenant).jour) - 1

  const semainesAlliance = useMemo(
    () => flux.donnees.filter((s) => cleAlliance(s) === ctx.cle),
    [flux.donnees, ctx.cle],
  )
  const semaine = useMemo(
    () =>
      semainesAlliance
        .filter((s) => s.semaineIso === courante)
        .sort((a, b) => (b.publieAt ?? 0) - (a.publieAt ?? 0))[0],
    [semainesAlliance, courante],
  )

  const dossier = useDossierLu(ctx.cle, ici.ligue)
  const reglage = dossier.semaines[courante] ?? REGLAGE_VIDE
  // Plusieurs UID : « le joueur » est le premier qui a un score dans la semaine de l'alliance
  // affichée ; à défaut le premier qui y figure, à défaut l'UID principal.
  const uid = useMemo(() => {
    const dans = semaine ? classement(releveDe(semaine, VS_TOTAL).releve, semaine.allianceId) : []
    return premierDeMesUids(mesUids, dans, (j) => j.score)?.uid ?? mesUids[0] ?? ''
  }, [semaine, mesUids])
  const resume = resumeVs(semaine, uid, reglage, dossier.objectifs, jour)

  const racine = useRef<HTMLDivElement>(null)
  // Tout lien vers une page de détail (cartes, « Détails → », chevron) passe par la sortie animée.
  const surClic = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const a = (e.target as Element).closest?.('a[href^="#"]') as HTMLAnchorElement | null
    const cible = a?.getAttribute('href')?.slice(1)
    if (!cible || !DETAILS.has(cible)) return
    e.preventDefault()
    partVers(racine.current, cible)
  }

  // Téléphone : en bas de l'accueil, glisser vers le haut ouvre les détails.
  useGlisserVertical(
    () => racine.current?.closest('.accueil-couche') as HTMLElement | null,
    0,
    'haut',
    () => partVers(racine.current, 'vs'),
    () => racine.current,
  )

  // Ordinateur et tablette : en bas de l'accueil, la molette continue vers les détails.
  useMoletteVersBas(
    () => (racine.current?.closest('.lwd') ? (racine.current.closest('main') as HTMLElement | null) : null),
    0,
    () => partVers(racine.current, 'vs'),
  )

  // Retour sur l'accueil depuis les détails : il descend depuis le haut (la première
  // arrivée sur le site reste un simple fondu).
  const [retour] = useState(() => dejaVu)
  useEffect(() => {
    dejaVu = true
  }, [])

  return (
    <div className={`acc${retour ? ' acc-retour' : ''}`} ref={racine} onClick={surClic}>
      <div className="acc-tete">
        <h1 className="disp acc-titre" dir="auto">{ctx.alliance?.nom || ctx.alliance?.tag || t('accueil.titre')}</h1>
        <p className="acc-sous">
          {ctx.alliance ? `${ctx.alliance.tag || ctx.alliance.nom} · ` : ''}
          {libelleLigue(courante)}
          {' · '}
          {majuscule(formatDate(ctx.maintenant, { weekday: 'long', day: 'numeric', month: 'long' }))}
        </p>
      </div>

      <div className="acc-grille">
        <CarteVs
          reglage={reglage}
          resume={resume}
          publiee={Boolean(semaine)}
          chargement={flux.statut === 'chargement'}
          uid={uid}
        />
        <CarteTrain
          alliance={ctx.cle}
          ligue={ici.ligue}
          semaine={ici.semaine}
          jour={jour}
          semainesVs={semainesAlliance}
          uid={uid}
          maintenant={ctx.maintenant}
        />
        <CarteEvenements allianceId={ctx.alliance?.allianceId ?? ''} maintenant={ctx.maintenant} />
        {semaine && (
          <>
            <CarteDuelJours semaine={semaine} jour={jour} />
            <CarteTop semaine={semaine} reglage={reglage} uid={uid} />
          </>
        )}
      </div>

      <a className="acc-details" href="#vs" aria-label={t('accueil.voir-details')}>
        <span className="acc-details-texte">{t('accueil.voir-details')}</span>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </a>
    </div>
  )
}

const REGLAGE_VIDE = reglageVide()

/** L'accueil a-t-il déjà été affiché dans cette visite ? */
let dejaVu = false

/** Les sections de détail que l'accueil ouvre. */
const DETAILS = new Set(['vs', 'dons', 'puissance', 'train', 'evenements'])

/**
 * LA SORTIE VERS LES DÉTAILS : l'accueil glisse vers le haut et s'efface, comme si l'on
 * descendait dans la page ; la section de détail monte ensuite depuis le bas (console
 * d'ordinateur : `.acc-arrivee`, console téléphone : la couche d'accueil se retire et
 * découvre la page qu'elle recouvrait). Sans animation si le système le demande.
 */
export function partVers(racine: HTMLElement | null, cible: string) {
  const va = () => {
    window.location.hash = cible
  }
  const reduit = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const couche = racine?.closest('.accueil-couche') as HTMLElement | null
  const anime = couche ?? racine
  if (!anime || reduit || anime.classList.contains('acc-sort')) return va()
  anime.classList.add('acc-sort')
  window.setTimeout(va, 260)
}

// ──────────────────────────────────────────────────────────────── les briques

function Carte({
  titre,
  icone,
  coin,
  pied,
  classe = '',
  vers,
  children,
}: {
  classe?: string
  /** La section de détail : toute la carte y mène (les liens et boutons gardent leur rôle). */
  vers?: string
  titre: string
  icone: ReactNode
  coin?: ReactNode
  pied?: ReactNode
  children: ReactNode
}) {
  return (
    <section
      className={`card acc-carte ${classe}${vers ? ' acc-cliquable' : ''}`}
      aria-label={titre}
      onClick={
        vers
          ? (e) => {
              if ((e.target as Element).closest?.('a, button, input, select, textarea')) return
              partVers(e.currentTarget.closest('.acc'), vers)
            }
          : undefined
      }
    >
      <div className="acc-carte-tete">
        <span className="acc-carte-icone" aria-hidden="true">
          {icone}
        </span>
        <h2 className="disp">{titre}</h2>
        {coin && <span className="acc-coin">{coin}</span>}
      </div>
      <div className="acc-carte-corps">{children}</div>
      {pied && <div className="acc-pied">{pied}</div>}
    </section>
  )
}

const Svg = ({ d }: { d: string }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
)

const LienUid = () => (
  <a className="acc-lien" href="#reglages">
    {t('accueil.renseigne-uid')}
  </a>
)

// ──────────────────────────────────────────────────────────────── VS

function CarteVs({
  reglage,
  resume,
  publiee,
  chargement,
  uid,
}: {
  reglage: ReglageSemaine
  resume: ReturnType<typeof resumeVs>
  publiee: boolean
  chargement: boolean
  uid: string
}) {
  const { notre, adverse, joueur, objectif } = resume
  const a = notre?.total ?? 0
  const b = adverse?.total ?? 0
  const part = a + b > 0 ? a / (a + b) : 0.5
  const devant = a >= b

  return (
    <Carte
      titre={t('accueil.vs')}
      vers="vs"
      icone={<Svg d="M13 2 4 14h7l-1 8 9-12h-7z" />}
      pied={
        <a className="acc-lien acc-lien-fleche" href="#vs">
          {t('accueil.details')} <span aria-hidden="true">→</span>
        </a>
      }
    >
      <AlerteSemaine reglage={reglage} />

      {!publiee ? (
        <p className="acc-muet">{chargement ? t('accueil.lecture') : t('accueil.vs-pas-publie')}</p>
      ) : (
        <>
          <div className="acc-duel">
            <div className="acc-duel-ligne">
              <span className="disp acc-nom nous" dir="auto" title={notre?.nom || notre?.tag}>
                {notre?.nom || notre?.tag || t('accueil.nous')}
              </span>
              <span className="disp acc-nom eux" dir="auto" title={adverse?.nom || adverse?.tag}>
                {adverse?.nom || adverse?.tag || t('accueil.adversaire')}
              </span>
            </div>
            <div className="acc-barre" aria-hidden="true">
              <span style={{ width: `${Math.round(part * 1000) / 10}%` }} />
            </div>
            <div className="acc-duel-ligne">
              <span className={`mono acc-score nous${devant ? ' devant' : ''}`}>{nombre(a)}</span>
              <span className={`mono acc-score eux${!devant ? ' devant' : ''}`}>{nombre(b)}</span>
            </div>
          </div>

          <div className="acc-moi">
            {!uid ? (
              <LienUid />
            ) : joueur ? (
              <>
                <div>
                  <div className="acc-etiquette">{t('accueil.tes-points')}</div>
                  <ValeurPlafonnee className="mono acc-points" exact={joueur.exact} affiche={joueur.compte} aligne="left" />
                </div>
                {joueur.rang > 0 && (
                  <div style={{ textAlign: 'right' }}>
                    <div className="acc-etiquette">{t('accueil.ton-rang')}</div>
                    <div className="mono acc-points">
                      #{joueur.rang}
                      <span className="acc-sur"> / {joueur.effectif}</span>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <p className="acc-muet">{t('accueil.pas-dans-classement')}</p>
            )}
          </div>

          {uid && objectif && (
            <div className={`acc-objectif${objectif.atteint ? ' ok' : ''}`}>
              {objectif.atteint
                ? t('accueil.objectif-ok', { obj: nombre(objectif.valeur) })
                : objectif.brut === null
                  ? t('accueil.objectif-attente', { obj: nombre(objectif.valeur) })
                  : t('accueil.objectif-reste', { fait: nombre(objectif.brut), obj: nombre(objectif.valeur) })}
            </div>
          )}
        </>
      )}
    </Carte>
  )
}

// ──────────────────────────────────────────────────────────────── Train

function CarteTrain({
  alliance,
  ligue,
  semaine,
  jour,
  semainesVs,
  uid,
  maintenant,
}: {
  alliance: string
  ligue: number
  semaine: number
  jour: number
  semainesVs: ReturnType<typeof useSemainesVs>['donnees']
  uid: string
  maintenant: number
}) {
  // La flotte de la ligue L se paramètre dans le dossier de L − 1 (même règle que la page Train).
  const precedente = ligue - 1
  const dossier = useDossierLu(alliance, precedente)
  // Les libellés d'horaires appartiennent à l'alliance, pas à la ligue (refonte Train).
  const horaires = useHorairesAlliance(alliance)
  const p = useMemo(() => ({ ...(dossier.trains ?? parametrageVide()), horaires }), [dossier.trains, horaires])
  const { classements } = useClassements(alliance, precedente, semainesVs)
  const creneaux = useMemo(() => creneauxDuJoueur(p, classements, uid, ligue), [p, classements, uid, ligue])
  const prochain = prochainTrain(creneaux, maintenant)
  const duJour = trainsDuJour(p, classements, semaine, jour)
  const vide = Object.keys(p.cases).length === 0

  return (
    <Carte
      titre={t('accueil.train')}
      vers="train"
      icone={<Svg d="M6 3h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM4 11h16M12 3v8M8 19l-2 3M16 19l2 3M8 15h.01M16 15h.01" />}
      pied={
        <a className="acc-lien acc-lien-fleche" href="#train">
          {t('accueil.details')} <span aria-hidden="true">→</span>
        </a>
      }
    >
      <div className="acc-prochain">
        <div className="acc-etiquette">{t('accueil.prochain-train')}</div>
        {uid && !vide && prochain.etat === 'prochain' && <Rappel creneau={prochain.creneau} maintenant={maintenant} />}
        {!uid ? (
          <LienUid />
        ) : vide ? (
          <p className="acc-muet">{t('accueil.train-pas-planifie')}</p>
        ) : prochain.etat === 'prochain' ? (
          <p className="acc-phrase">
            {t('accueil.train-prochain', { quand: quand(prochain.creneau) })}{' '}
            <span className="acc-role">{t(`role.${prochain.creneau.role}` as Cle)}</span>
          </p>
        ) : prochain.etat === 'passe' ? (
          <p className="acc-phrase">{t('accueil.train-deja')}</p>
        ) : (
          <p className="acc-muet">{t('accueil.train-aucun')}</p>
        )}
      </div>

      <div className="acc-etiquette" style={{ marginTop: 4 }}>
        {t('accueil.trains-du-jour')}
      </div>
      {duJour.length === 0 ? (
        <p className="acc-muet">{t('accueil.aucun-train-jour')}</p>
      ) : (
        <div className="acc-trains">
          {duJour.map((x) => (
            <div key={x.horaire} className="acc-train">
              <div className="mono acc-heure">{x.libelle || `H${x.horaire + 1}`}</div>
              {x.postes.map((po) => (
                <div key={po.role} className="acc-poste">
                  <span className="acc-poste-role">{t(`role.${po.role}` as Cle)}</span>
                  <span
                    dir="auto"
                    className={`acc-poste-nom${po.attribution?.etat === 'joueur' && po.attribution.uid === uid ? ' moi' : ''}`}
                  >
                    {nomPoste(po.attribution, po.case)}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </Carte>
  )
}

/** « lun. 21 décembre à 12:00 » */
function quand(c: CreneauTrain): string {
  const date = formatDate(c.debut, { weekday: 'short', day: 'numeric', month: 'long' })
  if (c.heureConnue)
    return t('accueil.date-heure', { date, heure: formatDate(c.debut, { hour: '2-digit', minute: '2-digit' }) })
  // Horaire sans heure lisible : son libellé s'il en a un, sinon son numéro.
  return c.libelle ? t('accueil.date-heure', { date, heure: c.libelle }) : t('accueil.date-horaire', { date, n: c.horaire + 1 })
}

function nomPoste(a: Attribution | null, c: CaseTrain | null): string {
  if (!a || !c) return '—'
  switch (a.etat) {
    case 'joueur':
      return a.nom
    case 'jeu':
      return t('flotte.designe-jeu')
    case 'sans-rang':
      return t('flotte.rang-a-saisir')
    case 'hors-classement':
      return t('flotte.personne', { n: a.taille })
  }
}

const estAndroid = () => /android/i.test(navigator.userAgent)

/**
 * LE RAPPEL « NATIF » : un événement d'agenda (.ics) avec une alerte 10 min avant. Sur
 * téléphone, il passe par la feuille de partage du système quand elle accepte un fichier
 * (l'agenda s'y propose) ; sinon le fichier s'ouvre, et iPhone comme Android l'ajoutent à
 * l'agenda. Sur Android, et pour un train dans les 24 h, un second bouton règle le réveil.
 */
function Rappel({ creneau, maintenant }: { creneau: CreneauTrain; maintenant: number }) {
  const [note, setNote] = useState('')
  const titre = t('accueil.rappel-titre', { role: t(`role.${creneau.role}` as Cle) })
  const reveil = estAndroid() ? lienReveilAndroid(creneau, titre, maintenant) : null

  const ajoute = async () => {
    const ics = icsDuTrain(creneau, titre, 'LWScout', Date.now())
    const fichier = new File([ics], 'train-lwscout.ics', { type: 'text/calendar' })
    try {
      if (navigator.canShare?.({ files: [fichier] })) {
        await navigator.share({ files: [fichier], title: titre })
        return
      }
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return
    }
    const url = URL.createObjectURL(fichier)
    const a = document.createElement('a')
    a.href = url
    a.download = 'train-lwscout.ics'
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
    setNote(t('accueil.rappel-telecharge'))
  }

  return (
    <div className="acc-rappels">
      <div className="acc-icones">
        {reveil && (
          <a className="acc-icone" href={reveil} aria-label={t('accueil.reveil')} title={t('accueil.reveil')}>
            <Svg d="M12 13m-8 0a8 8 0 1 0 16 0a8 8 0 1 0 -16 0M12 9v4l2 2M5 3 2 6M22 6l-3-3" />
          </a>
        )}
        <button type="button" className="acc-icone" onClick={ajoute} aria-label={t('accueil.rappel')} title={t('accueil.rappel')}>
          <Svg d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </button>
      </div>
      {note && <span className="acc-note">{note}</span>}
    </div>
  )
}

// ──────────────────────────────────────────────────────────────── la semaine en cours

/**
 * LA RANGÉE « SEMAINE EN COURS » (choix d'Anthony du 2026-12-20, pour remplir l'accueil
 * sur ordinateur) : le duel jour par jour et le top 5 de l'alliance du jour. Les deux
 * mènent à la page VS. Masquée sur téléphone, où l'accueil est déjà long.
 */
function CarteDuelJours({ semaine, jour }: { semaine: SemaineVs; jour: number }) {
  const jours = duelParJour(semaine)
  const max = Math.max(1, ...jours.map((d) => d.nous + d.eux))
  return (
    <Carte
      classe="acc-semaine acc-carte-jours"
      vers="vs"
      titre={t('accueil.duel-jours')}
      icone={<Svg d="M4 20V10M10 20V4M16 20v-8M22 20H2" />}
      pied={
        <a className="acc-lien acc-lien-fleche" href="#vs">
          {t('accueil.details')} <span aria-hidden="true">→</span>
        </a>
      }
    >
      <div className="acc-jours">
        {jours.map((d) => {
          const total = d.nous + d.eux
          return (
            <div key={d.jour} className={`acc-jour${d.jour - 1 === jour ? ' auj' : ''}${d.joue ? '' : ' vide'}`}>
              <span className="acc-jour-nom">{libelleJour(String(d.jour))}</span>
              {d.joue ? (
                <>
                  <span className={`mono acc-jour-score nous${d.nous >= d.eux ? ' gagne' : ''}`}>{nombre(d.nous)}</span>
                  <span className="acc-jour-barre" aria-hidden="true">
                    <span className="nous" style={{ width: `${(d.nous / max) * 100}%` }} />
                    <span className="eux" style={{ width: `${(d.eux / max) * 100}%` }} />
                  </span>
                  <span className={`mono acc-jour-score eux${d.eux > d.nous ? ' gagne' : ''}`}>{nombre(d.eux)}</span>
                </>
              ) : (
                <span className="acc-jour-avenir">{total === 0 ? t('accueil.a-venir') : ''}</span>
              )}
            </div>
          )
        })}
      </div>
    </Carte>
  )
}

function CarteTop({ semaine, reglage, uid }: { semaine: SemaineVs; reglage: ReglageSemaine; uid: string }) {
  const top = topSemaine(semaine, reglage)
  return (
    <Carte
      classe="acc-semaine"
      vers="vs"
      titre={t('accueil.top-semaine')}
      icone={<Svg d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" />}
      pied={
        <a className="acc-lien acc-lien-fleche" href="#vs">
          {t('accueil.details')} <span aria-hidden="true">→</span>
        </a>
      }
    >
      {!top ? (
        <p className="acc-muet">{t('accueil.vs-pas-publie')}</p>
      ) : (
        <ol className="acc-top">
          {top.joueurs.map((j, k) => (
            <li key={j.uid} className={j.uid === uid ? 'moi' : ''}>
              <span className="mono acc-top-rang">{k + 1}</span>
              <span className="acc-top-nom" dir="auto">
                {j.nom}
              </span>
              <ValeurPlafonnee className="mono acc-top-score" exact={j.exact} affiche={j.compte} />
            </li>
          ))}
        </ol>
      )}
    </Carte>
  )
}

// ──────────────────────────────────────────────────────────────── Événements

/**
 * LES ÉVÉNEMENTS DES 7 PROCHAINS JOURS — lus dans l'agenda de l'alliance
 * (`evenements/{allianceId}`), posés par les R4/R5 sur la page Événements. Aujourd'hui
 * compris, groupés par jour LOCAL (« Aujourd'hui », « Demain », puis « Mer. 23 déc. ») ;
 * un jour sans événement n'est pas affiché. Une mini-carte par événement : l'heure LOCALE en
 * gras, le nom dessous. Un événement annulé reste, barré ; un événement passé est grisé.
 */
function CarteEvenements({ allianceId, maintenant }: { allianceId: string; maintenant: number }) {
  const agenda = useAgenda(allianceId)
  const jours = aVenir(agenda.liste, maintenant)
  const aujourdhui = minuitLocalDe(maintenant)
  const titreJour = (minuit: number): string => {
    if (minuit === aujourdhui) return t('evenements.aujourdhui')
    if (estDemain(aujourdhui, minuit)) return t('accueil.demain')
    return majuscule(formatDate(minuit, { weekday: 'short', day: 'numeric', month: 'short' }))
  }
  return (
    <Carte
      classe="acc-carte-evs"
      vers="evenements"
      titre={t('accueil.evenements')}
      icone={<Svg d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />}
      pied={
        <a className="acc-lien acc-lien-fleche" href="#evenements">
          {t('accueil.details')} <span aria-hidden="true">→</span>
        </a>
      }
    >
      {agenda.statut === 'chargement' ? (
        <p className="acc-muet">{t('accueil.lecture')}</p>
      ) : jours.length === 0 ? (
        <p className="acc-muet">{t('accueil.ev-aucun')}</p>
      ) : (
        <div className="acc-evs">
          {jours.map((j) => (
            <section key={j.minuit} className="acc-ev-jour" aria-label={formatDate(j.minuit, { weekday: 'long', day: 'numeric', month: 'long' })}>
              <h4 className={`acc-ev-jour-titre${j.minuit === aujourdhui ? ' auj' : ''}`}>{titreJour(j.minuit)}</h4>
              {j.occurrences.map((o) => (
                <div key={`${o.ev.id}|${o.dateServeur}`} className={`acc-ev${o.annulee ? ' annule' : ''}${o.debut < maintenant ? ' passe' : ''}`}>
                  <div className="mono acc-ev-heure">{heureLocale(o.debut)}</div>
                  <div className="acc-ev-nom" dir="auto">{nomEvenement(o.ev)}</div>
                  {o.annulee && <span className="chip acc-ev-annule">{t('evenements.annule')}</span>}
                </div>
              ))}
            </section>
          ))}
        </div>
      )}
    </Carte>
  )
}

/** `minuit` est-il le lendemain local de `aujourdhui` ? (Robuste au changement d'heure.) */
function estDemain(aujourdhui: number, minuit: number): boolean {
  const d = new Date(aujourdhui)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() === minuit
}
