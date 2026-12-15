/**
 * LES TYPES DE LA DONNÉE, MOULÉS SUR LE CONTRAT FIRESTORE.
 *
 * Source unique : `lwscout-api/firebase/SCHEMA.md`. Un champ qui n'est pas dans ce
 * document n'a pas sa place ici — si un écran en a besoin, c'est SCHEMA.md qu'on
 * modifie d'abord, pas ce fichier.
 *
 * Les timestamps Firestore sont représentés en **millisecondes epoch** (`number`).
 * C'est le seul écart de forme assumé avec le schéma, et il est local à la couche
 * `data` : l'adaptateur Firestore appellera `.toMillis()` au passage. Les composants
 * ne manipulent donc jamais un objet `Timestamp` propriétaire.
 *
 * ⚠️ `shield` est l'exception, et le schéma la souligne : c'est une heure de chute
 * ABSOLUE en **secondes** epoch, telle que le daemon la rend, pas une durée. On la
 * garde en secondes pour qu'elle reste identique des deux côtés du branchement.
 */

// ───────────────────────────────────────────────────── players (SCHEMA.md §4)

/** L'état courant le plus frais d'un joueur vu. Doc id = `uid`. */
export interface Joueur {
  uid: string
  name: string
  tag: string | null
  allianceId: string | null
  /** Déjà en coordonnées de jeu (`game_xy`) — aucune correction à refaire. */
  x: number
  y: number
  level: number | null
  country: string | null
  /** Heure de chute ABSOLUE, en secondes epoch. `null` = pas de mesure. */
  shield: number | null
  /** Vrai au moment du scan. `shield` absent ne vaut PAS `shielded: false`. */
  shielded: boolean | null
  /** Absent de `hunt` : ne jamais écraser une puissance connue par `null`. */
  power: number | null
  /** Le royaume où la base a été VUE, pas forcément celui d'origine. */
  server: number
  updatedAt: number
  seenBy: string
  sourceTaskId: string
}

// ───────────────────────────────────────────────────────── bots (SCHEMA.md §3)

export type StatutBot = 'idle' | 'busy' | 'offline'

/**
 * LA PHASE DU TUNNEL, telle que l'APK la constate (les trois états de CANA-58).
 *
 * `ok` — le tunnel est monté et le trafic passe · `creux` — il est monté mais le jeu ne
 * répond plus · `absent` — il n'est pas monté. `creux` et `absent` ne se confondent pas :
 * l'un se répare en relançant la connexion du jeu, l'autre en remontant le `VpnService`.
 */
export type PhaseTunnel = 'ok' | 'creux' | 'absent'

/**
 * `bots/{botId}.tunnel` — le constat de l'appareil sur son propre tunnel (contrat CANA-77).
 *
 * ⚠️ UN CHAMP ABSENT N'EST PAS UN CHAMP FAUX. Tant qu'une version d'APK n'écrit pas ce
 * bloc, le document n'en porte pas, et la lecture rend `null` — pas `{ ok: false }`. Un
 * `false` inventé afficherait « tunnel à terre » sur un bot dont on ne sait simplement
 * rien, et enverrait chercher une panne qui n'existe pas.
 */
export interface EtatTunnel {
  ok: boolean
  /** `null` = le document porte `ok` sans nommer la phase. */
  phase: PhaseTunnel | null
  /** Quand le constat a été fait, en **millisecondes** epoch. `null` = non daté. */
  at: number | null
}

/** Un bot, son identité et son battement de cœur. Doc id = `botId`. */
export interface Bot {
  /** Slug stable, immuable. */
  botId: string
  /** L'uid de compte — l'identité vraie, la clé d'autorité. Immuable. */
  uid: string
  name: string
  allianceId: string
  /** Affichage seulement. JAMAIS une clé de routage. */
  tag: string
  server: number
  /** Informatif, réécrit à chaque battement. Aucune décision ne se prend dessus. */
  device: string
  httpPort: number
  status: StatutBot
  currentTask: string | null
  /**
   * Le battement de cœur, en ms epoch. **`null` = aucun battement n'a JAMAIS été écrit.**
   *
   * L'APK le réécrit toutes les 5 minutes (CANA-77/78) ; au-delà de 2 × la période, le bot
   * est MUET — c'est de la télémétrie, pas un verdict : « on ne l'a pas vu depuis 12 mn »
   * et « il est hors ligne » ne sont pas la même phrase, et la seconde serait un pari.
   * `null` se dit « jamais vu » et ne se confond donc jamais avec un silence.
   */
  lastHeartbeat: number | null
  capabilities: string[]
  /** Recopie de `q_status().ok` : connexion vivante ET gabarits présents. */
  daemonOk: boolean
  /** Le constat de tunnel de l'appareil. `null` = le document ne porte pas le champ. */
  tunnel: EtatTunnel | null
  /** La version de l'APK qui bat. `''` = non annoncée. */
  apkVersion: string
  /** D'où vient le battement — `apk` pour le battement de CANA-78. `''` = non dit. */
  source: string
  /**
   * La dernière semaine VS publiée par l'APK, en ms epoch (2026-12-15). `null` = jamais.
   * Le bot auto-inscrit ne bat plus (plus discret) : c'est ce champ qui dit qu'il vit.
   */
  lastPublishAt: number | null
  /** Écrit par l'appareil qui s'est inscrit seul. `null` = fiche historique (enrôlée du PC). */
  inscritAt: number | null
}

