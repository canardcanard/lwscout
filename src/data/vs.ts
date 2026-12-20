/**
 * LA LECTURE D'UNE SEMAINE VS — tous les calculs de l'écran, ici et nulle part ailleurs.
 *
 * L'écran peint ; ce fichier compte. La séparation n'est pas décorative : chaque fonction
 * ci-dessous a un étalon côté moteur (`interceptor/core/vs.py`), et le jour où l'APK et le
 * web n'affichent plus le même total, c'est ici qu'on compare — pas dans un `useMemo`
 * enfoui au milieu d'un JSX.
 *
 * ── LES RÈGLES REPRISES DU MOTEUR, TELLES QUELLES ───────────────────────────────────
 *
 * 1. **On groupe par `alliance_id`, JAMAIS par tag** (`core/vs.py::alliances_du_rang`).
 *    Les tags se répètent d'un royaume à l'autre ; deux alliances homonymes fusionneraient
 *    en silence, et le face-à-face d'un duel afficherait trois chiffres au lieu de deux.
 * 2. **Le discriminant d'un jour vide est la SOMME, pas la liste**
 *    (`core/vs.py::jour_sans_donnees`). Un jour non joué revient du serveur avec un
 *    classement COMPLET — mêmes uid, mêmes champs — et tous les scores à zéro. Tester
 *    « zéro joueur » le prendrait pour un jour joué.
 * 3. **`notre` se déduit de l'en-tête du document**, pas d'un tag ni d'une majorité. Le
 *    publieur écrit `allianceId` ; sans lui on ne marque rien.
 */

import type { AllianceVs, JoueurVs, ReleveVs, SemaineVs } from './types'
import { nomDuJour, t } from '../i18n'

/** Six jours, puis le cumul. L'ordre de la barre de sous-onglets. */
export const JOURS_COURTS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'] as const
export const NOMS_JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'] as const
export const VS_JOURS = 6
/** La clé du cumul dans `jours`, côté archive comme côté document. */
export const VS_TOTAL = 'total'

/** La clé d'un sous-onglet : `'1'`…`'6'`, ou `'total'`. */
export type CleJour = string

/** Les sept clés dans l'ordre d'affichage. */
export const CLES_JOURS: CleJour[] = ['1', '2', '3', '4', '5', '6', VS_TOTAL]

export const libelleJour = (cle: CleJour): string =>
  cle === VS_TOTAL
    ? t('commun.total')
    : JOURS_COURTS[Number(cle) - 1]
      ? nomDuJour(Number(cle) - 1, 'court')
      : cle

export const nomJour = (cle: CleJour): string =>
  cle === VS_TOTAL
    ? t('vs.total-semaine')
    : NOMS_JOURS[Number(cle) - 1]
      ? nomDuJour(Number(cle) - 1)
      : t('commun.jour-n', { n: cle })

/** La somme des scores d'un classement — l'étalon de `core/vs.py::somme_scores`. */
export const sommeScores = (joueurs: JoueurVs[]): number =>
  joueurs.reduce((t, j) => t + (j.score || 0), 0)

/**
 * Vrai quand ce relevé ne porte RIEN — règle 2 ci-dessus.
 *
 * Un relevé absent du document (jour jamais relevé) et un relevé tout à zéro (jour non
 * joué) se lisent pareil à l'écran : « pas de score ». Ce qui les distingue — le fait
 * qu'on ait demandé, ou pas — se dit dans le texte du blanc, pas dans ce booléen.
 */
export const releveVide = (r: ReleveVs | undefined): boolean => !r || (r.somme || 0) <= 0

/**
 * LES ALLIANCES PRÉSENTES DANS UN RELEVÉ, avec leur effectif et leur total.
 *
 * Trié par total décroissant, puis par tag — même ordre que `alliances_du_rang`, pour que
 * le face-à-face ne saute pas d'un jour à l'autre quand deux totaux sont proches.
 */
export function alliancesDuReleve(r: ReleveVs | undefined): AllianceVs[] {
  const out = new Map<string, AllianceVs>()
  for (const j of r?.joueurs ?? []) {
    const aid = j.alliance_id || ''
    let e = out.get(aid)
    if (!e) {
      e = { alliance_id: aid, tag: j.tag || '', nom: j.alliance || '', effectif: 0, total: 0 }
      out.set(aid, e)
    }
    e.effectif += 1
    e.total += j.score || 0
  }
  return [...out.values()].sort((a, b) => b.total - a.total || a.tag.localeCompare(b.tag))
}

