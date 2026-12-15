/**
 * LE JEU DE DONNÉES DE LA V1 — statique, et conforme au contrat Firestore.
 *
 * Chaque document ci-dessous passerait `firestore.rules` tel quel : mêmes noms de champs,
 * mêmes types, mêmes unités que `lwscout-api/firebase/SCHEMA.md`. Les valeurs s'inspirent
 * de `firebase/EXEMPLES.md` (royaume 1524, uid Razor / Caneton) pour qu'on reconnaisse le
 * terrain au premier coup d'œil.
 *
 * ⚠️ CE FICHIER EST LE SEUL À CONNAÎTRE DES VALEURS EN DUR. Il disparaîtra au branchement
 * Firebase ; rien d'autre dans `src/` ne doit l'importer, hors `sourceFixtures.ts`.
 *
 * LES HORODATAGES SONT RELATIFS À L'OUVERTURE DE LA PAGE, et c'est voulu : un bouclier
 * figé au 4 novembre afficherait « tombé il y a 35 jours » sur toutes les lignes, et on ne
 * verrait jamais un compte à rebours fonctionner. Les décalages, eux, sont fixes.
 */

import type {
  Bot,
  ChunkResultat,
  Joueur,
  LigneTacheSecrete,
  PuissanceAlliance,
  SemaineDons,
  SemaineVs,
  Tache,
} from './types'

/** Instant de référence, figé à l'import pour que toute la page soit cohérente. */
const MAINTENANT = Date.now()
const MS = (minutes: number) => MAINTENANT + minutes * 60_000
/** Les boucliers sont en SECONDES epoch (SCHEMA.md §4) — pas en millisecondes. */
const S = (minutes: number) => Math.floor((MAINTENANT + minutes * 60_000) / 1000)

const WRGS = '016c26894efd43b3bcb70f18bfc05696'
const LUCI = '7d1e4a0bb9c84f2f9a6e0c2b5d38f471'
const NOCT = 'c41a9f6e2b7d4e18a05c3f8b9d6e2a74'

// ──────────────────────────────────────────────────────────────────── players

/**
 * Lignes abrégées : seuls les champs variables sont écrits, le reste est complété par
 * `joueur()`. Un tableau de 24 documents complets serait illisible et inventerait des
 * divergences entre lignes là où il n'y en a pas.
 */
type Brouillon = Partial<Joueur> & Pick<Joueur, 'uid' | 'name' | 'x' | 'y'>

function joueur(b: Brouillon): Joueur {
  return {
    tag: null,
    allianceId: null,
    level: null,
    country: 'fr',
    shield: null,
    shielded: null,
    power: null,
    server: 1524,
    updatedAt: MS(-4),
    seenBy: 'razor',
    sourceTaskId: '8aKqz1Lm3pR7vTnX4bQc',
    ...b,
  }
}

