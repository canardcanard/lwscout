/**
 * L'IMPLÉMENTATION FIRESTORE DE LA SOURCE — celle que l'interface attendait depuis le
 * premier jour.
 *
 * Elle implémente `SourceDonnees` sans rien changer à sa forme : on s'abonne, on reçoit
 * des états successifs, on se désabonne — et le désabonnement COUPE RÉELLEMENT. Aucun
 * fichier de `src/vues/` ne sait que ce fichier existe.
 *
 * ── CE QUI EST TRADUIT AU PASSAGE, ET RIEN D'AUTRE ──────────────────────────────────
 *
 *   • les `Timestamp` deviennent des **millisecondes epoch** (`.toMillis()`), comme
 *     `types.ts` l'annonce ;
 *   • `shield` reste en **secondes** — c'est une heure de chute ABSOLUE telle que le
 *     daemon la rend, pas une durée, et la convertir la rendrait différente de l'APK ;
 *   • une clé absente du document reste absente de l'objet (`attempts`,
 *     `sideEffectStartedAt`…). `sideEffectStartedAt` dit « un message est peut-être
 *     parti » par sa SEULE PRÉSENCE (SCHEMA.md §1.2) : lui inventer une valeur par défaut
 *     effacerait le signal.
 *
 * Aucune autre retouche. Le bot transporte, le site affiche ; si un champ manque, c'est
 * `SCHEMA.md` qu'on modifie, pas ce fichier.
 *
 * ── LECTURE SEULE, ET VÉRIFIABLE D'UN COUP D'ŒIL ────────────────────────────────────
 *
 * Ce fichier n'importe NI `setDoc`, NI `addDoc`, NI `updateDoc`, NI `deleteDoc`, NI
 * `writeBatch`, NI `runTransaction`. La liste d'imports ci-dessous est la preuve, et elle
 * se relit en trois secondes.
 *
 * ⚠️ Depuis CANA-62, la console SAIT écrire — mais pas ici. La création d'une tâche de
 * lecture vit dans `fileAttente.ts`, seule et à part, précisément pour que cette preuve-là
 * reste vraie : la SOURCE de données ne peut rien écrire, quoi qu'on branche dessus.
 *
 * ── RIEN NE SE LIT SANS JETON ───────────────────────────────────────────────────────
 *
 * Les règles déployées ouvrent les trois collections à `connecte()`. Chaque abonnement
 * attend donc la connexion anonyme (`auth.ts`) avant d'ouvrir son `onSnapshot` — voir
 * `ouvreApresConnexion`.
 *
 * ── UN SEUL `onSnapshot` PAR FLUX, QUEL QUE SOIT LE NOMBRE D'ÉCRANS ─────────────────
 *
 * Sept onglets affichent un compteur et appellent `useJoueurs()` / `useBots()` : sans
 * partage, le même `players` serait écouté quinze fois. Chaque flux est donc mutualisé et
 * compté (voir `partage()`) — le premier abonné ouvre l'écoute, le dernier la ferme.
 */

import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
  type DocumentData,
  type Query,
  type QueryDocumentSnapshot,
} from 'firebase/firestore'
import { assureConnexion } from './auth'
import { firestore, projetFirebase } from './firebase'
import { ETIQUETTE_LIVE, journalise } from '../moteur/journal'
import type { Desabonnement, Ecoute, Etat, SourceDonnees } from './source'
import type {
  Bot,
  ChunkResultat,
  EffetTache,
  EtatTunnel,
  Joueur,
  JoueurVs,
  MembreDons,
  MembrePuissance,
  PhaseTunnel,
  PuissanceAlliance,
  ReleveVs,
  SemaineDons,
  SemaineVs,
  StatutBot,
  StatutTache,
  Tache,
  VerbeTache,
} from './types'

// ─────────────────────────────────────────────────────────── les plafonds, annoncés

/**
 * LES PLAFONDS SONT ÉCRITS ICI, ET ILS SE DISENT À L'ÉCRAN.
 *
 * `players` compte des milliers de documents après un `search server=…` sans filtre
 * (SCHEMA.md §2 : ~5 600 lignes pour un royaume). Un `onSnapshot` sur la collection
 * entière facturerait autant de lectures à chaque ouverture de la console, pour un tableau
 * que personne ne fait défiler jusqu'au bout.
 *
 * On lit donc les plus FRAÎCHES — c'est le tri qui a du sens pour une console de terrain —
 * et le journal note le plafond à chaque abonnement. Une coupe qui ne se dit pas se lit
 * « voilà tout ce qu'il y a », et c'est faux.
 *
 * ⚠️ 500 N'EST PAS UN CHIFFRE ROND CHOISI AU HASARD : c'est le plafond que les RÈGLES
 * imposent. `firestore.rules` écrit `allow list: if connecte() && request.query.limit <= 500`
 * — une requête qui demande davantage n'est pas tronquée, elle est REFUSÉE
 * (`permission-denied`). Changer ce nombre sans changer la règle casse la lecture des
 * joueurs, et le message d'erreur ne dirait pas pourquoi.
 */
export const PLAFOND_JOUEURS = 500
/** La file de commandes, les plus récentes d'abord. */
export const PLAFOND_TACHES = 200
/** Combien de tâches terminées on examine pour trouver la dernière `verb: "tasks"`. */
export const FENETRE_DERNIER_RESULTAT = 25