/**
 * L'ALLIANCE ADVERSE — celle qui n'est pas la nôtre, CONSTATÉE sur `alliance_id`.
 *
 * On balaie le cumul d'abord puis les jours : le cumul porte les deux alliances dès qu'un
 * seul jour a été joué, ce qui donne au segment de filtre un libellé stable quand on passe
 * d'un sous-onglet à l'autre — y compris sur un jour vide, qui n'a aucune alliance à
 * offrir. Sans notre alliance, pas d'adverse : « l'autre » n'a pas de sens tant qu'on ne
 * sait pas laquelle est la nôtre, et on rend `null` plutôt qu'un pari.
 */
export function adverseDe(semaine: SemaineVs, notreAid: string): AllianceVs | null {
  if (!notreAid) return null
  const ordre = [semaine.jours[VS_TOTAL], ...CLES_JOURS.slice(0, VS_JOURS).map((c) => semaine.jours[c])]
  for (const r of ordre) {
    for (const a of alliancesDuReleve(r)) {
      if (a.alliance_id && a.alliance_id !== notreAid) return a
    }
  }
  return null
}

/** Les clés `'1'`…`'6'` que ce document porte vraiment, dans l'ordre. */
export const joursReleves = (semaine: SemaineVs): CleJour[] =>
  CLES_JOURS.slice(0, VS_JOURS).filter((c) => !releveVide(semaine.jours[c]))

/** Les jours de la semaine qu'AUCUN relevé ne couvre. C'est ce qu'il faut dire à l'écran. */
export const joursManquants = (semaine: SemaineVs): CleJour[] =>
  CLES_JOURS.slice(0, VS_JOURS).filter((c) => releveVide(semaine.jours[c]))

/**
 * LE CUMUL CALCULÉ — la somme des jours relevés, joueur par joueur.
 *
 * ⚠️ CE N'EST PAS LA PREMIÈRE SOURCE DU TOTAL, ET C'EST VOULU. Le jeu publie SON PROPRE
 * classement de semaine (`jours.total`, `type: 1`), que l'APK affiche tel quel
 * (`lwbridge.py::_vs_contrat`) ; c'est le chiffre officiel du duel, et il ne vaut pas
 * toujours la somme de nos relevés — un joueur qui a marqué un jour qu'on n'a pas capté y
 * figure, chez nous non. Recalculer par-dessus ferait diverger le web de l'Android sur le
 * seul écran qu'ils ont en commun.
 *
 * Cette fonction sert donc de REPLI, quand le document n'a pas de `jours.total` (une
 * semaine en cours, publiée avant que le cumul n'ait été relevé). L'écran dit laquelle des
 * deux il montre — un total dont on ignore l'origine ne se vérifie pas.
 */
export function cumulCalcule(semaine: SemaineVs): ReleveVs {
  const parUid = new Map<string, JoueurVs>()
  let quand: number | null = null
  for (const cle of CLES_JOURS.slice(0, VS_JOURS)) {
    const r = semaine.jours[cle]
    if (releveVide(r)) continue
    if (r.quand !== null && (quand === null || r.quand > quand)) quand = r.quand
    for (const j of r.joueurs) {
      const vu = parUid.get(j.uid)
      if (vu) vu.score += j.score || 0
      else parUid.set(j.uid, { ...j })
    }
  }
  const joueurs = [...parUid.values()]
    .sort((a, b) => b.score - a.score)
    .map((j, i) => ({ ...j, rang: i + 1 }))
  return { jour: null, type: null, quand, somme: sommeScores(joueurs), joueurs }
}

/**
 * Le relevé à peindre pour une clé de sous-onglet, et D'OÙ IL VIENT.
 *
 * `origine` n'est pas un détail d'implémentation : sur le Total, elle distingue le
 * classement que le JEU publie de celui qu'on a additionné nous-mêmes. Les deux sont
 * justes, ils ne répondent pas à la même question.
 */
export type OrigineReleve = 'document' | 'calcule' | 'absent'

export function releveDe(
  semaine: SemaineVs,
  cle: CleJour,
): { releve: ReleveVs | undefined; origine: OrigineReleve } {
  const direct = semaine.jours[cle]
  if (!releveVide(direct)) return { releve: direct, origine: 'document' }
  if (cle !== VS_TOTAL) return { releve: direct, origine: direct ? 'document' : 'absent' }
  const calcule = cumulCalcule(semaine)
  return releveVide(calcule)
    ? { releve: direct, origine: direct ? 'document' : 'absent' }
    : { releve: calcule, origine: 'calcule' }
}

/** Le classement d'un relevé, trié par score et filtré sur une alliance s'il y en a une. */
export function classement(r: ReleveVs | undefined, aid: string): JoueurVs[] {
  const joueurs = [...(r?.joueurs ?? [])].sort((a, b) => b.score - a.score || a.rang - b.rang)
  return aid ? joueurs.filter((j) => j.alliance_id === aid) : joueurs
}