export const JOUEURS: Joueur[] = [
  // ── Wrgs, notre alliance. Scan `search` complet : puissance renseignée.
  joueur({ uid: '2093638339001524', name: 'Razor351', tag: 'Wrgs', allianceId: WRGS, x: 612, y: 844, level: 33, shield: S(192), shielded: true, power: 196_000_000 }),
  joueur({ uid: '2093638401001524', name: 'Krommel', tag: 'Wrgs', allianceId: WRGS, x: 604, y: 851, level: 32, shield: S(47), shielded: true, power: 171_400_000 }),
  joueur({ uid: '2093638712001524', name: 'Fenrir', tag: 'Wrgs', allianceId: WRGS, x: 618, y: 839, level: 31, shield: S(12), shielded: true, power: 148_900_000 }),
  joueur({ uid: '2093639004001524', name: 'Bastien', tag: 'Wrgs', allianceId: WRGS, x: 599, y: 860, level: 30, shield: null, shielded: false, power: 122_300_000 }),
  joueur({ uid: '2093639338001524', name: 'Orval', tag: 'Wrgs', allianceId: WRGS, x: 625, y: 833, level: 29, shield: S(-18), shielded: true, power: 98_700_000 }),
  joueur({ uid: '2093639551001524', name: 'Mirko', tag: 'Wrgs', allianceId: WRGS, x: 607, y: 848, level: 28, shield: null, shielded: false, power: 84_050_000 }),

  // ── LuCi, l'alliance adverse du duel.
  joueur({ uid: '2312979772001524', name: 'Caneton', tag: 'LuCi', allianceId: LUCI, x: 433, y: 701, level: 29, shield: S(117), shielded: true, power: 84_000_000 }),
  joueur({ uid: '2312980113001524', name: 'Sylvar', tag: 'LuCi', allianceId: LUCI, x: 441, y: 694, level: 33, shield: S(1_612), shielded: true, power: 204_600_000 }),
  joueur({ uid: '2312980447001524', name: 'Ildris', tag: 'LuCi', allianceId: LUCI, x: 428, y: 712, level: 31, shield: S(5), shielded: true, power: 139_800_000 }),
  joueur({ uid: '2312980889001524', name: 'Pernelle', tag: 'LuCi', allianceId: LUCI, x: 450, y: 688, level: 30, shield: null, shielded: false, power: 110_200_000 }),
  joueur({ uid: '2312981204001524', name: 'Toulec', tag: 'LuCi', allianceId: LUCI, x: 437, y: 705, level: 27, shield: S(-240), shielded: true, power: 71_500_000, updatedAt: MS(-190) }),

  // ── Nocturne, vue de passage sur un autre royaume (lecture cross-serveur).
  joueur({ uid: '1884220031001509', name: 'Halvard', tag: 'Noct', allianceId: NOCT, x: 288, y: 377, level: 32, shield: S(63), shielded: true, power: 183_900_000, server: 1509, seenBy: 'caneton', sourceTaskId: 'Kp4mX2nR8vQc1LtB7wZd' }),
  joueur({ uid: '1884220374001509', name: 'Sorlin', tag: 'Noct', allianceId: NOCT, x: 294, y: 369, level: 30, shield: null, shielded: false, power: 126_400_000, server: 1509, seenBy: 'caneton', sourceTaskId: 'Kp4mX2nR8vQc1LtB7wZd' }),
  joueur({ uid: '1884220698001509', name: 'Vaube', tag: 'Noct', allianceId: NOCT, x: 281, y: 384, level: 28, shield: S(29), shielded: true, power: 92_100_000, server: 1509, seenBy: 'caneton', sourceTaskId: 'Kp4mX2nR8vQc1LtB7wZd' }),

  // ── SANS ALLIANCE, ET VUS PAR `hunt` : PAS DE PUISSANCE.
  //
  // `q_hunt` ne renvoie pas `power` (SCHEMA.md §4, piège d'upsert) : ces lignes portent
  // donc `power: null`, et l'écran doit le DIRE plutôt qu'afficher « 0 ». C'est le cas
  // qui vérifie que la colonne chiffrée sait distinguer « zéro » de « pas mesuré ».
  joueur({ uid: '2093641120001524', name: 'Garik', x: 660, y: 812, level: 26, shielded: false, shield: null, power: null, seenBy: 'razor', sourceTaskId: 'Rt7bN3pL9xKw2mQa5eYc', updatedAt: MS(-12) }),
  joueur({ uid: '2093641477001524', name: 'Lom', x: 673, y: 805, level: 25, shielded: false, shield: null, power: null, seenBy: 'razor', sourceTaskId: 'Rt7bN3pL9xKw2mQa5eYc', updatedAt: MS(-12) }),
  joueur({ uid: '2093641803001524', name: 'Ebbe', x: 651, y: 821, level: 24, shielded: false, shield: null, power: null, seenBy: 'razor', sourceTaskId: 'Rt7bN3pL9xKw2mQa5eYc', updatedAt: MS(-12) }),
  joueur({ uid: '2093642159001524', name: 'Nyssa', x: 668, y: 798, level: 23, shielded: false, shield: null, power: null, country: null, seenBy: 'razor', sourceTaskId: 'Rt7bN3pL9xKw2mQa5eYc', updatedAt: MS(-12) }),

  // ── Relevé ANCIEN : la fraîcheur doit se voir, un chiffre de trois jours aussi.
  joueur({ uid: '2093642488001524', name: 'Drest', tag: 'Wrgs', allianceId: WRGS, x: 588, y: 877, level: 27, shield: S(-3_400), shielded: true, power: 76_900_000, updatedAt: MS(-4_310) }),
  joueur({ uid: '2312981630001524', name: 'Ourcq', tag: 'LuCi', allianceId: LUCI, x: 455, y: 679, level: 26, shield: null, shielded: false, power: 68_200_000, updatedAt: MS(-4_310) }),
]

// ─────────────────────────────────────────────────────────────────────── bots
//
// CINQ BOTS, CINQ SITUATIONS — parce que les cinq ne se présentent jamais ensemble en
// vrai. L'écran distingue `actif`, `degrade`, `muet` et `jamais-vu` (CANA-79) ; le
// cinquième bot porte la situation de CANA-81 — il bat, son tunnel passe, et son daemon
// est coupé : il doit sortir VERT, avec « Tunnel ok · Daemon à l'arrêt » à côté. Une
// fixture qui n'en montrerait que deux rendrait les autres invérifiables ailleurs que sur
// la base réelle, au moment précis où elles tombent.

/** Le constat de tunnel écrit par l'APK (contrat CANA-77). */
const tunnel = (ok: boolean, phase: 'ok' | 'creux' | 'absent', ageMin: number) => ({
  ok,
  phase,
  at: MS(-ageMin),
})

/** La version d'APK qui bat — celle de la recette VS du 2026-12-13. */
const APK = '0.6.37'