/**
 * LES SEMAINES VS LUES D'UN COUP.
 *
 * ⚠️ 12 N'EST PAS UN CHOIX DE CONFORT : c'est le plafond que les RÈGLES imposent.
 * `firestore.rules` écrit `allow list: if connecte() && request.query.limit <= 12` sur
 * `vs` — une requête qui demande davantage n'est pas tronquée, elle est REFUSÉE
 * (`permission-denied`), et le message d'erreur ne dirait pas pourquoi. Changer ce nombre
 * sans changer la règle casse l'écran entier.
 *
 * La raison du plafond est le VOLUME, pas la confidentialité : un document de semaine pèse
 * ~152 Kio (137 joueurs × 7 relevés, mesuré le 2026-12-13), et l'archive de l'APK dont il
 * est tiré n'en garde de toute façon que 4 par royaume.
 *
 * Le tri se fait sur `semaineIso`, un champ SIMPLE : aucun index composite n'est requis,
 * donc cet écran ne dépend d'aucune déclaration dans `firestore.indexes.json`.
 */
export const PLAFOND_SEMAINES_VS = 12

/**
 * `dons` et `puissance` : même plafond de 12 que `vs`, imposé par les mêmes règles
 * (`request.query.limit <= 12`, SCHEMA.md §4 quinquies). Au-delà, la requête est REFUSÉE.
 */
export const PLAFOND_DONS = 12
export const PLAFOND_PUISSANCE = 12

// ────────────────────────────────────────────────── la lecture défensive des champs

const estObjet = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * UN `Timestamp` EN MILLISECONDES, sans dépendre de la classe du SDK.
 *
 * On reconnaît un timestamp à sa méthode `toMillis()` plutôt qu'avec `instanceof` : deux
 * copies du SDK dans un même bundle (cas classique) font échouer `instanceof` en silence,
 * et un champ écrit en nombre par un worker de test passerait à la trappe.
 */
function enMs(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (estObjet(v) && typeof v.toMillis === 'function') {
    const n = (v.toMillis as () => number)()
    return Number.isFinite(n) ? n : null
  }
  if (v instanceof Date) return v.getTime()
  return null
}

const txt = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)
const nb = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const bool = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null)
const listeTxt = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []

const STATUTS_BOT: StatutBot[] = ['idle', 'busy', 'offline']
const PHASES_TUNNEL: PhaseTunnel[] = ['ok', 'creux', 'absent']
const VERBES: VerbeTache[] = ['search', 'tasks', 'hunt']

// ───────────────────────────────────────────────────────────────── les traductions

/** `players/{uid}` → `Joueur`. Doc id = uid (SCHEMA.md §4). */
export function enJoueur(id: string, d: DocumentData): Joueur {
  return {
    uid: txt(d.uid) ?? id,
    name: txt(d.name) ?? '(sans nom)',
    tag: txt(d.tag),
    allianceId: txt(d.allianceId),
    x: nb(d.x) ?? 0,
    y: nb(d.y) ?? 0,
    level: nb(d.level),
    country: txt(d.country),
    // SECONDES, et volontairement : heure de chute absolue, pas une durée.
    shield: nb(d.shield),
    shielded: bool(d.shielded),
    // `null` n'est pas zéro : `q_hunt` ne mesure pas la puissance (SCHEMA.md §4).
    power: nb(d.power),
    server: nb(d.server) ?? 0,
    updatedAt: enMs(d.updatedAt) ?? 0,
    seenBy: txt(d.seenBy) ?? '',
    sourceTaskId: txt(d.sourceTaskId) ?? '',
  }
}

/**
 * `bots/{botId}.tunnel` → `EtatTunnel | null` — le contrat CANA-77, lu tel qu'il est écrit.
 *
 * ⚠️ TROIS ABSENCES, TROIS RÉPONSES, ET AUCUNE N'EST `false` :
 *   • pas de bloc `tunnel` du tout → `null` : cette version d'APK ne le publie pas ;
 *   • `ok` absent ou d'un autre type → `null` : un bloc sans son booléen ne tranche rien ;
 *   • `phase` absente ou hors des trois valeurs → `phase: null`, mais `ok` fait foi.
 *
 * Inventer `ok: false` pour un champ manquant afficherait « tunnel à terre » sur un bot
 * dont on ne sait rien — exactement le faux négatif affirmatif que ce ticket vient
 * corriger.
 */
export function enTunnel(brut: unknown): EtatTunnel | null {
  if (!estObjet(brut)) return null
  const ok = bool(brut.ok)
  if (ok === null) return null
  const phase = txt(brut.phase)
  return {
    ok,
    phase: phase && (PHASES_TUNNEL as string[]).includes(phase) ? (phase as PhaseTunnel) : null,
    at: enMs(brut.at),
  }
}

