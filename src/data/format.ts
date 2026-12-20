/**
 * LES FORMATS D'AFFICHAGE, au même endroit pour les cinq vues.
 *
 * Le vocabulaire est celui figé par la skill `lwscout-design-system` : *bouclier*, *tâche
 * secrète*, *dorée étoilée*, *pillable*, *épuisée*, *royaume*, *alliance*, *QG*, *bot*.
 * Un même objet n'a qu'un seul nom à l'écran.
 */

import type { Bot, Joueur, PhaseTunnel } from './types'
import { formatNombre, separateurDecimal, t, type Cle } from '../i18n'

/**
 * Une table de libellés TRADUITS à la lecture : chaque valeur est un accesseur qui appelle
 * `t()`, donc `LIBELLE_BOT[etat]` suit la langue courante sans changer ses appelants.
 */
function traduit<K extends string>(cles: Record<K, Cle>): Record<K, string> {
  const o = {} as Record<K, string>
  for (const k of Object.keys(cles) as K[])
    Object.defineProperty(o, k, { get: () => t(cles[k]), enumerable: true })
  return o
}

/**
 * LA PÉRIODE DU BATTEMENT, telle que l'APK l'écrit — 5 minutes (contrat CANA-77/78).
 *
 * Elle n'est pas affichée pour décorer : c'est elle qui JUSTIFIE le seuil ci-dessous. Le
 * jour où l'APK bat à une autre cadence, c'est cette ligne qu'on change, et le seuil suit.
 */
export const PERIODE_BATTEMENT_MS = 300_000

/**
 * LE SEUIL DU SILENCE — 2 × la période, soit 10 minutes.
 *
 * ⚠️ IL VALAIT 60 s, ET CE N'EST PAS UN ASSOUPLISSEMENT. L'ancien seuil dérivait d'un
 * écrivain qui battait toutes les 15 s (le worker PC, SCHEMA.md §1.3) ; l'écrivain est
 * maintenant l'APK, qui bat toutes les 5 mn hors du flux du jeu. Garder 60 s afficherait
 * MUET un bot parfaitement vivant 90 % du temps — c'est précisément le constat de Canard
 * (« Guevariño a son tunnel monté, mais ne ressort pas comme actif »).
 *
 * Deux périodes laissent passer un battement manqué sans crier ; au-delà, on ne dit
 * toujours pas « hors ligne » — on dit **quand on l'a vu pour la dernière fois**.
 */
export const SEUIL_MUET_MS = 2 * PERIODE_BATTEMENT_MS

/** « 1 386 029 664 » — on lit par tranches, on ne compte pas les chiffres. Dans la langue du site. */
export const nombre = (n: number): string => formatNombre(n)

/**
 * La puissance en court, pour une colonne.
 *
 * ⚠️ `null` N'EST PAS ZÉRO. `q_hunt` ne renvoie pas de puissance : afficher « 0 » pour
 * un joueur jamais mesuré par un `search` en ferait un poids plume à l'écran, et c'est
 * faux (SCHEMA.md §4, piège d'upsert). On écrit « non mesurée ».
 */
export function puissance(p: number | null): string {
  if (p === null) return '—'
  const sep = separateurDecimal()
  if (p >= 1_000_000_000) return (p / 1_000_000_000).toFixed(2).replace('.', sep) + ' ' + t('unite.milliard')
  if (p >= 1_000_000) return (p / 1_000_000).toFixed(1).replace('.', sep) + ' ' + t('unite.million')
  if (p >= 1_000) return (p / 1_000).toFixed(1).replace('.', sep) + ' ' + t('unite.mille')
  return nombre(p)
}

/** Une durée en clair : « 3 h 12 », « 47 min », « 12 s ». */
export function duree(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  if (s < 60) return t('duree.secondes', { n: s })
  if (s < 3600) return t('duree.minutes', { n: Math.floor(s / 60) })
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (h < 24)
    return m
      ? t('duree.heures-minutes', { h, m: String(m).padStart(2, '0') })
      : t('duree.heures', { h })
  const j = Math.floor(h / 24)
  return t('duree.jours-heures', { j, h: h % 24 })
}

/** L'âge d'une mesure. Un chiffre sans sa fraîcheur ne se vérifie pas. */
export function age(tsMs: number | null | undefined, maintenant: number): string {
  if (!tsMs) return t('age.jamais')
  const d = maintenant - tsMs
  if (d < 90_000) return t('age.instant')
  return t('age.il-y-a', { duree: duree(d) })
}

const HEURE = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })
const DATE_HEURE = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