// ──────────────────────────────────────────────────────── tasks (SCHEMA.md §1)

/** 0 waiting · 1 running · 2 done · 3 error. */
export type StatutTache = 0 | 1 | 2 | 3
export type VerbeTache = 'search' | 'tasks' | 'hunt'
/** `write` ⟺ la commande poste réellement dans le chat du jeu. */
export type EffetTache = 'read' | 'write'

/** Une commande à exécuter une fois. Doc id auto-généré. */
export interface Tache {
  id: string
  command: string
  verb: VerbeTache
  params: Record<string, unknown>
  effect: EffetTache
  sendIntent: boolean
  botId: string | null
  requireAlliance: string | null
  /** Filtre d'index, JAMAIS une autorisation (SCHEMA.md §1.6). */
  claimKeys: string[]
  createdAt: number
  /** uid Firebase Auth du demandeur humain, pas l'uid de jeu. */
  createdBy: string
  note: string | null

  status: StatutTache
  claimedAt?: number
  claimedByUid?: string
  claimedByBotId?: string
  /** Le PROCESSUS qui exécute, pas le compte : distingue « worker relancé » de « bot mort ». */
  workerId?: string
  attempts?: number
  /** Posé AVANT l'envoi : sa présence seule dit « un message est peut-être parti ». */
  sideEffectStartedAt?: number
  startedAt?: number
  finishedAt?: number
  log?: string
  error?: string | null
  /** En-tête du résultat, recopié tel quel depuis le JSON du daemon. */
  resultSummary?: Record<string, unknown>
  /** Nombre de documents dans `result/`. 0 = rien à lire. */
  resultChunks?: number
}

/** Un chunk de `tasks/{taskId}/result/{chunkId}` — 400 lignes par document. */
export interface ChunkResultat {
  taskId: string
  seq: number
  /** Lignes du JSON du daemon, recopiées SANS retouche. */
  rows: Record<string, unknown>[]
  count: number
  createdAt: number
}

/**
 * Une ligne de `q_tasks` — une tâche secrète dorée étoilée.
 *
 * Forme exacte de `scan_tasks()` (`interceptor/daemon.py`), recopiée sans retouche
 * dans `rows`. Ce n'est PAS une collection Firestore : ça vit dans les chunks de
 * résultat d'une tâche `verb: "tasks"`.
 */
export interface LigneTacheSecrete {
  server: number
  x: number
  y: number
  uuid: number | null
  cfg: string
  fam: string
  lvl: number
  var: number
  /** Fin de la tâche, en secondes epoch. 0 = inconnue. */
  end: number
  /** Épuisée (champ f4 présent). */
  exhausted: boolean
  pillable: boolean
  owner_uid: string | null
  owner_name: string | null
  /** Le tag du propriétaire. */
  abbr: string | null
}

// ──────────────────────────────────────────────────── VS (collection `vs`)
//
// Depuis CANA-76, la page VS lit une VRAIE collection Firestore : `vs`, un document par
// alliance et par semaine, écrit par le publieur du ticket frère CANA-75.
//
//   docId  = `<alliance normalisée>_<année>_<semaine>` — ex. `ehpad-wrgs_2026_50`
//   corps  = le JSON COMPLET de la semaine, tel que l'archive de l'APK le garde
//            (`files/vs_semaines.json`), plus un en-tête de métadonnées.
//
// LE CORPS EST RECOPIÉ, PAS REMODELÉ. Les clés sont celles de l'archive — `jours`,
// `quand`, `somme`, `type`, `joueurs[]`, et dans chaque joueur `rang / uid / nom / score /
// tag / alliance / alliance_id / serveur`. Le site ne renomme rien : le jour où l'APK et
// le web afficheraient deux noms pour le même champ, l'un des deux serait faux.
//
// ⚠️ `quand` est en **secondes** epoch (c'est `time.time()` du moteur), là où `publieAt`
// est un `Timestamp` Firestore traduit en **millisecondes**. Les deux ne mesurent pas la
// même chose : `quand` date le RELEVÉ dans le jeu, `publieAt` date sa PUBLICATION dans la
// base. Un relevé frais publié tard, et un vieux relevé republié, se distinguent par là.

/** Un joueur dans un classement VS — les huit clés de l'archive, sans ajout. */
export interface JoueurVs {
  rang: number
  uid: string
  nom: string
  score: number
  /** Affichage. Deux alliances de royaumes différents peuvent porter le même. */
  tag: string
  alliance: string
  /** Ce qui IDENTIFIE une alliance. Jamais le tag. */
  alliance_id: string
  serveur: number
}