/** `bots/{botId}` → `Bot`. Doc id = botId (SCHEMA.md §3, champs d'appareil CANA-77). */
export function enBot(id: string, d: DocumentData): Bot {
  const s = txt(d.status)
  return {
    botId: txt(d.botId) ?? id,
    uid: txt(d.uid) ?? '',
    name: txt(d.name) ?? id,
    allianceId: txt(d.allianceId) ?? '',
    tag: txt(d.tag) ?? '',
    server: nb(d.server) ?? 0,
    device: txt(d.device) ?? '',
    httpPort: nb(d.httpPort) ?? 0,
    // UN STATUT INCONNU VAUT `offline`, jamais `idle` : un bot dont on ne sait rien ne
    // doit pas s'afficher comme disponible. L'écran recoupe de toute façon avec le
    // battement, qui est le fait le plus dur (SCHEMA.md §1.3).
    status: s && (STATUTS_BOT as string[]).includes(s) ? (s as StatutBot) : 'offline',
    currentTask: txt(d.currentTask),
    // ⚠️ `null`, PAS `0`. Un `0` se lirait « battu le 1er janvier 1970 », donc muet depuis
    // 56 ans — alors que le fait est qu'AUCUN battement n'a jamais été écrit. Les deux
    // situations appellent des gestes différents : relancer un bot, ou le mettre à jour.
    lastHeartbeat: enMs(d.lastHeartbeat),
    capabilities: listeTxt(d.capabilities),
    daemonOk: bool(d.daemonOk) ?? false,
    tunnel: enTunnel(d.tunnel),
    apkVersion: txt(d.apkVersion) ?? '',
    source: txt(d.source) ?? '',
    lastPublishAt: enMs(d.lastPublishAt),
    inscritAt: enMs(d.inscritAt),
  }
}

/** `tasks/{taskId}` → `Tache`. Doc id auto-généré (SCHEMA.md §1). */
export function enTache(id: string, d: DocumentData): Tache {
  const verbe = txt(d.verb)
  const st = nb(d.status)
  const base: Tache = {
    id,
    command: txt(d.command) ?? '',
    verb: verbe && (VERBES as string[]).includes(verbe) ? (verbe as VerbeTache) : 'search',
    params: estObjet(d.params) ? d.params : {},
    // `write` ⟺ la commande poste réellement dans le jeu. Tout ce qui n'est pas
    // explicitement `write` est une lecture : le doute penche du côté inoffensif.
    effect: (d.effect === 'write' ? 'write' : 'read') as EffetTache,
    sendIntent: bool(d.sendIntent) ?? d.effect === 'write',
    botId: txt(d.botId),
    requireAlliance: txt(d.requireAlliance),
    claimKeys: listeTxt(d.claimKeys),
    createdAt: enMs(d.createdAt) ?? 0,
    createdBy: txt(d.createdBy) ?? '',
    note: txt(d.note),
    status: (st !== null && st >= 0 && st <= 3 ? st : 0) as StatutTache,
  }

  // LES CHAMPS DU BOT NE SONT POSÉS QUE S'ILS EXISTENT. Leur absence est une information
  // (« pas encore claimée », « aucun effet de bord déclenché ») que `0` ou `''`
  // détruiraient.
  const opt = (cle: keyof Tache, valeur: unknown) => {
    if (valeur !== undefined && valeur !== null) {
      ;(base as unknown as Record<string, unknown>)[cle] = valeur
    }
  }
  opt('claimedAt', enMs(d.claimedAt))
  opt('claimedByUid', txt(d.claimedByUid))
  opt('claimedByBotId', txt(d.claimedByBotId))
  opt('workerId', txt(d.workerId))
  opt('attempts', nb(d.attempts))
  opt('sideEffectStartedAt', enMs(d.sideEffectStartedAt))
  opt('startedAt', enMs(d.startedAt))
  opt('finishedAt', enMs(d.finishedAt))
  opt('log', txt(d.log))
  opt('resultChunks', nb(d.resultChunks))
  if (estObjet(d.resultSummary)) base.resultSummary = d.resultSummary
  // `error: null` est une valeur, pas une absence : le type l'autorise explicitement.
  if ('error' in d) base.error = txt(d.error)
  return base
}

/** `tasks/{taskId}/result/{chunkId}` → `ChunkResultat` (SCHEMA.md §2). */
export function enChunk(taskId: string, id: string, d: DocumentData): ChunkResultat {
  const rows = Array.isArray(d.rows) ? d.rows.filter(estObjet) : []
  // Le doc id EST le rang quand `seq` manque : « 0 », « 1 »… (SCHEMA.md §2).
  const rangDuId = Number(id)
  return {
    taskId,
    seq: nb(d.seq) ?? (Number.isFinite(rangDuId) ? rangDuId : 0),
    rows,
    count: nb(d.count) ?? rows.length,
    createdAt: enMs(d.createdAt) ?? 0,
  }
}

/**
 * `vs/{docId}` → `SemaineVs`. Un document = une alliance, une semaine (CANA-75).
 *
 * ── CE QUI EST TRADUIT, ET CE QUI NE L'EST PAS ──────────────────────────────────────
 *
 * Le corps est RECOPIÉ : `jours`, `quand`, `somme`, `type`, et les huit clés de chaque
 * joueur gardent leur nom d'archive. Seul l'en-tête est normalisé — `publieAt` passe en
 * millisecondes comme tout `Timestamp` (`types.ts`), tandis que `quand` reste en
 * SECONDES : c'est le `time.time()` du moteur, et le convertir le rendrait différent de
 * ce que l'APK affiche pour le même relevé.
 *
 * ── LE docId EST UN SECOURS, PAS LA SOURCE ──────────────────────────────────────────
 *
 * `semaineIso` vient du champ. S'il manque, on le dérive du docId
 * (`<alliance>_<année>_<semaine>`) plutôt que de laisser une chaîne vide : une entrée sans
 * libellé dans le sélecteur de semaine est une entrée qu'on n'ose plus choisir. La
 * dérivation ne touche à aucun chiffre.
 */