export const BOTS: Bot[] = [
  {
    botId: 'razor',
    uid: '2093638339001524',
    name: 'Razor351',
    allianceId: WRGS,
    tag: 'Wrgs',
    server: 1524,
    device: '127.0.0.1:5565',
    httpPort: 8779,
    status: 'busy',
    currentTask: 'Rt7bN3pL9xKw2mQa5eYc',
    // 2 mn : moins d'une période de battement, donc parfaitement frais.
    lastHeartbeat: MS(-2),
    capabilities: ['search', 'tasks', 'hunt'],
    daemonOk: true,
    tunnel: tunnel(true, 'ok', 2),
    apkVersion: APK,
    source: 'apk',
    lastPublishAt: null,
    inscritAt: null,
  },
  {
    // LE BOT DÉGRADÉ — et c'est le cas qui a motivé ce ticket, à l'envers. Il bat, donc
    // l'APK tourne ; il rapporte lui-même que le jeu ne répond plus derrière un tunnel
    // pourtant monté (phase `creux`, CANA-58). Ni mort, ni opérationnel.
    botId: 'caneton',
    uid: '2312979772001524',
    name: 'Caneton',
    allianceId: LUCI,
    tag: 'LuCi',
    server: 1524,
    device: '127.0.0.1:5567',
    httpPort: 8781,
    status: 'idle',
    currentTask: null,
    lastHeartbeat: MS(-4),
    capabilities: ['search', 'hunt'], // pas de gabarit de partage : pas de `tasks`
    daemonOk: true,
    tunnel: tunnel(false, 'creux', 4),
    apkVersion: APK,
    source: 'apk',
    lastPublishAt: null,
    inscritAt: null,
  },
  {
    // LE BOT MUET. Plus de 10 mn (2 × la période) sans battement. L'écran écrit « vu il y
    // a 23 mn » — PAS « hors-ligne » : on ne sait pas s'il tourne, on sait qu'il n'écrit
    // plus. Son dernier constat de tunnel reste affiché, daté de son dernier battement.
    botId: 'vigie',
    uid: '2093640012001524',
    name: 'Vigie',
    allianceId: WRGS,
    tag: 'Wrgs',
    server: 1524,
    device: '127.0.0.1:5569',
    httpPort: 8783,
    status: 'idle',
    currentTask: null,
    lastHeartbeat: MS(-23),
    capabilities: ['search', 'tasks', 'hunt'],
    daemonOk: false,
    tunnel: tunnel(true, 'ok', 23),
    apkVersion: '0.6.35',
    source: 'apk',
    lastPublishAt: null,
    inscritAt: null,
  },
  {
    // JAMAIS VU — déclaré dans la base, aucun battement n'a JAMAIS été écrit. Ni `tunnel`,
    // ni `apkVersion` : une version d'APK antérieure au battement de CANA-78 est dans ce
    // cas exact, et ce n'est pas une panne.
    botId: 'phare',
    uid: '2093641455001524',
    name: 'Phare',
    allianceId: WRGS,
    tag: 'Wrgs',
    server: 1524,
    device: '127.0.0.1:5571',
    httpPort: 8785,
    status: 'offline',
    currentTask: null,
    lastHeartbeat: null,
    capabilities: ['search'],
    daemonOk: false,
    tunnel: null,
    apkVersion: '',
    source: '',
    lastPublishAt: null,
    inscritAt: null,
  },
  {
    // DAEMON À L'ARRÊT, ET POURTANT VERT — c'est le cas de CANA-81, celui du poste de
    // Canard : il bat, son tunnel passe, et `daemonOk` est faux parce que le daemon PC a
    // été coupé exprès. La pastille est VERTE (Disponible), la ligne de faits dit
    // « Tunnel ok · Daemon à l'arrêt », et la seule conséquence réelle reste qu'il n'est
    // pas proposé pour prendre une tâche — la file passe par le daemon.
    botId: 'orval',
    uid: '2093639338001524',
    name: 'Orval',
    allianceId: WRGS,
    tag: 'Wrgs',
    server: 1524,
    device: '127.0.0.1:5573',
    httpPort: 8787,
    status: 'idle',
    currentTask: null,
    lastHeartbeat: MS(-6),
    capabilities: ['search', 'hunt'],
    daemonOk: false,
    tunnel: tunnel(true, 'ok', 6),
    apkVersion: APK,
    source: 'apk',
    lastPublishAt: null,
    inscritAt: null,
  },
]

// ────────────────────────────────────────────────────────────────────── tasks