/**
 * L'HEURE DE CHUTE D'UN BOUCLIER, EN ABSOLU.
 *
 * Règle héritée du connecteur PC : on affiche l'heure de chute absolue — c'est elle qui
 * est durable — et le temps restant à côté. **La date est incluse au-delà de 24 h**,
 * sinon « 14:30 » ne dit pas quel jour.
 *
 * `shield` est en SECONDES epoch (SCHEMA.md §4).
 */
export function heureChute(shieldS: number, maintenant: number): string {
  const ms = shieldS * 1000
  const loin = Math.abs(ms - maintenant) > 86_400_000
  return (loin ? DATE_HEURE : HEURE).format(new Date(ms))
}

export type EtatBouclier = 'protege' | 'imminent' | 'tombe' | 'inconnu'

/**
 * L'ÉTAT SÉMANTIQUE D'UN BOUCLIER.
 *
 * `shielded` sans `shield` reste « protégé, heure inconnue » : les deux viennent toujours
 * du même relevé, et l'absence de l'un ne permet pas de conclure sur l'autre. Un bouclier
 * dont l'heure de chute est passée est `tombe` — le relevé date, il ne ment pas.
 */
export function etatBouclier(j: Joueur, maintenant: number): EtatBouclier {
  if (!j.shielded) return j.shielded === null ? 'inconnu' : 'tombe'
  if (j.shield === null) return 'inconnu'
  const reste = j.shield * 1000 - maintenant
  if (reste <= 0) return 'tombe'
  return reste <= 3_600_000 ? 'imminent' : 'protege'
}

export const LIBELLE_BOUCLIER: Record<EtatBouclier, string> = traduit({
  protege: 'bouclier.protege',
  imminent: 'bouclier.imminent',
  tombe: 'bouclier.tombe',
  inconnu: 'bouclier.inconnu',
})

/**
 * L'ÂGE DU BATTEMENT, en millisecondes. `null` = aucun battement n'a jamais été écrit.
 *
 * Le `null` se PROPAGE au lieu de devenir un grand nombre : « jamais vu » et « vu il y a
 * très longtemps » n'appellent pas le même geste, et une soustraction les confondrait.
 */
export const ageBattement = (b: Bot, maintenant: number): number | null =>
  b.lastHeartbeat === null ? null : Math.max(0, maintenant - b.lastHeartbeat)

/** Vrai quand le bot a battu dans les 10 dernières minutes. Jamais vu ⇒ faux. */
export function battementFrais(b: Bot, maintenant: number): boolean {
  const age = ageBattement(b, maintenant)
  return age !== null && age <= SEUIL_MUET_MS
}

/**
 * L'ÉTAT D'UN BOT — et un battement reste de la TÉLÉMÉTRIE, pas un verdict.
 *
 * ── CE QUE CHAQUE ÉTAT AFFIRME, ET CE QU'IL N'AFFIRME PAS (CANA-79) ─────────────────
 *
 *   • `jamais-vu`  — le document n'a AUCUN `lastHeartbeat`. On ne dit rien de plus : un
 *     bot déclaré par une version d'APK qui ne bat pas encore est dans ce cas, et il
 *     n'est pas en panne.
 *   • `muet`       — plus de 10 mn (2 × la période) sans battement. **Ce n'est pas
 *     « hors ligne ».** L'écran écrit « vu il y a X mn » : c'est le seul fait qu'on
 *     possède. Affirmer la mort d'un bot sur une absence de nouvelles, c'est le pari que
 *     ce ticket refuse.
 *   • `degrade`    — il bat, et il DIT que son tunnel ne passe pas (`tunnel.ok` faux,
 *     phase `creux` ou `absent`). C'est le seul état où une panne est CONSTATÉE, parce
 *     que l'appareil la rapporte lui-même.
 *   • `actif` / `disponible` — il bat, et rien ne contredit son travail.
 *
 * ⚠️ UN `tunnel` ABSENT NE VAUT PAS `tunnel.ok: false`. Une version d'APK qui ne publie
 * pas encore le bloc laisse le champ `null` ; dégrader le bot sur cette absence
 * afficherait en ambre toute une flotte saine. On ne dégrade que sur un `false` ÉCRIT.
 *
 * ⚠️ `daemonOk: false` NE TEINTE PLUS LA PASTILLE (CANA-81). Il y avait un sixième état,
 * `daemon-ko`, et il mentait : le daemon PC est **volontairement à l'arrêt** sur le poste
 * de Canard, et un bot qui bat avec son tunnel monté y sortait en ambre comme s'il était
 * en panne. Un daemon arrêté est un état NORMAL tant que personne n'a dit qu'il devait
 * tourner. Le fait reste affiché — `resumeBot()` le dit à côté du tunnel, et la carte le
 * détaille — mais il ne décide plus de la couleur. Ce qui continue d'en dépendre, et c'est
 * juste, c'est la capacité à PRENDRE une tâche (`botsCapables`, `choisisExpediteur`) :
 * cette file-là passe par le daemon, lui.
 */