export function enSemaineVs(id: string, d: DocumentData): SemaineVs {
  const jours: Record<string, ReleveVs> = {}
  if (estObjet(d.jours)) {
    for (const [cle, brut] of Object.entries(d.jours)) {
      if (!estObjet(brut)) continue
      const joueurs = enJoueursVs(brut.joueurs)
      jours[cle] = {
        // `jour` manquant se déduit de la CLÉ : « 3 » → 3, « total » → null. C'est la clé
        // qui place le sous-onglet ; le champ n'en est que la copie.
        jour: nb(brut.jour) ?? (cle === 'total' ? null : Number(cle) || null),
        type: nb(brut.type),
        // SECONDES, volontairement : horodatage du relevé dans le jeu.
        quand: nb(brut.quand),
        // LA SOMME DU DOCUMENT FAIT FOI — c'est celle que le moteur a calculée sur le
        // classement COMPLET, et c'est le discriminant d'un jour non joué (tous les
        // scores à zéro). On ne retombe sur l'addition locale que si elle manque.
        somme: nb(brut.somme) ?? joueurs.reduce((t, j) => t + j.score, 0),
        joueurs,
      }
    }
  }
  return {
    id,
    semaineIso: txt(d.semaineIso) ?? semaineDuDocId(id),
    royaume: nb(d.royaume) ?? 0,
    // L'en-tête dit laquelle des deux alliances du duel est LA NÔTRE. Vide = on ne sait
    // pas, et l'écran ne marque alors aucun camp plutôt que d'en désigner un au hasard.
    allianceId: txt(d.allianceId) ?? '',
    alliance: txt(d.alliance) ?? '',
    tag: txt(d.tag) ?? '',
    publieAt: enMs(d.publieAt),
    publiePar: txt(d.publiePar) ?? '',
    source: txt(d.source) ?? '',
    jours,
  }
}

/** Les huit clés d'un joueur de classement, recopiées sans retouche ni ajout. */
function enJoueursVs(brut: unknown): JoueurVs[] {
  if (!Array.isArray(brut)) return []
  return brut.filter(estObjet).map((j) => ({
    rang: nb(j.rang) ?? 0,
    uid: txt(j.uid) ?? '',
    nom: txt(j.nom) ?? '(sans nom)',
    score: nb(j.score) ?? 0,
    tag: txt(j.tag) ?? '',
    alliance: txt(j.alliance) ?? '',
    alliance_id: txt(j.alliance_id) ?? '',
    serveur: nb(j.serveur) ?? 0,
  }))
}

/** `ehpad-wrgs_2026_50` → `2026-W50`. Rend `''` si le docId ne suit pas le format. */
export function semaineDuDocId(id: string): string {
  const m = /_(\d{4})_(\d{1,2})$/.exec(id)
  return m ? `${m[1]}-W${m[2].padStart(2, '0')}` : ''
}

/** Une map `uid → nombre`, recopiée en ne gardant que les nombres. */
function enMapNombres(brut: unknown): Record<string, number> {
  const out: Record<string, number> = {}
  if (!estObjet(brut)) return out
  for (const [uid, v] of Object.entries(brut)) {
    const n = nb(v)
    if (n !== null) out[uid] = n
  }
  return out
}

/** Une map de jours (`'1'` ou `'AAAA-MM-JJ'`) → map `uid → nombre`. */
function enJours(brut: unknown): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {}
  if (!estObjet(brut)) return out
  for (const [cle, v] of Object.entries(brut)) if (estObjet(v)) out[cle] = enMapNombres(v)
  return out
}

/**
 * `dons/{alliance}_{année}_{semaine}` → `SemaineDons` (SCHEMA.md §4 quinquies).
 *
 * `publieAt` passe en ms comme tout `Timestamp` ; `releveAt` reste en SECONDES et
 * `weeklyDonateTime` en MILLISECONDES — ce sont les unités du publieur, les convertir
 * ferait diverger le site de l'APK.
 */
export function enSemaineDons(id: string, d: DocumentData): SemaineDons {
  const membres: Record<string, MembreDons> = {}
  if (estObjet(d.membres)) {
    for (const [uid, m] of Object.entries(d.membres)) {
      if (!estObjet(m)) continue
      membres[uid] = {
        uid,
        nom: txt(m.nom) ?? '(sans nom)',
        weekly: nb(m.weekly) ?? 0,
        weeklyDonateTime: nb(m.weeklyDonateTime) ?? 0,
        rang: nb(m.rang) ?? 0,
      }
    }
  }
  const semaineIso = txt(d.semaineIso) ?? semaineDuDocId(id)
  return {
    id,
    semaineIso,
    annee: nb(d.annee) ?? (Number(semaineIso.slice(0, 4)) || 0),
    semaine: nb(d.semaine) ?? (Number(semaineIso.slice(6)) || 0),
    allianceId: txt(d.allianceId) ?? '',
    alliance: txt(d.alliance) ?? '',
    tag: txt(d.tag) ?? '',
    publieAt: enMs(d.publieAt),
    publiePar: txt(d.publiePar) ?? '',
    source: txt(d.source) ?? '',
    releveAt: nb(d.releveAt),
    membres,
    jours: enJours(d.jours),
  }
}