export const TACHES: Tache[] = [
  {
    id: 'Rt7bN3pL9xKw2mQa5eYc',
    command: 'hunt servers=1524 tag=LuCi',
    verb: 'hunt',
    params: { servers: [1524], tag: 'LuCi' },
    effect: 'read',
    sendIntent: false,
    botId: 'razor',
    requireAlliance: null,
    claimKeys: ['bot:razor'],
    createdAt: MS(-13),
    createdBy: 'Hn2pQv8wXzA1bC3dE4fG5hJ6kL7m',
    note: null,
    status: 1,
    claimedAt: MS(-12.9),
    claimedByUid: '2093638339001524',
    claimedByBotId: 'razor',
    workerId: 'razor@DESKTOP-ANTHONY#3f1a',
    attempts: 1,
    startedAt: MS(-12.9),
  },
  {
    id: '8aKqz1Lm3pR7vTnX4bQc',
    command: 'tasks servers=1524 state=pillable lvl=25',
    verb: 'tasks',
    params: { servers: [1524], state: 'pillable', lvl: 25 },
    effect: 'read',
    sendIntent: false,
    botId: null,
    requireAlliance: null,
    claimKeys: ['any'],
    createdAt: MS(-9),
    createdBy: 'Hn2pQv8wXzA1bC3dE4fG5hJ6kL7m',
    note: 'repérage avant la guerre de samedi',
    status: 2,
    claimedAt: MS(-8.9),
    claimedByUid: '2093638339001524',
    claimedByBotId: 'razor',
    workerId: 'razor@DESKTOP-ANTHONY#3f1a',
    attempts: 1,
    startedAt: MS(-8.9),
    finishedAt: MS(-8.1),
    log: '1524 : 7 tâches dorées étoilées, 5 pillables, 4,8 s',
    resultSummary: { mode: 'list', servers: [1524], state: 'pillable', lvl_min: 25, count: 7, pillable: 5 },
    resultChunks: 1,
  },
  {
    id: 'Kp4mX2nR8vQc1LtB7wZd',
    command: 'search server=1509 tag=Noct shield=4',
    verb: 'search',
    params: { server: 1509, tag: 'Noct', shield: 4 },
    effect: 'read',
    sendIntent: false,
    botId: null,
    requireAlliance: null,
    claimKeys: ['any'],
    createdAt: MS(-31),
    createdBy: 'Hn2pQv8wXzA1bC3dE4fG5hJ6kL7m',
    note: null,
    status: 2,
    claimedAt: MS(-30.8),
    claimedByUid: '2312979772001524',
    claimedByBotId: 'caneton',
    workerId: 'caneton@DESKTOP-ANTHONY#b204',
    attempts: 1,
    startedAt: MS(-30.8),
    finishedAt: MS(-30.1),
    log: 'Noct (1509) : 3 bases sous les 4 h, 402,4 M de puissance, 3,1 s',
    resultSummary: { server: 1509, aid: NOCT, tag: 'Noct', shield_max_h: 4, with_power: true, count: 3, total_power: 402_400_000, scan_s: 3.1 },
    resultChunks: 1,
  },
  {
    // LA TÂCHE À EFFET DE BORD TOMBÉE EN ERREUR, avec `sideEffectStartedAt` posé.
    //
    // Le signal le plus important du schéma (§1.5) : un message est PEUT-ÊTRE parti dans
    // le jeu. Elle ne repassera jamais en attente — ni par le balayeur, ni par un admin.
    // L'écran doit le dire, sinon personne n'ira vérifier dans le jeu.
    id: 'Zq9wE1rT4yU7iO2pA5sD',
    command: 'tasks servers=1524 dest=alliance send=1 max=10',
    verb: 'tasks',
    params: { servers: [1524], dest: 'alliance', send: true, max: 10 },
    effect: 'write',
    sendIntent: true,
    botId: 'razor',
    requireAlliance: WRGS,
    claimKeys: ['bot:razor', `alliance:${WRGS}`],
    createdAt: MS(-74),
    createdBy: 'Hn2pQv8wXzA1bC3dE4fG5hJ6kL7m',
    note: 'partage des dorées du matin',
    status: 3,
    claimedAt: MS(-73.8),
    claimedByUid: '2093638339001524',
    claimedByBotId: 'razor',
    workerId: 'razor@DESKTOP-ANTHONY#9c17',
    attempts: 1,
    startedAt: MS(-73.8),
    sideEffectStartedAt: MS(-73.6),
    finishedAt: MS(-72.6),
    error: 'bail expiré — reprise humaine requise',
  },
  {
    id: 'Vb3nM6kJ9hG2fD5sA8qW',
    command: 'search server=1524 shield=0 lvl=25',
    verb: 'search',
    params: { server: 1524, shield: 0, lvl: 25 },
    effect: 'read',
    sendIntent: false,
    botId: null,
    requireAlliance: null,
    claimKeys: ['any'],
    createdAt: MS(-1.4),
    createdBy: 'Hn2pQv8wXzA1bC3dE4fG5hJ6kL7m',
    note: null,
    status: 0,
    attempts: 0,
  },
]

// ───────────────────────── tasks/{taskId}/result/* — les tâches dorées étoilées

/**
 * Les lignes de `q_tasks`, recopiées SANS retouche dans `rows` (SCHEMA.md §2).
 * `cfg` = famille 6000 + niveau sur deux chiffres + variante 01 (`scan_tasks`).
 */