/**
 * Le relevé d'un jour (`jours.1` … `jours.6`) ou le cumul de la semaine (`jours.total`).
 *
 * `somme` est porté par le document et c'est le DISCRIMINANT du jour sans relevé : le
 * serveur répond à un jour non joué par un classement COMPLET dont tous les scores sont à
 * zéro (étalon relevé en vol le 2026-12-07, `core/vs.py::jour_sans_donnees`). Tester
 * « liste vide » laisserait donc passer un jour vide pour un jour joué.
 */
export interface ReleveVs {
  /** 1..6 pour lundi→samedi, `null` sur le cumul. */
  jour: number | null
  /** `type` du protocole : 0 = classement d'un jour, 1 = classement de la semaine. */
  type: number | null
  /** Horodatage du relevé, en **secondes** epoch. `null` = le document ne le dit pas. */
  quand: number | null
  somme: number
  joueurs: JoueurVs[]
}

/** Une alliance du duel — CALCULÉE à partir d'un relevé, jamais stockée. */
export interface AllianceVs {
  alliance_id: string
  tag: string
  nom: string
  effectif: number
  total: number
}

/**
 * Un document de la collection `vs` : une alliance, une semaine.
 *
 * `allianceId` de l'en-tête dit laquelle des deux alliances du duel est LA NÔTRE — c'est
 * ce que l'APK devait deviner en cherchant son propre uid dans les classements, et que la
 * publication rend explicite. Vide = on ne sait pas, et on ne marque alors AUCUNE ligne
 * plutôt qu'un camp au hasard.
 */
export interface SemaineVs {
  /** Le docId, gardé tel quel : c'est lui qui rend chaque semaine adressable. */
  id: string
  /** La semaine ISO, « 2026-W50 ». */
  semaineIso: string
  royaume: number
  /** Notre alliance. `''` = l'en-tête ne la dit pas. */
  allianceId: string
  alliance: string
  tag: string
  /** Quand le doc a été publié dans Firestore, en **millisecondes** epoch. */
  publieAt: number | null
  /** Le `botId` qui a publié. Signature de l'écriture, imposée par les règles. */
  publiePar: string
  /** D'où vient le corps — `apk-archive` pour le publieur de CANA-75. */
  source: string
  /** Clés `'1'`…`'6'` et `'total'`. Une clé absente = ce jour n'a jamais été relevé. */
  jours: Record<string, ReleveVs>
}

// ──────────────────────────────────────── le suivi de l'alliance : dons et puissance
//
// Contrat : `lwscout-api/firebase/SCHEMA.md` §4 quinquies (ajout du 2026-12-15). Les deux
// collections sont publiées par l'APK, SANS requête forgée : elle capte au passage `al.rank`
// (dons) et `dragon.assign.player.info` (puissance). Le site ne fait que lire.

/** Un membre dans `dons/{…}.membres` — le dernier relevé de la semaine. */
export interface MembreDons {
  uid: string
  nom: string
  /** Points de la semaine (onglet Weekly). Ne baisse jamais dans la semaine. */
  weekly: number
  /** Dernier don de la semaine, en **millisecondes** epoch. `0` = aucun don constaté. */
  weeklyDonateTime: number
  /** Rang d'alliance, 1 à 5 (R1…R5). `0` = inconnu. */
  rang: number
}

/** `dons/{alliance}_{année}_{semaine}` — une semaine de dons d'une alliance. */
export interface SemaineDons {
  /** Le docId, gardé tel quel. */
  id: string
  /** La semaine ISO, « 2026-W51 ». */
  semaineIso: string
  annee: number
  semaine: number
  allianceId: string
  alliance: string
  tag: string
  /** Quand le doc a été publié dans Firestore, en **millisecondes** epoch. */
  publieAt: number | null
  publiePar: string
  source: string
  /** Horloge de l'appareil au relevé, en **secondes**. Affichage seulement. */
  releveAt: number | null
  membres: Record<string, MembreDons>
  /** `'1'` (lundi) … `'7'` → uid → points du jour (le maximum relevé ce jour-là). */
  jours: Record<string, Record<string, number>>
}

/** Un membre dans un document `puissance` — le dernier relevé de la semaine. */
export interface MembrePuissance {
  uid: string
  nom: string
  heroPower: number | null
  armyPower: number | null
  /** SUPPOSÉ puissance totale (≠ héros + armée), cf. SCHEMA.md §4 quinquies. */
  power: number | null
  lv: number | null
}

/** `puissance/{alliance}_{année}_{semaine}` — la puissance des membres, une semaine. */
export interface PuissanceAlliance {
  /** Le docId. Ancien format (APK ≤ 0.6.56) : le slug d'alliance seul, sans semaine. */
  id: string
  /** « 2026-W51 », ou `''` dans l'ancien format. */
  semaineIso: string
  allianceId: string
  alliance: string
  tag: string
  publieAt: number | null
  publiePar: string
  source: string
  /** Horloge de l'appareil au relevé, en **secondes**. */
  releveAt: number | null
  membres: Record<string, MembrePuissance>
  /** Le jour (`'1'`…`'7'`, ou une date dans l'ancien format) → uid → heroPower. */
  jours: Record<string, Record<string, number>>
}
