/**
 * L'OSSATURE : les vues ACTIVES, une barre, et un bandeau qui ne ment pas sur la provenance.
 *
 * ── LA NAVIGATION TIENT EN VINGT LIGNES, ET C'EST VOULU ─────────────────────────────
 *
 * Pas de routeur. Un `hash` (`#vs`, `#bot`, …) suffit pour que chaque vue ait son
 * adresse, qu'on puisse l'envoyer à quelqu'un et que le bouton « précédent » du
 * navigateur fonctionne. Une dépendance de plus pour sept écrans serait de
 * l'architecture pour l'architecture — et il faudra encore la mettre à jour dans six mois.
 *
 * ── LA BARRE A MAIGRI EN V3 (CANA-67) ───────────────────────────────────────────────
 *
 * Trois choses sont parties, et chacune pour une raison :
 *
 *   • **Les soulignés.** Les onglets étaient des `<a>` sans `text-decoration` : le
 *     navigateur les soulignait tous. Une barre de navigation soulignée, ce n'est pas un
 *     parti pris, c'est un oubli.
 *   • **Les compteurs.** « Joueurs 42 » répondait à une question qu'on ne se pose pas
 *     avant de cliquer, et il obligeait la barre à s'abonner aux joueurs ET aux bots sur
 *     les sept écrans — une lecture Firestore permanente pour deux nombres décoratifs.
 *   • **Deux onglets.** « État du bot » et « Réglages » ne sont pas des pages de données :
 *     l'un dit si la machine tourne, l'autre règle la console. Ils passent à droite, en
 *     icônes — une tête de robot dont la COULEUR porte l'état (vert tous battent, ambre
 *     dès qu'il en manque un), et une roue dentée.
 *
 * La tête de robot est le seul endroit de la barre qui s'abonne encore à quelque chose, et
 * c'est assumé : savoir d'un coup d'œil qu'aucun bot ne bat vaut sa lecture.
 */

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  BadgeAcces,
  CarteUid,
  FournisseurAcces,
  PorteAdmin,
  PorteAlliance,
  SuperSeulement,
  useAcces,
} from './acces/Acces'
import { useSourceActive } from './data'
import { useAuth } from './data/auth'
import { emulateurFirestore } from './data/firebase'
import { ContexteMobile } from './ui/ContexteMobile'
import { AppMobile } from './mobile/AppMobile'
import { AppBureau } from './bureau/AppBureau'
import { PageAnnexe } from './mobile/PageAnnexe'
import { useBots, useHorloge } from './data/hooks'
import { battementFrais, SEUIL_MUET_MS } from './data/format'
import {
  IconeDons,
  IconeLoupe,
  IconePuissance,
  IconeRobot,
  IconeRoue,
  IconeTrain,
  IconeVs,
} from './ui/Icones'
import { t } from './i18n'
import { MenuLangue } from './i18n/Langue'
import { surveilleSegments } from './ui/segmentsVisibles'
import { Toasts } from './ui/Toast'
import { ZoneLog } from './ui/ZoneLog'
import {
  PAGE_DEFAUT,
  estActive,
  pagesDeLaBarre,
  renduDe,
  titreDe,
  type CleVue,
} from './pages'

/**
 * L'ADRESSE D'UNE PAGE ÉTEINTE NE MÈNE PLUS NULLE PART — elle ramène à la page VS.
 *
 * Un `#joueurs` gardé dans un favori, ou dans un lien envoyé la semaine dernière, doit
 * aboutir quelque part. Il aboutit sur la page qui reste, et l'URL est RÉÉCRITE
 * (`replaceState`, pas une nouvelle entrée d'historique) : une adresse `#joueurs` qui
 * afficherait la page VS serait un lien qu'on renverrait en croyant partager autre chose,
 * et le bouton « précédent » rejouerait la redirection en boucle.
 */
function cleDuHash(): CleVue {
  const h = window.location.hash.replace('#', '')
  return estActive(h) ? h : PAGE_DEFAUT
}

function redirigeSiEteinte(): void {
  const h = window.location.hash.replace('#', '')
  if (h === PAGE_DEFAUT || estActive(h)) return
  window.history.replaceState(null, '', `#${PAGE_DEFAUT}`)
}