const LIGNES_TACHES: LigneTacheSecrete[] = [
  { server: 1524, x: 612, y: 844, uuid: 884102, cfg: '60003301', fam: '6000', lvl: 33, var: 1, end: S(-12), exhausted: false, pillable: true, owner_uid: '2093638339001524', owner_name: 'Razor351', abbr: 'Wrgs' },
  { server: 1524, x: 441, y: 694, uuid: 884117, cfg: '60003201', fam: '6000', lvl: 32, var: 1, end: S(-38), exhausted: false, pillable: true, owner_uid: '2312980113001524', owner_name: 'Sylvar', abbr: 'LuCi' },
  { server: 1524, x: 604, y: 851, uuid: 884133, cfg: '60003101', fam: '6000', lvl: 31, var: 1, end: S(-67), exhausted: false, pillable: true, owner_uid: '2093638401001524', owner_name: 'Krommel', abbr: 'Wrgs' },
  { server: 1524, x: 428, y: 712, uuid: 884150, cfg: '60002901', fam: '6000', lvl: 29, var: 1, end: S(-94), exhausted: false, pillable: true, owner_uid: '2312980447001524', owner_name: 'Ildris', abbr: 'LuCi' },
  { server: 1524, x: 599, y: 860, uuid: 884168, cfg: '60002801', fam: '6000', lvl: 28, var: 1, end: S(-151), exhausted: false, pillable: true, owner_uid: '2093639004001524', owner_name: 'Bastien', abbr: 'Wrgs' },
  // ── ÉPUISÉE : le champ f4 est là, donc elle n'est plus pillable. Elle reste affichée —
  // disparaître ferait croire à un relevé incomplet.
  { server: 1524, x: 450, y: 688, uuid: 884184, cfg: '60003001', fam: '6000', lvl: 30, var: 1, end: S(-201), exhausted: true, pillable: false, owner_uid: '2312980889001524', owner_name: 'Pernelle', abbr: 'LuCi' },
  // ── PROPRIÉTAIRE INCONNU : le bloc ne portait pas le joueur. `null`, pas « ? » inventé.
  { server: 1524, x: 633, y: 826, uuid: 884199, cfg: '60002701', fam: '6000', lvl: 27, var: 1, end: 0, exhausted: false, pillable: false, owner_uid: null, owner_name: null, abbr: null },
]

export const RESULTAT_TACHES: ChunkResultat[] = [
  {
    taskId: '8aKqz1Lm3pR7vTnX4bQc',
    seq: 0,
    rows: LIGNES_TACHES as unknown as Record<string, unknown>[],
    count: LIGNES_TACHES.length,
    createdAt: MS(-8.1),
  },
]

// ────────────────────────────────────────── Suivi VS (collection `vs`, CANA-75/76)
//
// Deux semaines, comme en vrai : une semaine en cours (partielle, pas de cumul publié) et
// la semaine précédente (complète, avec son `jours.total`). C'est ce qui rend vérifiables
// en Démo les deux états que la base réelle ne montre pas en même temps — le sélecteur de
// semaine, et le Total CALCULÉ face au Total PUBLIÉ.

const AL_WRGS = { tag: 'Wrgs', nom: 'War Rogues', aid: WRGS }
const AL_LUCI = { tag: 'LuCi', nom: 'Lux Civitas', aid: LUCI }

/** Un joueur de classement : les huit clés de l'archive, et rien d'autre. */
function jv(
  rang: number,
  uid: string,
  nom: string,
  score: number,
  cote: 'nous' | 'eux',
): import('./types').JoueurVs {
  const a = cote === 'nous' ? AL_WRGS : AL_LUCI
  return { rang, uid, nom, score, tag: a.tag, alliance: a.nom, alliance_id: a.aid, serveur: 1524 }
}

/** Un relevé de jour, trié par score — la forme exacte de `jours.{n}` dans le document. */
function releve(
  jour: number | null,
  type: number,
  ageS: number,
  lignes: [string, string, number, 'nous' | 'eux'][],
): import('./types').ReleveVs {
  const joueurs = [...lignes]
    .sort((a, b) => b[2] - a[2])
    .map((l, i) => jv(i + 1, l[0], l[1], l[2], l[3]))
  return {
    jour,
    type,
    // SECONDES epoch, comme le moteur l'écrit — pas des millisecondes.
    quand: Math.floor(MAINTENANT / 1000) - ageS,
    somme: joueurs.reduce((t, j) => t + j.score, 0),
    joueurs,
  }
}

const S49_LUN = releve(1, 0, 601_200, [
  ['2093638339001524', 'Razor351', 5_118_400, 'nous'],
  ['2093638401001524', 'Krommel', 3_204_900, 'nous'],
  ['2093638712001524', 'Fenrir', 2_880_100, 'nous'],
  ['2312980113001524', 'Sylvar', 4_902_700, 'eux'],
  ['2312979772001524', 'Caneton', 3_118_600, 'eux'],
  ['2312980447001524', 'Ildris', 1_774_000, 'eux'],
])