/** `puissance/{alliance}` → `PuissanceAlliance`. Une puissance absente reste `null`, pas 0. */
export function enPuissance(id: string, d: DocumentData): PuissanceAlliance {
  const membres: Record<string, MembrePuissance> = {}
  if (estObjet(d.membres)) {
    for (const [uid, m] of Object.entries(d.membres)) {
      if (!estObjet(m)) continue
      membres[uid] = {
        uid,
        nom: txt(m.nom) ?? '(sans nom)',
        heroPower: nb(m.heroPower),
        armyPower: nb(m.armyPower),
        power: nb(m.power),
        lv: nb(m.lv),
      }
    }
  }
  return {
    id,
    semaineIso: txt(d.semaineIso) ?? '',
    allianceId: txt(d.allianceId) ?? '',
    alliance: txt(d.alliance) ?? '',
    tag: txt(d.tag) ?? '',
    publieAt: enMs(d.publieAt),
    publiePar: txt(d.publiePar) ?? '',
    source: txt(d.source) ?? '',
    releveAt: nb(d.releveAt),
    membres,
    jours: enJours(d.jours),
  }
}

// ──────────────────────────────────────────────────────── les erreurs, dites en clair

/**
 * CE QUI A RATÉ, EN FRANÇAIS, AVEC LE CODE.
 *
 * Les trois cas que ce chantier rencontre vraiment sont nommés un par un. « Erreur
 * inconnue » envoie l'utilisateur chercher une panne de réseau alors que la vraie réponse
 * est « les règles ne sont pas encore déployées » — et c'est une demi-journée perdue.
 */
export function expliqueErreur(e: unknown): string {
  const code = estObjet(e) && typeof e.code === 'string' ? e.code : ''
  const message = estObjet(e) && typeof e.message === 'string' ? e.message : String(e)
  const projet = projetFirebase() ?? '(projet inconnu)'

  if (code === 'permission-denied' || code === 'firestore/permission-denied') {
    return (
      `Lecture refusée par les règles de sécurité Firestore (${code}).\n` +
      `Le projet ${projet} répond, mais il n'autorise pas cette lecture : c'est le cas ` +
      `attendu tant que les règles du contrat ne sont pas déployées côté lwscout-api.\n` +
      `Rien n'est cassé côté site — repasse en Démo pour continuer à travailler.`
    )
  }
  if (code === 'unavailable' || code === 'firestore/unavailable') {
    return (
      `Firestore est injoignable (${code}) — le SDK est hors-ligne.\n` +
      `Il réessaiera seul et l'écran se remplira dès que la connexion revient. ` +
      `Ce qui est affiché date d'avant la coupure.`
    )
  }
  if (code === 'failed-precondition' || code === 'firestore/failed-precondition') {
    return (
      `Index Firestore manquant pour cette requête (${code}).\n` +
      `Le message du SDK porte le lien de création :\n${message}`
    )
  }
  if (code === 'unauthenticated' || code === 'firestore/unauthenticated') {
    return (
      `Firestore exige une authentification (${code}), et la console n'en a pas encore : ` +
      `l'authentification côté client arrive avec les règles de sécurité.`
    )
  }
  return code ? `${code} — ${message}` : message
}

// ────────────────────────────────────────────── le partage d'un flux entre abonnés

/** Ce qu'une méthode de la source doit fournir pour être mutualisée. */
interface Flux<T> {
  /** Nom court, pour le journal : « players », « bots »… */
  nom: string
  /** Ce qu'on voit quand rien n'est encore arrivé. */
  vide: T
  /** Ouvre l'écoute réelle. Rend de quoi la couper. */
  ouvre: (pousse: (etat: Etat<T>) => void) => Desabonnement
  /** Ce que le journal doit dire du plafond, s'il y en a un. */
  notes?: string[]
}

/**
 * OUVRE L'ÉCOUTE, MAIS SEULEMENT UNE FOIS LE JETON OBTENU.
 *
 * `firestore.rules` ouvre `tasks`, `bots` et `players` à `connecte()` — sans jeton, chaque
 * flux reviendrait en `permission-denied`, et on chercherait la panne dans les règles. La
 * connexion anonyme est donc une CONDITION de l'abonnement, pas une étape parallèle.
 *
 * Un `assureConnexion()` déjà abouti rend sa promesse immédiatement : cinq flux qui
 * s'abonnent en même temps n'ouvrent pas cinq connexions. Et se désabonner avant que la
 * connexion n'aboutisse n'ouvre jamais l'écoute — sans ce garde, une bascule Live → Démo
 * rapide laisserait un `onSnapshot` orphelin, qui facture.
 */