/**
 * LA SEMAINE LA PLUS RÉCENTE D'UNE LISTE.
 *
 * Le tri se fait sur `semaineIso` (« 2026-W50 »), qui se compare comme une chaîne tant que
 * le numéro est sur deux chiffres — ce que la normalisation du publieur garantit. Le docId
 * sert d'arbitre quand deux documents portent la même semaine (deux alliances publient en
 * même temps) : un ordre instable ferait changer la semaine par défaut à chaque
 * instantané, sous les yeux de qui lit.
 */
export const parSemaineDecroissante = (a: SemaineVs, b: SemaineVs): number =>
  b.semaineIso.localeCompare(a.semaineIso) || a.id.localeCompare(b.id)

// ──────────────────────────────────────────── QUELLE ALLIANCE ON REGARDE (CANA-79)
//
// Plusieurs bots publient dans `vs`, donc plusieurs alliances. Un écran qui empile les
// semaines de deux alliances dans le même sélecteur affiche « semaine 50 » deux fois, et
// les ouvre dans l'ordre du docId : on croit lire son duel, on lit celui des voisins.
// Le choix de l'alliance est donc PREMIER — il filtre les semaines, pas l'inverse.

/**
 * Une alliance qui publie dans `vs`, telle que les documents la nomment.
 *
 * `cle` est ce sur quoi on compare et ce qu'on mémorise. C'est l'`allianceId` dès qu'il
 * existe — **jamais le tag**, qui se répète d'un royaume à l'autre et se change en une
 * minute. Un document sans `allianceId` retombe sur son nom d'alliance, préfixé pour
 * qu'un nom ne puisse jamais être confondu avec un identifiant.
 */
export interface AlliancePubliante {
  cle: string
  allianceId: string
  nom: string
  tag: string
  /** Combien de semaines cette alliance a publié — ce qui se trouve derrière le choix. */
  semaines: number
  /** La semaine ISO la plus récente qu'elle porte. Premier critère d'ordre. */
  derniereSemaine: string
  /** Quand son document le plus frais a été ÉCRIT, en ms. Départage les ex æquo. */
  dernierePublication: number
}

/** La clé d'un document : son `allianceId`, sinon son nom, sinon rien. */
export function cleAlliance(s: SemaineVs): string {
  if (s.allianceId) return s.allianceId
  if (s.alliance) return `nom:${s.alliance}`
  return ''
}

/**
 * LES ALLIANCES DISTINCTES PRÉSENTES DANS LA COLLECTION, dans l'ordre où on vient les voir.
 *
 * ── L'ORDRE VIENT DES DONNÉES, ET IL DÉCIDE DU DÉFAUT ───────────────────────────────
 *
 * Trois critères, et le deuxième n'est pas un détail :
 *
 *   1. **la semaine la plus récente publiée** — on vient regarder le duel en cours ;
 *   2. **la publication la plus fraîche** (`publieAt`) — DEUX ALLIANCES PUBLIENT LA MÊME
 *      SEMAINE, c'est le cas normal d'un duel vu des deux côtés. Départager sur le docId
 *      reviendrait à ouvrir l'alliance dont le nom commence par la bonne lettre : qui
 *      ouvre le site pour la première fois tomberait une fois sur deux sur le camp d'en
 *      face. Le document le plus frais est celui que LE BOT DE CE POSTE vient d'écrire ;
 *   3. **la clé**, pour que l'ordre ne bouge plus quand tout le reste est à égalité. Un
 *      ordre instable ferait changer l'alliance par défaut à chaque instantané, sous les
 *      yeux de qui lit.
 *
 * ⚠️ Ce n'est qu'un DÉFAUT, et il n'est pas une déduction : le site ne sait pas quelle
 * alliance est la tienne tant que tu ne l'as pas dit. Dès que le choix est fait, il est
 * mémorisé et c'est lui qui vaut.
 *
 * Les documents sans alliance nommée du tout (ni id, ni nom) sont regroupés sous une
 * entrée explicite plutôt qu'écartés : les écarter ferait disparaître des semaines de
 * l'écran sans que rien ne le dise.
 */