const S49_MAR = releve(2, 0, 514_800, [
  ['2093638339001524', 'Razor351', 4_402_100, 'nous'],
  ['2093638712001524', 'Fenrir', 3_019_800, 'nous'],
  ['2093639338001524', 'Orval', 1_660_300, 'nous'],
  ['2312980113001524', 'Sylvar', 3_880_400, 'eux'],
  ['2312979772001524', 'Caneton', 2_204_900, 'eux'],
])

/**
 * LE CUMUL PUBLIÉ PAR LE JEU — et il ne vaut PAS la somme des deux jours ci-dessus.
 *
 * C'est le point : le classement de semaine est un relevé À PART (`type: 1`), qui compte
 * les jours qu'on n'a pas captés. « Pernelle » y figure sans apparaître dans aucun jour —
 * exactement ce qu'on voit en vol. Un écran qui recalculerait le total par-dessus
 * effacerait cette information, et afficherait un chiffre plus petit que le vrai.
 */
const S49_TOTAL = releve(null, 1, 512_000, [
  ['2093638339001524', 'Razor351', 9_520_500, 'nous'],
  ['2093638401001524', 'Krommel', 3_204_900, 'nous'],
  ['2093638712001524', 'Fenrir', 5_899_900, 'nous'],
  ['2093639338001524', 'Orval', 1_660_300, 'nous'],
  ['2312980113001524', 'Sylvar', 8_783_100, 'eux'],
  ['2312979772001524', 'Caneton', 5_323_500, 'eux'],
  ['2312980447001524', 'Ildris', 1_774_000, 'eux'],
  ['2312980889001524', 'Pernelle', 1_402_800, 'eux'],
])

const S50_LUN = releve(1, 0, 183_600, [
  ['2093638339001524', 'Razor351', 4_812_000, 'nous'],
  ['2093638401001524', 'Krommel', 3_940_500, 'nous'],
  ['2093638712001524', 'Fenrir', 2_118_000, 'nous'],
  ['2093639004001524', 'Bastien', 1_604_200, 'nous'],
  ['2312980113001524', 'Sylvar', 5_221_600, 'eux'],
  ['2312979772001524', 'Caneton', 3_088_900, 'eux'],
  ['2312980447001524', 'Ildris', 2_740_300, 'eux'],
  ['2312980889001524', 'Pernelle', 1_219_400, 'eux'],
])

const S50_MAR = releve(2, 0, 97_200, [
  ['2093638339001524', 'Razor351', 6_402_300, 'nous'],
  ['2093638401001524', 'Krommel', 2_877_100, 'nous'],
  ['2093638712001524', 'Fenrir', 2_655_800, 'nous'],
  ['2093639338001524', 'Orval', 1_902_000, 'nous'],
  ['2093639551001524', 'Mirko', 884_600, 'nous'],
  ['2312980113001524', 'Sylvar', 4_118_900, 'eux'],
  ['2312979772001524', 'Caneton', 3_902_400, 'eux'],
  ['2312980447001524', 'Ildris', 1_477_200, 'eux'],
])

const S50_MER = releve(3, 0, 420, [
  ['2093638339001524', 'Razor351', 3_204_700, 'nous'],
  ['2093638401001524', 'Krommel', 2_011_300, 'nous'],
  ['2093638712001524', 'Fenrir', 1_566_900, 'nous'],
  ['2312980113001524', 'Sylvar', 2_980_100, 'eux'],
  ['2312979772001524', 'Caneton', 2_244_800, 'eux'],
  ['2312980889001524', 'Pernelle', 1_033_500, 'eux'],
  ['2312981204001524', 'Toulec', 622_700, 'eux'],
])

/**
 * UN JOUR NON JOUÉ N'EST PAS UN JOUR ABSENT — étalon relevé en vol le 2026-12-07.
 *
 * Le serveur répond à un jeudi demandé depuis un mercredi par un classement COMPLET —
 * mêmes uid, mêmes champs — dont tous les scores valent zéro. La fixture le reproduit
 * pour que l'écran soit vérifiable sur ce cas-là : c'est la SOMME qui doit le trancher,
 * pas la longueur de la liste.
 */
const S50_JEU: import('./types').ReleveVs = {
  jour: 4,
  type: 0,
  quand: Math.floor(MAINTENANT / 1000) - 300,
  somme: 0,
  joueurs: S50_MER.joueurs.map((j) => ({ ...j, score: 0 })),
}