export function App() {
  const [cle, setCle] = useState<CleVue>(cleDuHash)

  useEffect(() => {
    // Au montage ET à chaque changement d'adresse : une page éteinte ne doit pas rester
    // dans la barre d'adresse une seule seconde.
    redirigeSiEteinte()
    const surHash = () => {
      redirigeSiEteinte()
      setCle(cleDuHash())
    }
    window.addEventListener('hashchange', surHash)
    return () => window.removeEventListener('hashchange', surHash)
  }, [])

  // Sur téléphone, les rangées de segments défilent : le choix actif y reste visible.
  useEffect(() => surveilleSegments(), [])

  const Vue = renduDe(cle)

  // SUR TÉLÉPHONE, une console à part (`mobile/AppMobile.tsx`) : quatre pages qui glissent.
  // Bot et Réglages gardent la mise en page d'ordinateur, adaptée par la CSS.
  // Sur ordinateur et tablette, la console `bureau/AppBureau.tsx` pour les mêmes quatre pages.
  const telephone = useTelephone()
  // Bot et Réglages ont rejoint la refonte (2026-12-20) : même console, mêmes cartes.
  if (cle === 'bot' || cle === 'reglages' || cle === 'notes')
    return (
      <FournisseurAcces>
        {telephone ? <PageAnnexe page={cle} /> : <AppBureau page={cle} />}
        <Toasts />
      </FournisseurAcces>
    )
  if (cle === 'accueil' || cle === 'vs' || cle === 'dons' || cle === 'puissance' || cle === 'train' || cle === 'evenements')
    return (
      <FournisseurAcces>
        {telephone ? <AppMobile /> : <AppBureau page={cle} />}
        <Toasts />
      </FournisseurAcces>
    )

  return (
    <FournisseurAcces>
    <div className="appli">
      <header className="entete">
        {/* Le bandeau ne reste que sur l'émulateur de test : sur le vrai projet, le badge
            LIVE suffit (demande d'Anthony, 2026-12-17). */}
        {emulateurFirestore() && (
          <div className="bandeau-live emulateur">
            <strong>Émulateur Firestore</strong> — lecture sur <code>{emulateurFirestore()}</code>,
            PAS sur le projet réel.
          </div>
        )}
        <div className="entete-barre">
          <div className="marque">
            LW<span>SCOUT</span>
          </div>
          <BadgeSource />
          <ContexteMobile page={cle} />
          <Nav cle={cle} />
          <div className="nav-icones">
            <MenuLangue />
            <BadgeAcces />
            <EtatSource />
            <TeteBot actif={false} />
            <a
              href="#reglages"
              className="icone-nav"
              aria-label={t('page.reglages')}
              title={t('app.reglages-titre')}
            >
              <IconeRoue />
            </a>
          </div>
        </div>
      </header>
      <main className="contenu">
        {/* La clé rejoue l'entrée à chaque changement de page : la vue glisse en place. */}
        <div key={cle} className="vue-entree">
          <Porte cle={cle}>
            <Vue />
          </Porte>
        </div>
      </main>
      {/*
        LE JOURNAL EST HORS DES VUES, ET IL LE RESTE.
        Changer d'onglet ne doit pas effacer ce qu'on vient de lire : la question « combien
        ce filtre coûte-t-il ? » se compare d'un écran à l'autre. Il vit donc au niveau de
        l'ossature, comme le bandeau de provenance, et il est repliable mais pas fermable.
      */}
      <SuperSeulement>
        <ZoneLog />
      </SuperSeulement>
      <BarreBas cle={cle} />
      {/* Les accusés de réception des gestes de ligne — ils se superposent, ils ne poussent rien. */}
      <Toasts />
    </div>
    </FournisseurAcces>
  )
}

/** Vrai sur un écran de 760 px ou moins — la même borne que la CSS. */
const REQUETE_TELEPHONE = '(max-width: 760px)'
function useTelephone(): boolean {
  const [oui, setOui] = useState(() => window.matchMedia?.(REQUETE_TELEPHONE).matches ?? false)
  useEffect(() => {
    const m = window.matchMedia?.(REQUETE_TELEPHONE)
    if (!m) return
    const surChange = () => setOui(m.matches)
    m.addEventListener('change', surChange)
    return () => m.removeEventListener('change', surChange)
  }, [])
  return oui
}