function ouvreApresConnexion<T>(flux: Flux<T>, pousse: (etat: Etat<T>) => void): Desabonnement {
  let coupee = false
  let couper: Desabonnement | null = null

  assureConnexion().then(
    () => {
      if (coupee) return
      try {
        couper = flux.ouvre(pousse)
      } catch (e) {
        // Config absente, SDK qui refuse de démarrer : ça se dit à l'écran, ça ne jette
        // pas dans un `useEffect` où plus personne ne le rattrape.
        pousse({ statut: 'erreur', donnees: flux.vide, erreur: expliqueErreur(e) })
      }
    },
    (e: unknown) => {
      if (coupee) return
      // Le message d'`auth.ts` porte déjà le code et la marche à suivre — le fournisseur
      // anonyme désactivé, c'est ici qu'on le lit.
      pousse({
        statut: 'erreur',
        donnees: flux.vide,
        erreur: e instanceof Error ? e.message : String(e),
      })
    },
  )

  return () => {
    coupee = true
    couper?.()
    couper = null
  }
}

/**
 * MUTUALISE UN FLUX : une écoute Firestore, N abonnés.
 *
 * Le premier abonné ouvre, les suivants reçoivent le dernier état connu immédiatement
 * (sans quoi un onglet ouvert en cours de route repasserait par « chargement » alors que
 * la donnée est déjà là), et le DERNIER à partir ferme l'écoute. Un compteur, pas un
 * cache : rien ne survit au départ du dernier abonné.
 */
function partage<T>(flux: Flux<T>): (ecoute: Ecoute<T>) => Desabonnement {
  let abonnes: Ecoute<T>[] = []
  let couper: Desabonnement | null = null
  let dernier: Etat<T> = { statut: 'chargement', donnees: flux.vide }

  const pousse = (etat: Etat<T>) => {
    dernier = etat
    for (const a of abonnes) a(etat)
  }

  return (ecoute: Ecoute<T>): Desabonnement => {
    abonnes = [...abonnes, ecoute]
    const premier = abonnes.length === 1

    if (premier) {
      dernier = { statut: 'chargement', donnees: flux.vide }
      ecoute(dernier)
      journalise({
        etiquette: ETIQUETTE_LIVE,
        vue: 'Source',
        geste: `abonnement onSnapshot · ${flux.nom}`,
        lignes: [`onSnapshot(${flux.nom})`],
        notes: flux.notes,
      })
      couper = ouvreApresConnexion(flux, pousse)
    } else {
      ecoute(dernier)
    }

    let coupe = false
    return () => {
      if (coupe) return
      coupe = true
      abonnes = abonnes.filter((a) => a !== ecoute)
      if (abonnes.length > 0) return
      couper?.()
      couper = null
      dernier = { statut: 'chargement', donnees: flux.vide }
      journalise({
        etiquette: ETIQUETTE_LIVE,
        vue: 'Source',
        geste: `désabonnement · ${flux.nom}`,
        notes: ["l'écoute Firestore est fermée : plus aucune lecture n'est facturée"],
      })
    }
  }
}

/** Le journal d'un instantané. Les suivants ne sont pas tracés — le panneau le dit. */
function journaliseInstantane(nom: string, combien: number) {
  journalise({
    etiquette: ETIQUETTE_LIVE,
    vue: 'Source',
    geste: `instantané · ${nom}`,
    lignes: [`${combien} document(s) reçu(s)`],
    notes: [
      'seul le premier instantané de chaque abonnement est journalisé ; les mises à jour ' +
        'suivantes arrivent en direct sans remplir ce panneau',
    ],
  })
}

/** Ouvre une écoute de collection et traduit chaque document. Un seul endroit. */
function ecouteCollection<T>(
  nom: string,
  construitRequete: () => Query<DocumentData, DocumentData>,
  traduit: (snap: QueryDocumentSnapshot<DocumentData>) => T,
): Flux<T[]>['ouvre'] {
  return (pousse) => {
    let premier = true
    return onSnapshot(
      construitRequete(),
      (snap) => {
        if (premier) {
          premier = false
          journaliseInstantane(nom, snap.size)
        }
        pousse({ statut: 'pret', donnees: snap.docs.map(traduit), recuA: Date.now() })
      },
      (e) => pousse({ statut: 'erreur', donnees: [], erreur: expliqueErreur(e) }),
    )
  }
}

/**
 * TROIS LIGUES PAR ALLIANCE — l'écoute d'une collection hebdomadaire, alliance par alliance.
 *
 * Demande d'Anthony, le 2026-12-17 : « il faudrait pouvoir afficher 2-3 ligues par alliance,
 * sur chaque critère ». Une seule requête `orderBy(desc) limit(12)` partageait ses 12
 * places entre TOUTES les alliances : à trois alliances publiées par semaine, une ligue
 * importée disparaissait en deux semaines.
 *
 * Les règles plafonnent chaque requête à 12 documents (`request.query.limit <= 12`) — pour
 * le VOLUME d'une requête, et ce plafond reste. On ouvre donc :
 *
 * 1. une requête de DÉCOUVERTE, la même qu'avant (les 12 plus récents, toutes alliances) :
 *    elle dit quelles alliances publient ;
 * 2. pour chaque alliance découverte, une requête `where(allianceId == …)` triée pareil,
 *    12 documents au plus — soit TROIS LIGUES de quatre semaines.
 *
 * Le résultat est l'union des deux, dédoublonnée par docId : l'écran reçoit le même
 * tableau qu'avant, simplement plus long. Si une requête par alliance échoue (index
 * composite pas encore déployé, par exemple), on garde ce que la découverte a donné et on
 * le journalise : l'écran ne perd jamais ce qu'il affichait avant ce changement.
 */