export const SEMAINES_VS: SemaineVs[] = [
  {
    // La semaine EN COURS : mercredi relevé, jeudi non joué, vendredi et samedi absents,
    // et AUCUN `jours.total` — le cumul de semaine n'a pas encore été publié. L'écran
    // doit alors additionner ce qu'il a, et DIRE qu'il l'a additionné.
    id: 'war-rogues_2026_50',
    semaineIso: '2026-W50',
    royaume: 1524,
    allianceId: WRGS,
    alliance: 'War Rogues',
    tag: 'Wrgs',
    publieAt: MS(-7),
    publiePar: 'razor-mumu',
    source: 'apk-archive',
    jours: { '1': S50_LUN, '2': S50_MAR, '3': S50_MER, '4': S50_JEU },
  },
  {
    // La semaine PRÉCÉDENTE : deux jours relevés, et le cumul publié par le jeu.
    id: 'war-rogues_2026_49',
    semaineIso: '2026-W49',
    royaume: 1524,
    allianceId: WRGS,
    alliance: 'War Rogues',
    tag: 'Wrgs',
    publieAt: MS(-8_500),
    publiePar: 'razor-mumu',
    source: 'apk-archive',
    jours: { '1': S49_LUN, '2': S49_MAR, total: S49_TOTAL },
  },
  {
    // ── LA SEMAINE 50 DE L'AUTRE ALLIANCE ────────────────────────────────────────────
    //
    // ⚠️ ELLE PORTE LE MÊME NUMÉRO DE SEMAINE QUE LA PREMIÈRE, et c'est tout le sujet du
    // sélecteur d'alliance (CANA-79). Un second bot publie dans `vs` depuis le camp d'en
    // face : son document a la même forme, le même libellé « semaine 50 », et les mêmes
    // joueurs à l'intérieur — mais son `allianceId` d'en-tête désigne LuCi, donc le
    // liseret vert, le filtre « notre » et le face-à-face basculent de camp.
    //
    // Sans choix d'alliance en tête d'écran, c'est le docId qui départagerait les deux
    // (`parSemaineDecroissante`) : on croirait lire son duel, on lirait celui des
    // voisins, et rien à l'écran ne le signalerait. La fixture rend ce piège visible en
    // Démo, au lieu d'attendre qu'un deuxième bot publie en vrai pour le découvrir.
    //
    // Le corps est volontairement recopié de la 50 : les chiffres du DUEL sont les mêmes
    // vus des deux côtés — c'est l'en-tête qui change, pas les scores.
    id: 'lux-civitas_2026_50',
    semaineIso: '2026-W50',
    royaume: 1524,
    allianceId: LUCI,
    alliance: 'Lux Civitas',
    tag: 'LuCi',
    publieAt: MS(-19),
    publiePar: 'caneton-mumu',
    source: 'apk-archive',
    jours: { '1': S50_LUN, '2': S50_MAR, '3': S50_MER },
  },
]

// ──────────────────────────────────────────────────── dons et puissance (§4 quinquies)
//
// Valeurs du relevé réel d'EHPAD WRGS [EPAD], semaine 2026-W51, mardi (jour 2) — les
// sept premiers noms et leurs chiffres sont ceux de l'écran du jeu ; les autres membres et
// leurs uid sont inventés. ⚠️ Ici les dates sont FIXES (et non relatives à l'ouverture) :
// la semaine affichée est une semaine précise, et l'écran sait dire qu'elle n'est pas la
// semaine courante — c'est justement ce repli qu'on veut voir fonctionner en Démo.

const EPAD = '9b3e5f17c2a84d6e8f0a1b2c3d4e5f60'
const AL_EPAD = { allianceId: EPAD, alliance: 'EHPAD WRGS', tag: 'EPAD' }
/** Une heure locale fixe en ms : `quand(15, 10, 42)` = 15 décembre 2026, 10:42. */
const quand = (jour: number, h: number, m: number) => new Date(2026, 11, jour, h, m).getTime()

/** [uid, nom, lundi, mardi, rang, dernier don (ms, 0 = aucun), héros, armée, totale, niveau] */
type BrouillonMembre = [string, string, number, number, number, number, number, number, number, number]

const MEMBRES_EPAD: BrouillonMembre[] = [
  ['1205219259001524', 'Floflolerigolo', 6_500, 4_900, 4, quand(15, 9, 12), 80_111_650, 36_057_950, 138_950_290, 30],
  ['1187402235001524', 'Saliberne 2', 5_800, 2_200, 3, quand(15, 8, 47), 61_402_118, 29_870_400, 104_215_772, 28],
  ['1214773906001524', 'XVI Tolveik', 6_400, 0, 4, quand(14, 22, 5), 72_880_031, 33_104_220, 121_640_909, 29],
  ['1199305127001524', 'Boubou Scuba 2', 5_600, 0, 3, quand(14, 19, 31), 54_316_870, 25_402_660, 92_118_430, 27],
  ['1133128001001524', 'Guevariño', 0, 3_500, 1, quand(15, 10, 3), 21_874_300, 9_660_150, 38_402_990, 22],
  ['1221058843001524', 'PixyX', 3_350, 0, 3, quand(14, 13, 58), 48_092_555, 22_010_730, 83_770_120, 27],
  ['1176620491001524', 'allmighty78', 2_400, 0, 2, quand(14, 11, 20), 39_551_204, 18_330_900, 66_905_315, 26],
  ['1208834570001524', 'Kalimera', 0, 0, 5, 0, 92_405_118, 40_220_500, 158_330_602, 30],
  ['1192217368001524', 'Tonton Rafale', 0, 0, 2, 0, 33_018_442, 15_904_110, 57_200_874, 25],
  ['1230046715001524', 'Mamie Nova', 0, 0, 2, 0, 28_760_009, 12_448_800, 48_115_620, 24],
  ['1184593302001524', 'Le Vieux Phare', 0, 0, 1, 0, 17_330_250, 7_005_400, 29_870_011, 21],
  ['1226781154001524', 'Ondine77', 0, 0, 1, 0, 12_004_870, 5_310_220, 20_442_990, 19],
]