/**
 * LA BARRE D'ONGLETS, AVEC UN SURLIGNAGE QUI GLISSE d'un onglet à l'autre au lieu de
 * sauter. Le surlignage est mesuré sur l'onglet actif ; tant qu'il n'est pas mesuré (ou
 * sur une page hors barre, comme les Réglages), il reste caché et l'onglet actif garde
 * son propre fond — la barre ne dépend jamais du JavaScript pour dire où l'on est.
 */
function Nav({ cle }: { cle: CleVue }) {
  const nav = useRef<HTMLElement>(null)
  const [pos, setPos] = useState<{ x: number; y: number; l: number; h: number } | null>(null)

  useLayoutEffect(() => {
    const mesure = () => {
      const actif = nav.current?.querySelector<HTMLElement>('.onglet[aria-current="page"]')
      setPos(actif ? { x: actif.offsetLeft, y: actif.offsetTop, l: actif.offsetWidth, h: actif.offsetHeight } : null)
    }
    mesure()
    window.addEventListener('resize', mesure)
    return () => window.removeEventListener('resize', mesure)
  }, [cle])

  return (
    <nav ref={nav} className={`nav${pos ? ' avec-glisseur' : ''}`}>
      <span
        className="nav-glisseur"
        aria-hidden="true"
        style={pos ? { transform: `translate(${pos.x}px, ${pos.y}px)`, width: pos.l, height: pos.h } : { opacity: 0 }}
      />
      {pagesDeLaBarre().map((c) => (
        <a key={c} href={`#${c}`} className="onglet" aria-current={c === cle ? 'page' : undefined}>
          {titreDe(c)}
        </a>
      ))}
    </nav>
  )
}

/**
 * LA BARRE DU BAS, SUR TÉLÉPHONE — le visuel des onglets de l'APK (demande d'Anthony,
 * 2026-12-17 : « un visuel comme on a sur l'apk »).
 *
 * Sur un écran étroit, la barre du haut passait à la ligne et mangeait un tiers de
 * l'écran avant le premier chiffre. Les pages de données descendent donc en bas, à portée
 * de pouce, exactement comme dans l'appli (`Ui.BarreOnglets`) : des cases de largeur
 * égale, l'icône grise au repos, VERTE et légèrement grossie quand l'onglet est actif, et
 * un liseret vert au-dessus de la case active. Une seule différence assumée : un libellé
 * court sous l'icône, parce que le site a un onglet que l'APK n'a pas (Train) et qu'une
 * icône nouvelle sans légende est une devinette.
 *
 * Bot et Réglages ne descendent pas : ce ne sont pas des pages de données, ils restent en
 * icônes dans l'en-tête, comme sur ordinateur.
 *
 * Elle est TOUJOURS rendue et c'est la CSS qui la montre ou non (`max-width: 760px`) :
 * pas d'écoute de la largeur en JavaScript, donc rien à resynchroniser quand on tourne
 * le téléphone. Sur ordinateur elle est `display: none`, donc hors de l'arbre
 * d'accessibilité — pas de navigation en double pour un lecteur d'écran.
 */
const ICONES_BARRE: Partial<Record<CleVue, () => ReactNode>> = {
  vs: () => <IconeVs />,
  dons: () => <IconeDons />,
  puissance: () => <IconePuissance />,
  train: () => <IconeTrain />,
}

function BarreBas({ cle }: { cle: CleVue }) {
  return (
    <nav className="barre-bas" aria-label={t('app.pages')}>
      {pagesDeLaBarre().map((c) => {
        const icone = ICONES_BARRE[c] ?? (() => <IconeLoupe taille={22} />)
        return (
          <a
            key={c}
            href={`#${c}`}
            className="barre-bas-case"
            aria-current={c === cle ? 'page' : undefined}
          >
            <span className="barre-bas-icone">{icone()}</span>
            <span className="barre-bas-titre">{titreDe(c)}</span>
          </a>
        )
      })}
    </nav>
  )
}

/**
 * LES PORTES, PAGE PAR PAGE (2026-12-17). Les Réglages — source, projet
 * Firebase, connexion — sont réservés à l'administration en entier ; toutes les autres pages
 * demandent d'abord une alliance. Les blocs d'administration À L'INTÉRIEUR d'une page
 * (personnalisation VS, flotte, import T1) ont leur propre porte, dans leur vue.
 */
