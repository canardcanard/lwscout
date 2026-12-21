/**
 * QUELLES PAGES LE SITE SERT — un drapeau, et un seul endroit.
 *
 * ── CE N'EST PAS UNE SUPPRESSION, C'EST UNE MISE EN SOMMEIL ─────────────────────────
 *
 * Décision produit de Canard (chat Orchestration, 2026-12-13) : le site ne garde que le
 * **VS**. Les quatre pages de scan — Joueurs, Boucliers, Chasse, Tâches secrètes —
 * sont éteintes parce que leur chemin de données passe par un scan en jeu, et que le
 * contrôle de débit serveur (CANA-73/74) rend ce chemin coûteux à exposer. La page VS,
 * lui, se lit dans Firestore : deux requêtes ciblées en amont, zéro scan.
 *
 * Leur CODE RESTE. Effacer `VueJoueurs.tsx` ferait perdre, avec le fichier, tous les
 * arbitrages écrits dedans — et il faudrait les retrouver le jour du rallumage. Un
 * drapeau se rallume d'un `false` → `true` ; un fichier effacé se réécrit.
 *
 * ── CE QUE « DÉSACTIVÉE » VEUT DIRE, EXACTEMENT ─────────────────────────────────────
 *
 *   • l'onglet disparaît de la barre ;
 *   • la route n'est plus servie : `#joueurs` renvoie sur la page VS, et l'ADRESSE est
 *     réécrite (`replaceState`) — une URL qui reste `#joueurs` en affichant le VS serait
 *     un lien qu'on enverrait à quelqu'un en croyant partager autre chose ;
 *   • le site s'ouvre directement sur la page VS.
 *
 * Aucun abonnement Firestore n'est ouvert par une page éteinte : ses hooks ne sont jamais
 * montés, puisque son composant ne l'est pas.
 */

import { PageAccueil } from './accueil/PageAccueil'
import { t, type Cle } from './i18n'
import { VueBoucliers } from './vues/VueBoucliers'
import { VueBots } from './vues/VueBots'
import { VueChasse } from './vues/VueChasse'
import { VueDons } from './vues/VueDons'
import { VueJoueurs } from './vues/VueJoueurs'
import { VuePuissance } from './vues/VuePuissance'
import { VueReglages } from './vues/VueReglages'
import { VueSuiviVs } from './vues/VueSuiviVs'
import { VueTachesSecretes } from './vues/VueTachesSecretes'
import { VueTrain } from './vues/VueTrain'
import { PageEvenements } from './evenements/PageEvenements'
import { PageNotes } from './notes/PageNotes'

export const VUES = [
  { cle: 'accueil', titre: 'Accueil', rendu: PageAccueil },
  { cle: 'bot', titre: 'État du bot', rendu: VueBots },
  { cle: 'joueurs', titre: 'Joueurs', rendu: VueJoueurs },
  { cle: 'boucliers', titre: 'Boucliers', rendu: VueBoucliers },
  { cle: 'chasse', titre: 'Chasse', rendu: VueChasse },
  { cle: 'taches', titre: 'Tâches secrètes', rendu: VueTachesSecretes },
  { cle: 'vs', titre: 'VS', rendu: VueSuiviVs },
  { cle: 'dons', titre: 'Dons', rendu: VueDons },
  { cle: 'puissance', titre: 'Puissance', rendu: VuePuissance },
  { cle: 'train', titre: 'Train', rendu: VueTrain },
  { cle: 'evenements', titre: 'Événements', rendu: PageEvenements },
  { cle: 'notes', titre: 'Notes', rendu: PageNotes },
  { cle: 'reglages', titre: 'Réglages', rendu: VueReglages },
] as const

export type CleVue = (typeof VUES)[number]['cle']

/**
 * LE DRAPEAU. Rallumer une page = passer son `false` à `true`, et rien d'autre.
 *
 * `bot` et `reglages` ne sont pas des pages de données : l'un dit si la machine tourne,
 * l'autre porte la bascule Démo / Live. Les éteindre enfermerait la console dans le mode
 * mémorisé par le navigateur, sans moyen d'en sortir.
 */
export const PAGES_ACTIVES: Record<CleVue, boolean> = {
  // La page d'arrivée (demande d'Anthony du 2026-12-20) : VS, Train et événements du jour.
  accueil: true,
  bot: true,
  joueurs: false,
  boucliers: false,
  chasse: false,
  taches: false,
  vs: true,
  // Le suivi de l'alliance (SCHEMA.md §4 quinquies, demande d'Anthony du 2026-12-15) : lu
  // dans Firestore, publié par l'APK sans requête forgée — même nature que la page VS.
  dons: true,
  puissance: true,
  // La page de gestion ligue par ligue (demande d'Anthony du 2026-12-16) : lit les mêmes
  // collections, et garde ses saisies dans le navigateur.
  train: true,
  // L'agenda de l'alliance (demande d'Anthony du 2026-12-20) : lu par tous, écrit par les R4/R5.
  evenements: true,
  // L'outil de notes R4/R5 (demande d'Anthony du 2026-12-21) : une page annexe, hors de la
  // barre, ouverte par une icône réservée à l'administration.
  notes: true,
  reglages: true,
}

/** Là où le site s'ouvre, et où retombe toute adresse qui ne mène nulle part : l'accueil (2026-12-20). */
export const PAGE_DEFAUT: CleVue = 'accueil'

/** Les pages de données actives, dans l'ordre de la barre. Bot et Réglages sont à droite. */
const ORDRE_BARRE: readonly CleVue[] = [
  'joueurs',
  'boucliers',
  'chasse',
  'taches',
  'vs',
  'dons',
  'puissance',
  'train',
  'evenements',
]

export const pagesDeLaBarre = (): CleVue[] => ORDRE_BARRE.filter((c) => PAGES_ACTIVES[c])

export const estActive = (cle: string): cle is CleVue =>
  Object.prototype.hasOwnProperty.call(PAGES_ACTIVES, cle) && PAGES_ACTIVES[cle as CleVue]

/** Le titre dans la langue du site ; `VUES[].titre` garde le libellé source (français). */
export const titreDe = (cle: CleVue): string => t(`page.${cle}` as Cle)

export const renduDe = (cle: CleVue) => VUES.find((v) => v.cle === cle)!.rendu