export type EtatBot = 'actif' | 'disponible' | 'degrade' | 'muet' | 'jamais-vu' | 'publie'

export function etatBot(b: Bot, maintenant: number): EtatBot {
  // 2026-12-15 : le bot auto-inscrit ne bat pas. Sans battement mais avec une
  // publication, il n'est pas « jamais vu » : il a publié, et c'est ce qu'on dit.
  if (b.lastHeartbeat === null) return b.lastPublishAt !== null ? 'publie' : 'jamais-vu'
  if (!battementFrais(b, maintenant)) return 'muet'
  if (b.tunnel && !b.tunnel.ok) return 'degrade'
  return b.status === 'busy' ? 'actif' : 'disponible'
}

export const LIBELLE_BOT: Record<EtatBot, string> = traduit({
  actif: 'etat-bot.actif',
  disponible: 'etat-bot.disponible',
  degrade: 'etat-bot.degrade',
  // « Muet », et PAS « Hors-ligne » : le premier décrit ce qu'on observe, le second
  // conclut à sa place.
  muet: 'etat-bot.muet',
  'jamais-vu': 'etat-bot.jamais-vu',
  publie: 'etat-bot.publie',
})

/** La phase du tunnel, en mots. `null` = le document ne la nomme pas. */
export const LIBELLE_PHASE_TUNNEL: Record<PhaseTunnel, string> = traduit({
  ok: 'tunnel.ok',
  creux: 'tunnel.creux',
  absent: 'tunnel.absent',
})

/**
 * CE QUE LE SITE SAIT DU TUNNEL D'UN BOT, en une phrase — y compris quand il ne sait rien.
 *
 * Trois sorties distinctes, et la troisième est la plus importante : un bot dont le
 * document ne porte pas de bloc `tunnel` n'a pas un tunnel à terre, il a une version
 * d'APK qui ne le publie pas encore. Le dire évite d'aller chercher une panne.
 */
export function ditTunnel(b: Bot): string {
  if (!b.tunnel) return t('tunnel.non-publie')
  const phase = b.tunnel.phase ? LIBELLE_PHASE_TUNNEL[b.tunnel.phase] : null
  if (phase) return phase
  return b.tunnel.ok ? t('tunnel.ok') : t('tunnel.ne-passe-pas')
}

/**
 * LE TUNNEL EN DEUX MOTS, pour la ligne de faits qui accompagne la pastille.
 *
 * `ditTunnel()` est une phrase, faite pour la fiche ; celle-ci est une étiquette, faite
 * pour être lue d'un coup d'œil à côté de l'état. Les deux disent la même chose, et un
 * champ absent reste une absence — pas un tunnel à terre.
 */
export function tunnelCourt(b: Bot): string {
  if (!b.tunnel) return t('tunnel.court-non-publie')
  return b.tunnel.ok ? t('tunnel.court-ok') : t('tunnel.court-terre')
}

/** Le daemon PC en deux mots. Arrêté n'est pas cassé : c'est un état, pas un verdict. */
export const daemonCourt = (b: Bot): string => (b.daemonOk ? t('daemon.vivant') : t('daemon.arret'))

/**
 * LES DEUX FAITS DE L'APPAREIL, CÔTE À CÔTE ET SÉPARÉS — « Tunnel ok · Daemon à l'arrêt ».
 *
 * Demande de Canard (CANA-81), et c'est une règle de lecture, pas une décoration : le
 * tunnel et le daemon sont deux choses distinctes, et les fondre en un seul mot d'état
 * faisait passer un bot joignable pour un bot en panne. La pastille dit ce que le bot
 * peut faire ; cette ligne dit sur quoi elle s'appuie, fait par fait.
 */
export const resumeBot = (b: Bot): string => `${tunnelCourt(b)} · ${daemonCourt(b)}`

/** Le statut d'une tâche, en mots du projet. */
export const LIBELLE_STATUT_TACHE = ['En attente', 'En cours', 'Terminée', 'En erreur'] as const

/** Les coordonnées, en tabulaire. Déjà en coordonnées de jeu, rien à corriger. */
export const position = (x: number, y: number): string => `${x}:${y}`