function Porte({ cle, children }: { cle: CleVue; children: ReactNode }) {
  const { admin } = useAcces()
  if (cle === 'reglages')
    return (
      <>
        {/* Sur téléphone, le badge d'accès (et « verrouiller ») quitte l'en-tête : il est ici. */}
        <div className="seulement-mobile acces-mobile">
          <BadgeAcces />
        </div>
        {/* L'UID se change TOUJOURS ici, même sans droit d'administrer : c'est lui qui
            ouvre l'alliance. Les administrateurs le retrouvent dans la page elle-même. */}
        {!admin && <CarteUid />}
        <PorteAdmin quoi={t('admin.quoi-reglages')} pleinePage>
          {children}
        </PorteAdmin>
      </>
    )
  return <PorteAlliance>{children}</PorteAlliance>
}

/**
 * LA TÊTE DE ROBOT — l'état des bots, en une couleur, dans la barre.
 *
 * Ambre : personne ne bat, ou une partie des bots seulement — un bot sur deux, c'est la
 * moitié des royaumes qu'on croit couverts et qui ne le sont pas. Vert : tous battent.
 *
 * ⚠️ LE SILENCE EST AMBRE, PAS ROUGE (CANA-79). L'APK bat toutes les 5 mn et on laisse
 * passer deux périodes (`SEUIL_MUET_MS`) ; au-delà, le fait qu'on détient est « on ne l'a
 * pas vu depuis X mn », pas « il est mort ». Un rouge affirmerait la panne ; l'icône se
 * contente de dire qu'on n'a plus de nouvelles, et son infobulle écrit depuis quand.
 *
 * Gris tant que la lecture n'a rien rendu : un rouge pendant le chargement se lirait
 * « tout est mort », ce qui n'est pas la même chose que « on ne sait pas encore ».
 */
function TeteBot({ actif }: { actif: boolean }) {
  const bots = useBots()
  const maintenant = useHorloge(5000)

  const liste = bots.statut === 'pret' ? bots.donnees : []
  const vivants = liste.filter((b) => battementFrais(b, maintenant)).length
  const ton =
    bots.statut !== 'pret' ? 'inconnu' : vivants === liste.length && vivants > 0 ? 'vert' : 'ambre'

  const minutes = SEUIL_MUET_MS / 60_000
  const titre =
    bots.statut !== 'pret'
      ? t('bot.lecture')
      : liste.length === 0
        ? t('bot.aucun')
        : vivants === 0
          ? t('bot.muets', { n: liste.length, min: minutes })
          : vivants === liste.length
            ? t('bot.tous', { v: vivants, n: liste.length })
            : t('bot.certains', { v: vivants, n: liste.length })

  return (
    <a
      href="#bot"
      className={`icone-nav robot ${ton}`}
      aria-current={actif ? 'page' : undefined}
      aria-label={titre}
      title={titre}
    >
      <IconeRobot />
    </a>
  )
}

/**
 * LE BADGE LIVE — collé à la marque, visible sur tous les écrans. Le mode démo a été
 * retiré : il ne fait plus que rappeler que les chiffres sont lus en direct.
 */
function BadgeSource() {
  return (
    <a
      href="#reglages"
      className="badge-source live"
      title={t('app.live-titre')}
    >
      LIVE
    </a>
  )
}

/**
 * QUELLE SOURCE PARLE, ET CE QUE LA CONSOLE PEUT DÉCLENCHER.
 *
 * `lectureSeule` qualifie la SOURCE — l'interface `SourceDonnees` n'a aucune méthode
 * d'écriture, et c'est toujours vrai. Mais l'écrire tel quel à côté du mode Live se
 * lirait « la console n'écrit rien », ce qui ne l'est plus : elle crée des tâches de
 * lecture. On dit donc ce que le MODE permet, pas ce que le type garantit.
 */
function EtatSource() {
  const source = useSourceActive()
  const auth = useAuth()
  return (
    <span className="tertiaire etat-source" title={source.provenance}>
      source : {source.nom}
      {' · file : tâches `read`'}
      {auth.etat === 'echec' && <span style={{ color: 'var(--err)' }}> · non connecté</span>}
    </span>
  )
}
