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

import { useEffect, useState } from 'react'
import { useModeSource, useSourceActive } from './data'
import { useAuth } from './data/auth'
import { emulateurFirestore, projetFirebase } from './data/firebase'
import { useBots, useHorloge } from './data/hooks'
import { battementFrais, SEUIL_MUET_MS } from './data/format'
import { IconeRobot, IconeRoue } from './ui/Icones'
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
 * L'ADRESSE D'UNE PAGE ÉTEINTE NE MÈNE PLUS NULLE PART — elle ramène au Suivi VS.
 *
 * Un `#joueurs` gardé dans un favori, ou dans un lien envoyé la semaine dernière, doit
 * aboutir quelque part. Il aboutit sur la page qui reste, et l'URL est RÉÉCRITE
 * (`replaceState`, pas une nouvelle entrée d'historique) : une adresse `#joueurs` qui
 * afficherait le Suivi VS serait un lien qu'on renverrait en croyant partager autre chose,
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
  const mode = useModeSource()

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

  const Vue = renduDe(cle)

  return (
    <div className="appli">
      <header className="entete">
        {/*
          LE BANDEAU DE PROVENANCE NE SE FERME PAS, ET C'EST LE POINT.
          Un site qui affiche des joueurs, des boucliers et des scores doit dire en
          permanence que rien de tout cela ne vient du terrain. Un bandeau qu'on peut
          masquer serait masqué dès le deuxième jour, et quelqu'un finirait par prendre
          une décision de jeu sur des chiffres inventés.
        */}
        {mode === 'fixtures' ? (
          <div className="bandeau-fake">
            <strong>Données de démonstration</strong> — aucune connexion à Firebase ni au jeu. Les
            chiffres affichés sont des fixtures conformes au contrat Firestore, pas l’état du terrain.
          </div>
        ) : (
          /*
            LE BANDEAU LIVE DIT LES DEUX CHOSES QU'ON A BESOIN DE SAVOIR : d'où viennent les
            chiffres, et ce que la console peut déclencher. Depuis CANA-62 il ne dit plus
            « lecture seule » — ce serait faux : les boutons de recherche créent de vraies
            tâches que des bots exécutent dans le jeu. Ce qui reste vrai, et qui doit rester
            écrit, c'est qu'AUCUN message ne part dans le chat : le partage n'est pas branché.
          */
          <div className={`bandeau-live${emulateurFirestore() ? ' emulateur' : ''}`}>
            {emulateurFirestore() ? (
              <>
                <strong>Émulateur Firestore</strong> — lecture sur{' '}
                <code>{emulateurFirestore()}</code>, PAS sur le projet réel. Les chiffres
                affichés sont ceux de la base locale de test.
              </>
            ) : (
              <>
                <strong>Données réelles</strong> — abonnement Firestore en direct sur{' '}
                <code>{projetFirebase() ?? '(projet inconnu)'}</code>. Les boutons de recherche
                créent de <strong>vraies tâches</strong> <code>effect: "read"</code> qu’un bot
                exécute dans le jeu ; <strong>aucun message n’est posté dans le chat</strong> —
                le partage n’est pas branché.
              </>
            )}
          </div>
        )}
        <div className="entete-barre">
          <div className="marque">
            LW<span>SCOUT</span>
          </div>
          <BadgeSource mode={mode} />
          <nav className="nav">
            {pagesDeLaBarre().map((c) => (
              <a key={c} href={`#${c}`} className="onglet" aria-current={c === cle ? 'page' : undefined}>
                {titreDe(c)}
              </a>
            ))}
          </nav>
          <div className="nav-icones">
            <EtatSource />
            <TeteBot actif={cle === 'bot'} />
            <a
              href="#reglages"
              className="icone-nav"
              aria-current={cle === 'reglages' ? 'page' : undefined}
              aria-label="Réglages"
              title="Réglages — source des données, UID, identification."
            >
              <IconeRoue />
            </a>
          </div>
        </div>
      </header>
      <main className="contenu">
        <Vue />
      </main>
      {/*
        LE JOURNAL EST HORS DES VUES, ET IL LE RESTE.
        Changer d'onglet ne doit pas effacer ce qu'on vient de lire : la question « combien
        ce filtre coûte-t-il ? » se compare d'un écran à l'autre. Il vit donc au niveau de
        l'ossature, comme le bandeau de provenance, et il est repliable mais pas fermable.
      */}
      <ZoneLog />
      {/* Les accusés de réception des gestes de ligne — ils se superposent, ils ne poussent rien. */}
      <Toasts />
    </div>
  )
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
      ? 'État du bot — lecture en cours.'
      : liste.length === 0
        ? 'État du bot — aucun bot déclaré : personne ne peut prendre une tâche.'
        : vivants === 0
          ? `État du bot — aucun des ${liste.length} bot(s) n’a battu depuis ${minutes} mn. On n’a plus de nouvelles ; ce n’est pas la preuve qu’ils sont arrêtés.`
          : vivants === liste.length
            ? `État du bot — ${vivants} bot(s) sur ${liste.length} battent. Tout va bien.`
            : `État du bot — ${vivants} bot(s) sur ${liste.length} battent seulement.`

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
 * LE BADGE DÉMO / LIVE — collé à la marque, visible sur tous les écrans.
 *
 * Il est à GAUCHE, contre le logo, et pas perdu au bout de la barre : la question « est-ce
 * que je regarde le terrain ou une démonstration ? » se pose au premier coup d'œil, avant
 * de lire un chiffre. C'est un lien vers les Réglages parce que la réponse à « ce n'est pas
 * le bon mode » est à un clic, pas à une recherche.
 */
function BadgeSource({ mode }: { mode: ReturnType<typeof useModeSource> }) {
  const live = mode === 'firestore'
  return (
    <a
      href="#reglages"
      className={`badge-source${live ? ' live' : ''}`}
      title={
        live
          ? 'Données réelles, lues en direct dans Firestore. Clique pour revenir en démonstration.'
          : 'Données de démonstration : rien ne vient du terrain. Clique pour choisir la source.'
      }
    >
      {live ? 'LIVE' : 'DÉMO'}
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
  const mode = useModeSource()
  const auth = useAuth()
  return (
    <span className="tertiaire etat-source" title={source.provenance}>
      source : {source.nom}
      {mode === 'firestore' ? (
        <>
          {' · file : tâches `read`'}
          {auth.etat === 'echec' && <span style={{ color: 'var(--err)' }}> · non connecté</span>}
        </>
      ) : (
        ' · lecture seule'
      )}
    </span>
  )
}