export function alliancesPubliantes(semaines: SemaineVs[]): AlliancePubliante[] {
  const out = new Map<string, AlliancePubliante>()
  for (const s of [...semaines].sort(parSemaineDecroissante)) {
    const cle = cleAlliance(s)
    const vue = out.get(cle)
    if (vue) {
      vue.semaines += 1
      // Le nom et le tag se complètent sur la première semaine qui les porte : une
      // publication ancienne sans tag ne doit pas effacer celui d'une publication fraîche.
      if (!vue.nom && s.alliance) vue.nom = s.alliance
      if (!vue.tag && s.tag) vue.tag = s.tag
      vue.dernierePublication = Math.max(vue.dernierePublication, s.publieAt ?? 0)
      continue
    }
    out.set(cle, {
      cle,
      allianceId: s.allianceId,
      nom: s.alliance,
      tag: s.tag,
      semaines: 1,
      // La boucle parcourt les semaines de la plus récente à la plus ancienne : la
      // PREMIÈRE vue d'une alliance est donc sa plus récente.
      derniereSemaine: s.semaineIso,
      dernierePublication: s.publieAt ?? 0,
    })
  }
  return [...out.values()].sort(
    (a, b) =>
      b.derniereSemaine.localeCompare(a.derniereSemaine) ||
      b.dernierePublication - a.dernierePublication ||
      a.cle.localeCompare(b.cle),
  )
}

/** Le libellé d'une alliance dans le sélecteur : le nom, et le tag entre crochets. */
export function libelleAlliancePubliante(a: AlliancePubliante): string {
  if (a.nom && a.tag) return `${a.nom} [${a.tag}]`
  if (a.nom) return a.nom
  if (a.tag) return `[${a.tag}]`
  return a.allianceId ? t('alliance.id-court', { id: a.allianceId.slice(0, 8) }) : t('alliance.non-nommee')
}

/**
 * L'ALLIANCE EFFECTIVEMENT REGARDÉE, confrontée à ce que la collection porte VRAIMENT.
 *
 * Un choix mémorisé par le navigateur peut désigner une alliance qui ne publie plus — une
 * purge, un bot débranché. On retombe alors sur la plus récente, SANS effacer la mémoire :
 * l'alliance peut republier demain, et un réglage effacé ne se retrouve pas tout seul.
 */
export function allianceRetenue(
  alliances: AlliancePubliante[],
  memorisee: string,
): AlliancePubliante | null {
  return alliances.find((a) => a.cle === memorisee) ?? alliances[0] ?? null
}

/** Les semaines d'une alliance, dans l'ordre d'affichage. */
export const semainesDe = (semaines: SemaineVs[], cle: string): SemaineVs[] =>
  semaines.filter((s) => cleAlliance(s) === cle).sort(parSemaineDecroissante)

// ──────────────────────────────────────── le total d'une ligue (quatre semaines)

/** Un joueur de notre alliance sur une ligue : ses points semaine par semaine, et leur somme. */
export interface LigneLigueVs {
  uid: string
  nom: string
  tag: string
  /** Index 0..3 = semaine 1..4 de la ligue ; `null` = semaine sans relevé. */
  semaines: (number | null)[]
  total: number
  rang: number
}

/**
 * LES POINTS CUMULÉS D'UNE LIGUE, pour NOTRE alliance seulement : l'adversaire change chaque
 * semaine, un face-à-face sur quatre semaines n'aurait pas de sens.
 *
 * Chaque semaine compte par son cumul (`releveDe(…, 'total')` : celui du jeu, sinon la somme
 * de nos relevés). Le joueur est reconnu par son uid, son nom est celui de la semaine la plus
 * récente. Une semaine absente reste `null`, jamais 0.
 */
export function cumulLigue(
  semaines: { semaine: SemaineVs; rangDansLigue: number }[],
): LigneLigueVs[] {
  const parUid = new Map<string, LigneLigueVs>()
  const ordre = [...semaines].sort((a, b) => a.rangDansLigue - b.rangDansLigue)
  for (const { semaine, rangDansLigue } of ordre) {
    const k = rangDansLigue - 1
    if (k < 0 || k > 3) continue
    const aid = semaine.allianceId
    if (!aid) continue
    const { releve } = releveDe(semaine, VS_TOTAL)
    if (releveVide(releve)) continue
    for (const j of releve!.joueurs) {
      if (j.alliance_id !== aid) continue
      const l =
        parUid.get(j.uid) ??
        { uid: j.uid, nom: j.nom, tag: j.tag, semaines: [null, null, null, null], total: 0, rang: 0 }
      l.semaines[k] = (l.semaines[k] ?? 0) + (j.score || 0)
      l.total += j.score || 0
      l.nom = j.nom || l.nom
      l.tag = j.tag || l.tag
      parUid.set(j.uid, l)
    }
  }
  return [...parUid.values()]
    .sort((a, b) => b.total - a.total || a.nom.localeCompare(b.nom))
    .map((l, i) => ({ ...l, rang: i + 1 }))
}