function ecouteParAlliance<T>(
  nom: string,
  champTri: string,
  plafond: number,
  traduit: (snap: QueryDocumentSnapshot<DocumentData>) => T,
): Flux<T[]>['ouvre'] {
  return (pousse) => {
    const parRequete = new Map<string, Map<string, T>>()
    const coupes = new Map<string, Desabonnement>()
    let pret = false
    let premier = true

    const publie = () => {
      if (!pret) return
      const tous = new Map<string, T>()
      for (const docs of parRequete.values()) for (const [id, t] of docs) tous.set(id, t)
      pousse({ statut: 'pret', donnees: [...tous.values()], recuA: Date.now() })
    }

    const ouvreAlliance = (aid: string) => {
      if (coupes.has(aid)) return
      coupes.set(
        aid,
        onSnapshot(
          query(
            collection(firestore(), nom),
            where('allianceId', '==', aid),
            orderBy(champTri, 'desc'),
            limit(plafond),
          ),
          (snap) => {
            parRequete.set(aid, new Map(snap.docs.map((d) => [d.id, traduit(d)])))
            publie()
          },
          (e) => {
            journalise({
              etiquette: ETIQUETTE_LIVE,
              vue: 'Source',
              geste: `historique par alliance indisponible · ${nom}`,
              lignes: [`allianceId == ${aid}`, expliqueErreur(e)],
              notes: ['on garde les documents de la requête de découverte'],
            })
          },
        ),
      )
    }

    const decouverte = onSnapshot(
      query(collection(firestore(), nom), orderBy(champTri, 'desc'), limit(plafond)),
      (snap) => {
        if (premier) {
          premier = false
          journaliseInstantane(nom, snap.size)
        }
        parRequete.set('', new Map(snap.docs.map((d) => [d.id, traduit(d)])))
        pret = true
        for (const d of snap.docs) {
          const aid = d.get('allianceId')
          if (typeof aid === 'string' && aid) ouvreAlliance(aid)
        }
        publie()
      },
      (e) => pousse({ statut: 'erreur', donnees: [], erreur: expliqueErreur(e) }),
    )

    return () => {
      decouverte()
      for (const c of coupes.values()) c()
      coupes.clear()
    }
  }
}

// ──────────────────────────────────────────────────────────────── les cinq flux

const joueurs = partage<Joueur[]>({
  nom: 'players',
  vide: [],
  notes: [`plafond : les ${PLAFOND_JOUEURS} relevés les plus frais (orderBy updatedAt desc)`],
  ouvre: ecouteCollection(
    'players',
    () =>
      query(
        collection(firestore(), 'players'),
        orderBy('updatedAt', 'desc'),
        limit(PLAFOND_JOUEURS),
      ),
    (d) => enJoueur(d.id, d.data()),
  ),
})

const bots = partage<Bot[]>({
  nom: 'bots',
  vide: [],
  // Pas de plafond : il y a une poignée de bots, et en manquer un fausserait le routage.
  ouvre: ecouteCollection(
    'bots',
    () => collection(firestore(), 'bots'),
    (d) => enBot(d.id, d.data()),
  ),
})

const taches = partage<Tache[]>({
  nom: 'tasks',
  vide: [],
  notes: [`plafond : les ${PLAFOND_TACHES} commandes les plus récentes (orderBy createdAt desc)`],
  ouvre: ecouteCollection(
    'tasks',
    () => query(collection(firestore(), 'tasks'), orderBy('createdAt', 'desc'), limit(PLAFOND_TACHES)),
    (d) => enTache(d.id, d.data()),
  ),
})

/**
 * LE DERNIER RÉSULTAT `verb: "tasks"` — un abonnement QUI EN SUIT UN AUTRE.
 *
 * Les tâches secrètes dorées étoilées ne sont pas une collection : ce sont les lignes du
 * résultat d'une tâche `verb: "tasks"` (SCHEMA.md §2). Il faut donc deux écoutes chaînées
 * — la tâche qui fait foi, puis ses chunks — et la seconde se referme dès que la première
 * désigne une autre tâche.
 *
 * ⚠️ POURQUOI ON NE FILTRE PAS `verb` DANS LA REQUÊTE. La requête naturelle serait
 * `where(verb) + where(status) + orderBy(finishedAt desc)`, qui exige un index composite
 * `verb, status, finishedAt` — **absent de `firestore.indexes.json`** (SCHEMA.md §8). On
 * s'appuie donc sur un index DÉCLARÉ (`status, createdAt`) et on retient `verb` côté
 * client, sur une fenêtre bornée. C'est un écart assumé, pas un oubli : l'index manquant
 * est remonté à l'équipe base. Conséquence honnête, et dite à l'écran : si aucune des
 * {FENETRE} dernières tâches terminées n'est un `tasks`, l'écran annonce « aucun relevé »
 * — pas « il n'y en a jamais eu ».
 */
