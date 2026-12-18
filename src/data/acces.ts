/**
 * QUI VOIT QUOI — l'accès par alliance, et l'administration (2026-12-17).
 *
 * ── LES TROIS RÈGLES ────────────────────────────────────────────────────────────────
 *
 *   1. **Par défaut, aucune alliance.** Sans UID de joueur, les pages de données ne
 *      montrent rien et demandent l'UID.
 *   2. **L'UID ouvre SON alliance, et elle seule.** Il est cherché dans les membres publiés
 *      (`dons/{…}.membres`, qui porte aussi le rang), à défaut dans les classements VS.
 *   3. **L'administration** (personnalisation VS, flotte du train, import T1, Réglages)
 *      s'ouvre aux **R4 et R5** de l'alliance, sans mot de passe (choix du
 *      2026-12-17), OU à quiconque a le **mot de passe** d'administration.
 *
 * ── D'OÙ VIENT LE RANG ──────────────────────────────────────────────────────────────
 *
 * Du champ `rank` de `al.rank`, que l'APK publie dans `dons/{…}.membres[uid].rang` depuis
 * la 0.6.55. Mesure sur une capture réelle de 98 membres : 1 R5, 10 R4, 75 R3, 3 R2, 9 R1
 * — exactement la forme d'une alliance du jeu (un chef, dix R4 au plus). `0` = inconnu.
 *
 * ⚠️ UN UID N'EST PAS UNE PREUVE D'IDENTITÉ. Il se lit sur n'importe quel profil en jeu :
 * qui connaît l'UID d'un R4 se fait passer pour lui. C'est accepté (le choix a été fait en
 * connaissance de cause) ; ce qui reste vrai, c'est qu'il ne donne accès qu'à l'alliance de
 * CE joueur — les règles Firestore le vérifient au moment d'écrire (`acces/{authUid}`).
 *
 * Ce module est PUR : ni React, ni Firestore, ni stockage. Il se teste sur des documents.
 */

import { t } from '../i18n'
import { cleAllianceDoc } from './membres'
import { cleAlliance } from './vs'
import type { SemaineDons, SemaineVs } from './types'
import { uidValide } from '../moteur/requetes'

/**
 * LES SUPER-UTILISATEURS — accès à TOUTES les alliances et à l'administration (2026-12-17)
 * ⚠️ Ce dépôt est public : cette liste se lit dans le code du site.
 * Comme pour les R4/R5, c'est un UID déclaré, pas une preuve d'identité.
 */
export const SUPER_UTILISATEURS: readonly string[] = ['1105227670001524']

export const estSuperUtilisateur = (uid: string): boolean => SUPER_UTILISATEURS.includes(uid)

/** Le rang à partir duquel on administre : R4. */
export const RANG_ADMIN = 4

export type Acces =
  | { etat: 'sans-uid' }
  | { etat: 'invalide'; uid: string }
  | { etat: 'chargement'; uid: string }
  | { etat: 'introuvable'; uid: string }
  | {
      etat: 'membre'
      uid: string
      /** La clé d'alliance des pages (`allianceId`, sinon `nom:…`). */
      cle: string
      allianceId: string
      alliance: string
      tag: string
      nomJoueur: string
      /** 1 à 5, `0` = inconnu (trouvé seulement dans un classement VS). */
      rang: number
      /** Le document `dons` qui atteste le rang — c'est lui que les règles relisent. */
      donsDoc: string | null
      /** La semaine du document qui a servi de preuve. */
      semaineIso: string
    }

/**
 * L'ACCÈS D'UN UID, lu dans les documents publiés.
 *
 * Le document le plus RÉCENT gagne : un joueur qui a changé d'alliance la semaine dernière
 * ne doit plus voir l'ancienne. Les dons passent avant les VS à semaine égale, parce qu'ils
 * portent le rang.
 */
export function accesDe(
  uid: string,
  dons: SemaineDons[],
  vs: SemaineVs[],
  charge = false,
): Acces {
  if (!uid) return { etat: 'sans-uid' }
  if (!uidValide(uid)) return { etat: 'invalide', uid }

  type Candidat = Extract<Acces, { etat: 'membre' }> & { publieAt: number }
  const candidats: Candidat[] = []

  for (const d of dons) {
    const m = d.membres?.[uid]
    if (!m) continue
    candidats.push({
      etat: 'membre',
      uid,
      cle: cleAllianceDoc(d),
      allianceId: d.allianceId,
      alliance: d.alliance,
      tag: d.tag,
      nomJoueur: m.nom,
      rang: rangValide(m.rang),
      donsDoc: d.id,
      semaineIso: d.semaineIso,
      publieAt: d.publieAt ?? 0,
    })
  }

  for (const s of vs) {
    for (const releve of Object.values(s.jours ?? {})) {
      const j = releve?.joueurs?.find((x) => x.uid === uid)
      if (!j) continue
      // Un duel porte DEUX alliances : celle du joueur est la sienne (`alliance_id`), pas
      // forcément celle qui a publié le document.
      const aid = j.alliance_id || ''
      const nous = aid && aid === s.allianceId
      candidats.push({
        etat: 'membre',
        uid,
        cle: nous ? cleAlliance(s) : aid,
        allianceId: aid,
        alliance: j.alliance || (nous ? s.alliance : ''),
        tag: j.tag || (nous ? s.tag : ''),
        nomJoueur: j.nom,
        rang: 0,
        donsDoc: null,
        semaineIso: s.semaineIso,
        publieAt: s.publieAt ?? 0,
      })
      break
    }
  }

  const valides = candidats.filter((c) => c.cle)
  if (valides.length === 0) return charge ? { etat: 'chargement', uid } : { etat: 'introuvable', uid }

  valides.sort(
    (a, b) =>
      b.semaineIso.localeCompare(a.semaineIso) ||
      Number(b.donsDoc !== null) - Number(a.donsDoc !== null) ||
      b.publieAt - a.publieAt,
  )
  const meilleur = valides[0]
  // Le rang : celui du document de dons le plus récent DE LA MÊME ALLIANCE, si le gagnant
  // vient d'un classement VS (qui n'en porte pas).
  if (meilleur.donsDoc === null) {
    const avecRang = valides.find((c) => c.donsDoc !== null && c.cle === meilleur.cle)
    if (avecRang) {
      meilleur.rang = avecRang.rang
      meilleur.donsDoc = avecRang.donsDoc
    }
  }
  const { publieAt: _p, ...acces } = meilleur
  return acces
}

const rangValide = (r: unknown): number =>
  typeof r === 'number' && Number.isInteger(r) && r >= 1 && r <= 5 ? r : 0

/** R4 ou R5 de son alliance. */
export const estR4R5 = (a: Acces): boolean => a.etat === 'membre' && a.rang >= RANG_ADMIN

/**
 * L'ADMINISTRATION EST-ELLE OUVERTE ? R4/R5 sans mot de passe, ou le mot de passe seul.
 * Le mot de passe ne donne pas d'alliance : il ouvre l'administration de celle qu'on voit.
 */
export const peutAdministrer = (a: Acces, motDePasse: boolean): boolean =>
  motDePasse || estR4R5(a) || ('uid' in a && estSuperUtilisateur(a.uid))

/** « R4 », « R5 », ou « rang inconnu ». */
export const libelleRang = (rang: number): string => (rang >= 1 ? `R${rang}` : t('acces.rang-inconnu-court'))