const membresDons = (lot: BrouillonMembre[], weekly: (b: BrouillonMembre) => number) =>
  Object.fromEntries(
    lot.map((b) => [b[0], { uid: b[0], nom: b[1], weekly: weekly(b), weeklyDonateTime: b[5], rang: b[4] }]),
  )

const jourDons = (lot: BrouillonMembre[], i: 2 | 3) => Object.fromEntries(lot.map((b) => [b[0], b[i]]))

export const SEMAINES_DONS: SemaineDons[] = [
  {
    // La semaine relevée : lundi complet, mardi en cours (Daily de mardi).
    id: 'ehpad-wrgs_2026_51',
    semaineIso: '2026-W51',
    annee: 2026,
    semaine: 51,
    ...AL_EPAD,
    publieAt: quand(15, 10, 44),
    publiePar: '1133128001001524',
    source: 'apk-passif',
    releveAt: Math.floor(quand(15, 10, 42) / 1000),
    membres: membresDons(MEMBRES_EPAD, (b) => b[2] + b[3]),
    jours: { '1': jourDons(MEMBRES_EPAD, 2), '2': jourDons(MEMBRES_EPAD, 3) },
  },
  {
    // La semaine précédente, complète jusqu'au dimanche : son Daily est celui du DIMANCHE.
    id: 'ehpad-wrgs_2026_50',
    semaineIso: '2026-W50',
    annee: 2026,
    semaine: 50,
    ...AL_EPAD,
    publieAt: quand(14, 2, 58),
    publiePar: '1133128001001524',
    source: 'apk-passif',
    releveAt: Math.floor(quand(14, 2, 55) / 1000),
    membres: Object.fromEntries(
      MEMBRES_EPAD.map((b, i) => [
        b[0],
        { uid: b[0], nom: b[1], weekly: i < 8 ? 21_000 - i * 2_100 : 0, weeklyDonateTime: i < 8 ? quand(13, 20 - i, 10) : 0, rang: b[4] },
      ]),
    ),
    jours: Object.fromEntries(
      ['1', '2', '3', '4', '5', '6', '7'].map((j, k) => [
        j,
        Object.fromEntries(MEMBRES_EPAD.map((b, i) => [b[0], i < 8 ? Math.round((21_000 - i * 2_100) / 7) + (k % 2 ? 100 : -100) : 0])),
      ]),
    ),
  },
]

/** L'historique de heroPower : quelques jours, avec des trous (l'APK ne relève pas tous les jours). */
const HISTORIQUE_JOURS: [string, number][] = [
  // [date, part de la progression d'il y a 7 jours à aujourd'hui déjà faite]
  ['2026-12-06', 0],
  ['2026-12-08', 0.2],
  ['2026-12-11', 0.55],
  ['2026-12-13', 0.8],
  ['2026-12-15', 1],
]

export const PUISSANCES: PuissanceAlliance[] = [
  {
    id: 'ehpad-wrgs',
    ...AL_EPAD,
    publieAt: quand(15, 10, 44),
    publiePar: '1133128001001524',
    source: 'apk-passif',
    releveAt: Math.floor(quand(15, 10, 41) / 1000),
    membres: Object.fromEntries(
      MEMBRES_EPAD.map((b) => [b[0], { uid: b[0], nom: b[1], heroPower: b[6], armyPower: b[7], power: b[8], lv: b[9] }]),
    ),
    jours: Object.fromEntries(
      HISTORIQUE_JOURS.map(([date, part]) => [
        date,
        Object.fromEntries(
          MEMBRES_EPAD
            // Ondine77 vient d'arriver : pas d'historique, donc « — » en évolution.
            .filter((b) => b[1] !== 'Ondine77' || date === '2026-12-15')
            // Progression sur 7 jours inventée : de 0,4 % à 4 % de la puissance héros.
            .map((b, i) => [b[0], Math.round(b[6] - b[6] * ((i % 5) + 1) * 0.008 * (1 - part))]),
        ),
      ]),
    ),
  },
]
