/**
 * L'INTERFACE DE LA SOURCE DE DONNÉES — le seul point que le chantier Firebase remplace.
 *
 * Aucun composant n'importe jamais de fixtures ni de SDK Firebase : tous passent par
 * `useSource()` (voir `hooks.ts`), qui parle à l'implémentation choisie dans `index.ts`.
 * Brancher le réel = écrire un `sourceFirestore.ts` qui implémente cette interface, et
 * changer UNE ligne dans `index.ts`. Zéro changement dans `src/vues/`.
 *
 * ── POURQUOI UN ABONNEMENT, ET PAS UNE PROMESSE ─────────────────────────────────────
 *
 * La forme est celle d'`onSnapshot`, pas celle d'un `fetch` : on s'abonne, on reçoit des
 * états successifs, on se désabonne. C'est la contrainte de l'identité du rôle (« en
 * onSnapshot plutôt qu'en polling : la latence est alors quasi nulle »), et elle doit
 * être dans l'interface DÈS LA V1. Une interface en `Promise` aujourd'hui obligerait à
 * réécrire chaque vue le jour du branchement — exactement ce que cette couche existe
 * pour éviter.
 *
 * ── LECTURE SEULE, ET CE N'EST PAS UN OUBLI ─────────────────────────────────────────
 *
 * Aucune méthode d'écriture ici. Écrire dans `tasks` déclenche une action RÉELLE dans le
 * jeu ; tant que les règles de sécurité Firestore ne sont pas écrites et validées, le
 * site reste en lecture seule. Et le jour où une écriture arrivera, elle suivra le flux
 * en deux temps — chercher, récapituler, envoyer — jamais un simple bouton.
 */

import type {
  Bot,
  ChunkResultat,
  Joueur,
  PuissanceAlliance,
  SemaineDons,
  SemaineVs,
  Tache,
} from './types'

/** À appeler pour couper l'abonnement. Même contrat que le retour d'`onSnapshot`. */
export type Desabonnement = () => void

/**
 * L'état d'un flux, tel qu'une vue doit le peindre.
 *
 * Les trois statuts sont distincts À DESSEIN : « ça charge », « c'est vide » et « ça a
 * raté » n'appellent pas le même geste, et les confondre produit le tableau vide muet
 * que la règle du projet refuse. `donnees` reste toujours défini — un échec n'efface pas
 * ce qu'on affichait déjà.
 */
export interface Etat<T> {
  statut: 'chargement' | 'pret' | 'erreur'
  donnees: T
  /** Renseigné seulement quand `statut === 'erreur'`. */
  erreur?: string
  /** Quand ce flux a reçu sa dernière mise à jour, en ms epoch. */
  recuA?: number
}

export type Ecoute<T> = (etat: Etat<T>) => void

/**
 * CE QUE LA CONSOLE SAIT LIRE.
 *
 * Un flux par collection lue : les trois du schéma (`players`, `bots`, `tasks`), les
 * chunks de résultat d'une tâche, et `vs` — les semaines du duel publiées (CANA-75/76).
 */
export interface SourceDonnees {
  /** Nom de l'implémentation, affiché tel quel dans le bandeau. */
  readonly nom: string
  /** Ce que le bandeau explique à l'utilisateur sur la provenance des chiffres. */
  readonly provenance: string
  /** Faux interdirait toute écriture ; en v1 c'est vrai, et rien n'écrit. */
  readonly lectureSeule: true

  /** `players` — l'état courant le plus frais de chaque joueur vu. */
  joueurs(ecoute: Ecoute<Joueur[]>): Desabonnement

  /** `bots` — identité et battement de cœur. */
  bots(ecoute: Ecoute<Bot[]>): Desabonnement

  /** `tasks` — la file de commandes. */
  taches(ecoute: Ecoute<Tache[]>): Desabonnement

  /**
   * `tasks/{taskId}/result/*` de la DERNIÈRE tâche `verb: "tasks"` terminée.
   *
   * L'écran « Tâches secrètes » lit ça et pas une collection dédiée : les tâches dorées
   * étoilées ne sont pas une collection Firestore, ce sont les lignes d'un résultat
   * (SCHEMA.md §2). `null` = aucune tâche de ce verbe n'a encore abouti.
   */
  dernierResultatTaches(ecoute: Ecoute<ChunkResultat[] | null>): Desabonnement

  /**
   * `vs` — un document par alliance et par semaine, du plus récent au plus ancien.
   *
   * Tableau VIDE = la collection ne porte encore aucune semaine ; ce n'est pas une erreur,
   * et l'écran le dit en toutes lettres (« aucune semaine publiée »). Le site n'écrit
   * JAMAIS dans `vs` : la publication est le travail du publieur PC (CANA-75).
   */
  semainesVs(ecoute: Ecoute<SemaineVs[]>): Desabonnement

  /**
   * `dons` — un document par alliance et par semaine (SCHEMA.md §4 quinquies), les plus
   * récentes d'abord, 12 au plus (plafond des règles). Publié par l'APK, jamais par le site.
   */
  semainesDons(ecoute: Ecoute<SemaineDons[]>): Desabonnement

  /** `puissance` — un document par alliance (docId = slug), 12 au plus. */
  puissances(ecoute: Ecoute<PuissanceAlliance[]>): Desabonnement
}