const dernierResultat = partage<ChunkResultat[] | null>({
  nom: 'tasks/{id}/result',
  vide: null,
  notes: [
    `fenêtre : les ${FENETRE_DERNIER_RESULTAT} dernières tâches terminées, filtrées sur ` +
      `verb="tasks" côté client (index composite verb+status+finishedAt non déclaré)`,
  ],
  ouvre: (pousse) => {
    let couperChunks: Desabonnement | null = null
    let suivie: string | null = null
    let premier = true

    const couperTaches = onSnapshot(
      query(
        collection(firestore(), 'tasks'),
        where('status', '==', 2),
        orderBy('createdAt', 'desc'),
        limit(FENETRE_DERNIER_RESULTAT),
      ),
      (snap) => {
        if (premier) {
          premier = false
          journaliseInstantane('tasks (verb=tasks terminées)', snap.size)
        }
        const t = snap.docs
          .map((d) => enTache(d.id, d.data()))
          .find((t) => t.verb === 'tasks' && (t.resultChunks ?? 0) > 0)

        if (!t) {
          couperChunks?.()
          couperChunks = null
          suivie = null
          pousse({ statut: 'pret', donnees: null, recuA: Date.now() })
          return
        }
        if (t.id === suivie) return

        suivie = t.id
        couperChunks?.()
        pousse({ statut: 'chargement', donnees: null })
        couperChunks = onSnapshot(
          query(collection(firestore(), 'tasks', t.id, 'result'), orderBy('seq')),
          (chunks) =>
            pousse({
              statut: 'pret',
              donnees: chunks.docs.map((c) => enChunk(t.id, c.id, c.data())),
              recuA: Date.now(),
            }),
          (e) => pousse({ statut: 'erreur', donnees: null, erreur: expliqueErreur(e) }),
        )
      },
      (e) => pousse({ statut: 'erreur', donnees: null, erreur: expliqueErreur(e) }),
    )

    return () => {
      couperChunks?.()
      couperChunks = null
      couperTaches()
    }
  },
})

/**
 * LES SEMAINES DU DUEL — le flux que la page VS attendait depuis sa première version.
 *
 * Jusqu'à CANA-76, cet écran lisait un contrat MOTEUR du daemon (`scores_vs`) qui n'avait
 * aucun chemin pour arriver jusqu'au navigateur : la source rendait `pret` + `null`, et
 * l'écran expliquait son vide. Le publieur de CANA-75 a tranché la question — les semaines
 * sont dans Firestore, et cet abonnement les lit.
 *
 * `orderBy('semaineIso', 'desc')` porte sur un champ SIMPLE : l'index est automatique, et
 * cet écran ne dépend d'aucune déclaration dans `firestore.indexes.json`. Le tri fin — la
 * semaine ouverte par défaut, les égalités entre deux alliances — est refait côté écran
 * sur le docId (`parSemaineDecroissante`, dans `vs.ts`).
 */
const semainesVs = partage<SemaineVs[]>({
  nom: 'vs',
  vide: [],
  notes: [
    `plafond : les ${PLAFOND_SEMAINES_VS} semaines les plus récentes PAR ALLIANCE (trois ligues)`,
    'lecture seule : le site n’écrit jamais dans cette collection — la publication est le ' +
      'travail du publieur PC (CANA-75)',
  ],
  ouvre: ecouteParAlliance('vs', 'semaineIso', PLAFOND_SEMAINES_VS, (d) =>
    enSemaineVs(d.id, d.data()),
  ),
})

/**
 * LES SEMAINES DE DONS — même forme de requête que `vs` : `orderBy(semaineIso desc)` sur un
 * champ simple (index automatique), plafond 12 imposé par les règles. Le choix d'alliance
 * se fait côté écran, comme pour la page VS.
 *
 * ⚠️ Tant que les règles `dons` ne sont pas déployées, la clause fourre-tout refuse la
 * lecture (`permission-denied`) : l'écran le dit en « pas encore de données publiées ».
 */
const semainesDons = partage<SemaineDons[]>({
  nom: 'dons',
  vide: [],
  notes: [
    `plafond : les ${PLAFOND_DONS} semaines les plus récentes PAR ALLIANCE (trois ligues)`,
    'lecture seule : la publication est le travail de l’APK (SCHEMA.md §4 quinquies)',
  ],
  ouvre: ecouteParAlliance('dons', 'semaineIso', PLAFOND_DONS, (d) =>
    enSemaineDons(d.id, d.data()),
  ),
})

/** LA PUISSANCE — un document par alliance, sans tri (il y en a une poignée), plafond 12. */
const puissances = partage<PuissanceAlliance[]>({
  nom: 'puissance',
  vide: [],
  notes: [
    `plafond : les ${PLAFOND_PUISSANCE} relevés les plus récents PAR ALLIANCE (trois ligues)`,
    'lecture seule : la publication est le travail de l’APK (SCHEMA.md §4 quinquies)',
  ],
  ouvre: ecouteParAlliance('puissance', 'releveAt', PLAFOND_PUISSANCE, (d) =>
    enPuissance(d.id, d.data()),
  ),
})

export const sourceFirestore: SourceDonnees = {
  nom: 'firestore',
  provenance:
    'Lecture directe du projet Firestore en abonnement temps réel (onSnapshot), après ' +
    'connexion anonyme. Ce qui est affiché est ce que les bots ont écrit — la fraîcheur de ' +
    'chaque ligne est celle de son `updatedAt`. Cette source ne porte aucune écriture : ' +
    'les tâches de lecture partent par `fileAttente.ts`, et le partage reste simulé.',
  lectureSeule: true,

  joueurs,
  bots,
  taches,
  dernierResultatTaches: dernierResultat,
  semainesVs,
  semainesDons,
  puissances,
}
