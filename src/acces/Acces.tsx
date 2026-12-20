/**
 * L'ACCÈS, CÔTÉ ÉCRAN — le contexte que toutes les pages lisent, et les deux portes.
 *
 *   • `<FournisseurAcces>` calcule une fois, pour tout le site, l'alliance ouverte par
 *     l'UID mémorisé et le droit d'administrer (`data/acces.ts`).
 *   • `<PorteAlliance>` : sans alliance, la page ne s'affiche pas — elle demande l'UID.
 *   • `<PorteAdmin>` : sans droit d'administrer, le bloc ne s'affiche pas — il dit
 *     pourquoi, et propose le mot de passe.
 *
 * ── LA DÉCLARATION `acces/{authUid}` ────────────────────────────────────────────────
 *
 * Un R4/R5 n'a pas de mot de passe ; les règles Firestore doivent pourtant pouvoir lui
 * permettre d'écrire `train` et `t1` — et à lui seul. Le site écrit donc, pour la session
 * anonyme en cours, `{ uid, dons }` : l'UID déclaré et le document de dons qui porte son
 * rang. Les règles relisent CE document de dons et vérifient l'alliance et le rang
 * elles-mêmes : le site ne peut pas s'attribuer un rang qui n'est pas publié.
 *
 * Écrire cette déclaration n'ouvre rien de plus que ce que l'écran montre déjà. Un refus
 * (règles pas encore déployées) est sans gravité : l'écriture du train dira alors pourquoi.
 */

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore'
import {
  accesDe,
  estR4R5,
  estSuperUtilisateur,
  libelleRang,
  peutAdministrer,
  type Acces,
} from '../data/acces'
import {
  assureConnexion,
  deverrouille,
  emailAdmin,
  estAdminMotDePasse,
  reverrouille,
  uidConnecte,
  useAuth,
} from '../data/auth'
import { declare, redeclare } from '../data/declaration'
import { firebaseConfigure, firestore } from '../data/firebase'
import { alliancesDesDocs, libelleAllianceSuivie } from '../data/membres'
import { useSemainesDons, useSemainesVs } from '../data/hooks'
import { UID_LONGUEUR, uidValide, useUid } from '../reglages/uid'
import { Chargement, EnteteVue } from '../ui/Briques'
import { t } from '../i18n'
import { ChoixLangue } from '../i18n/Langue'
import { Carte, IconeId } from '../refonte/briques'
import { FormulaireUid } from '../refonte/FormulaireUid'

interface ContexteAcces {
  acces: Acces
  /** Le mot de passe a été donné sur ce navigateur. */
  motDePasse: boolean
  /** L'administration est ouverte (R4/R5, super-utilisateur, ou mot de passe). */
  admin: boolean
  /** Super-utilisateur : toutes les alliances. */
  tout: boolean
  /** R3 ouvert à l'administration par les R4/R5 de son alliance. */
  deroge: boolean
  /**
   * Les AUTRES alliances dont la liste de dérogations porte cet UID (ajouté à la main par le
   * super-utilisateur, 2026-12-20) : un R4 de deux alliances y entre avec un seul UID. Chacune
   * s'ouvre en lecture et en administration.
   */
  invitees: AllianceInvitee[]
  /** Au moins une alliance est ouverte : la sienne, une invitation, ou toutes (super). */
  ouvert: boolean
}

export interface AllianceInvitee {
  allianceId: string
  libelle: string
}

const Contexte = createContext<ContexteAcces>({
  acces: { etat: 'sans-uid' },
  motDePasse: false,
  admin: false,
  tout: false,
  deroge: false,
  invitees: [],
  ouvert: false,
})

export const useAcces = (): ContexteAcces => useContext(Contexte)

/** Ce que les pages peuvent montrer : la seule alliance de l'UID, ou toutes (super). */
export function useAllianceAutorisee(): (cle: string) => boolean {
  const { acces, tout, invitees } = useAcces()
  const cle = acces.etat === 'membre' ? acces.cle : null
  // La clé d'une alliance est son `allianceId` dès que le document le porte (`cleAllianceDoc`).
  const ids = invitees.map((i) => i.allianceId).join(',')
  return useMemo(() => {
    const autres = new Set(ids ? ids.split(',') : [])
    return (c: string) => tout || c === cle || autres.has(c)
  }, [tout, cle, ids])
}

export function FournisseurAcces({ children }: { children: ReactNode }) {
  const { uid } = useUid()
  const dons = useSemainesDons()
  const vs = useSemainesVs()
  const auth = useAuth()

  const charge = dons.statut === 'chargement' || vs.statut === 'chargement'
  const acces = useMemo(
    () => accesDe(uid, dons.donnees, vs.donnees, charge),
    [uid, dons.donnees, vs.donnees, charge],
  )
  const motDePasse = estAdminMotDePasse(auth)
  const tout = estSuperUtilisateur(uid)
  const derogations = useDerogations(acces.etat === 'membre' ? acces.allianceId : '')
  const deroge = acces.etat === 'membre' && derogations.uids[acces.uid] !== undefined

  // Les invitations : les listes de dérogations des AUTRES alliances qui portent cet UID.
  const alliancesDons = useMemo(() => alliancesDesDocs(dons.donnees).filter((a) => a.allianceId), [dons.donnees])
  const propre = acces.etat === 'membre' ? acces.allianceId : ''
  const autresIds = useMemo(
    () => alliancesDons.map((a) => a.allianceId).filter((id) => id !== propre),
    [alliancesDons, propre],
  )
  const idsInvitees = useInvitations(tout ? '' : uid, autresIds)
  const invitees = useMemo<AllianceInvitee[]>(
    () =>
      alliancesDons
        .filter((a) => idsInvitees.includes(a.allianceId))
        .map((a) => ({ allianceId: a.allianceId, libelle: libelleAllianceSuivie(a) })),
    [alliancesDons, idsInvitees],
  )

  const admin = peutAdministrer(acces, motDePasse) || deroge || invitees.length > 0
  const ouvert = acces.etat === 'membre' || tout || invitees.length > 0

  // La déclaration pour les règles : tout membre en session anonyme (un R3 peut être mis
  // en dérogation à tout moment), une fois par couple (session, uid, document).
  const authUid = auth.etat === 'connectee' && !auth.admin ? auth.uid : null
  const donsDoc = acces.etat === 'membre' ? acces.donsDoc : null
  useEffect(() => {
    if (!authUid) {
      void declare(null)
      return
    }
    const invite = idsInvitees.length > 0
    if (!tout && !invite && (!donsDoc || acces.etat !== 'membre')) {
      void declare(null)
      return
    }
    // Le super-utilisateur n'a pas besoin d'un rang publié : les règles le reconnaissent
    // à son UID. Un invité hors de toute alliance non plus : les règles relisent la liste de
    // dérogations de l'alliance visée. Le champ reste au format attendu.
    void declare({ authUid, uid, dons: donsDoc ?? (tout ? 'super_0000_00' : 'invite_0000_00') })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUid, tout, donsDoc, uid, idsInvitees.length > 0])

  const valeur = useMemo(
    () => ({ acces, motDePasse, admin, tout, deroge, invitees, ouvert }),
    [acces, motDePasse, admin, tout, deroge, invitees, ouvert],
  )
  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>
}

// ──────────────────────────────────────────────────────────────── les dérogations

/** `derogations/{allianceId}` — les R3 ouverts à l'administration, uid → pseudo. */
export interface Derogations {
  statut: 'chargement' | 'pret' | 'erreur'
  uids: Record<string, string>
  majAt: number | null
}

const COLLECTION_DEROGATIONS = 'derogations'

/** L'abonnement à la liste d'une alliance. `''` = aucune alliance, liste vide. */
export function useDerogations(allianceId: string): Derogations {
  const [etat, setEtat] = useState<Derogations>({ statut: 'chargement', uids: {}, majAt: null })
  useEffect(() => {
    if (!allianceId) {
      setEtat({ statut: 'pret', uids: {}, majAt: null })
      return
    }
    let fin = false
    let desabonne: (() => void) | null = null
    setEtat({ statut: 'chargement', uids: {}, majAt: null })
    assureConnexion()
      .then(() => {
        if (fin) return
        desabonne = onSnapshot(
          doc(firestore(), COLLECTION_DEROGATIONS, allianceId),
          (snap) => {
            const d = snap.data() ?? {}
            const uids: Record<string, string> = {}
            if (d.uids && typeof d.uids === 'object')
              for (const [k, v] of Object.entries(d.uids as Record<string, unknown>))
                uids[k] = typeof v === 'string' ? v : ''
            const t = d.majAt as { toMillis?: () => number } | undefined
            setEtat({ statut: 'pret', uids, majAt: t?.toMillis ? t.toMillis() : null })
          },
          () => setEtat({ statut: 'erreur', uids: {}, majAt: null }),
        )
      })
      .catch(() => !fin && setEtat({ statut: 'erreur', uids: {}, majAt: null }))
    return () => {
      fin = true
      desabonne?.()
    }
  }, [allianceId])
  return etat
}

/**
 * Les alliances (parmi `allianceIds`) dont la liste de dérogations porte `uid`. Une lecture
 * par alliance connue — il y en a une poignée —, tenue à jour : retirer l'UID de la liste
 * referme l'alliance sans recharger la page.
 */
function useInvitations(uid: string, allianceIds: string[]): string[] {
  const [ids, setIds] = useState<string[]>([])
  const cle = allianceIds.join(',')
  useEffect(() => {
    if (!uidValide(uid) || !cle || !firebaseConfigure()) {
      setIds([])
      return
    }
    const dedans = new Set<string>()
    let fin = false
    const desabonne: (() => void)[] = []
    assureConnexion()
      .then(() => {
        if (fin) return
        for (const id of cle.split(','))
          desabonne.push(
            onSnapshot(
              doc(firestore(), COLLECTION_DEROGATIONS, id),
              (snap) => {
                const u = snap.data()?.uids
                if (u && typeof u === 'object' && uid in u) dedans.add(id)
                else dedans.delete(id)
                if (!fin) setIds([...dedans].sort())
              },
              () => {
                /* lecture refusée : pas d'invitation lisible, rien ne s'ouvre */
              },
            ),
          )
      })
      .catch(() => {
        /* pas de connexion : rien ne s'ouvre */
      })
    return () => {
      fin = true
      desabonne.forEach((f) => f())
    }
  }, [uid, cle])
  return ids
}

/** Enregistre la liste entière, en une écriture. Rend `null` si c'est bon, sinon la phrase. */
export async function enregistreDerogations(
  allianceId: string,
  uids: Record<string, string>,
): Promise<string | null> {
  try {
    await assureConnexion()
    await redeclare()
    await setDoc(doc(firestore(), COLLECTION_DEROGATIONS, allianceId), {
      allianceId,
      uids,
      majAt: serverTimestamp(),
      majPar: uidConnecte(),
    })
    return null
  } catch (e) {
    const code = typeof e === 'object' && e && 'code' in e ? String((e as { code: unknown }).code) : ''
    return code === 'permission-denied'
      ? t('acces.derog-refus')
      : t('acces.echec-enregistrement', { code: code || String(e) })
  }
}

// ──────────────────────────────────────────────────────────────── la porte d'alliance

/** La saisie de l'UID — clavier guidé, 16 chiffres, jamais d'uid invalide mémorisé. */
export function SaisieUid({ autoFocus }: { autoFocus?: boolean }) {
  const { uid, memorise, efface } = useUid()
  const [saisie, setSaisie] = useState(uid)
  useEffect(() => setSaisie(uid), [uid])
  return (
    <form
      className="rangee"
      onSubmit={(e) => {
        e.preventDefault()
        memorise(saisie)
      }}
    >
      <input
        className="saisie-uid"
        inputMode="numeric"
        autoComplete="off"
        autoFocus={autoFocus}
        aria-label={t('acces.ton-uid')}
        maxLength={UID_LONGUEUR}
        placeholder={t('acces.n-chiffres', { n: UID_LONGUEUR })}
        value={saisie}
        onChange={(e) => setSaisie(e.target.value.replace(/\D/g, '').slice(0, UID_LONGUEUR))}
      />
      <button
        type="submit"
        className="bouton primaire"
        disabled={!uidValide(saisie) || saisie === uid}
      >
        {t('acces.valider')}
      </button>
      {uid && (
        <button type="button" className="bouton" onClick={efface}>
          {t('acces.oublier')}
        </button>
      )}
      <span className="tertiaire" style={{ fontSize: 11.5 }}>
        {t('acces.compte-chiffres', { n: saisie.length, max: UID_LONGUEUR })}
      </span>
    </form>
  )
}

export function PorteAlliance({ children }: { children: ReactNode }) {
  const { acces, ouvert } = useAcces()
  if (ouvert) return <>{children}</>
  if (acces.etat === 'chargement') return <Chargement quoi={t('acces.recherche')} />

  const phrase =
    acces.etat === 'sans-uid'
      ? t('acces.sans-uid')
      : acces.etat === 'invalide'
        ? t('acces.invalide', { uid: acces.uid, n: UID_LONGUEUR })
        : t('acces.introuvable', { uid: acces.uid })

  return (
    <>
      <EnteteVue titre={t('acces.titre')} quoi={t('acces.quoi')} />
      <div className="rf rf-porte">
        <Carte titre={t('acces.ton-uid-court')} sous={phrase} icone={<IconeId />}>
          <FormulaireUid autoFocus />
          <p className="rf-aide">{t('acces.ou-lire-uid')}</p>
        </Carte>
      </div>
    </>
  )
}

/** « Ton UID » — la carte des Réglages pour qui n'administre pas : changer ou oublier l'UID. */
export function CarteUid() {
  const { acces } = useAcces()
  return (
    <>
      <EnteteVue titre={t('page.reglages')} quoi={t('acces.carte-quoi')} />
      <section className="carte porte">
        <h2 className="carte-titre">{t('acces.ton-uid-court')}</h2>
        <SaisieUid />
        <p className="aide">
          {acces.etat === 'membre'
            ? t('acces.alliance-ouverte', {
                alliance: acces.alliance || acces.tag || acces.cle,
                rang: libelleRang(acces.rang),
              })
            : t('acces.memorise-ici')}
        </p>
      </section>
      <section className="carte porte">
        <h2 className="carte-titre">{t('langue.titre')}</h2>
        <ChoixLangue />
      </section>
    </>
  )
}

// ──────────────────────────────────────────────────────────────── la porte d'administration

export function FormulaireMotDePasse() {
  const [mdp, setMdp] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)
  const [occupe, setOccupe] = useState(false)
  return (
    <form
      className="rangee"
      onSubmit={async (e) => {
        e.preventDefault()
        setOccupe(true)
        const err = await deverrouille(mdp)
        setOccupe(false)
        setErreur(err)
        if (!err) setMdp('')
      }}
    >
      <input
        type="password"
        autoComplete="current-password"
        aria-label={t('acces.mdp-label')}
        placeholder={t('acces.mdp')}
        value={mdp}
        onChange={(e) => {
          setMdp(e.target.value)
          setErreur(null)
        }}
      />
      <button type="submit" className="bouton primaire" disabled={occupe || !mdp}>
        {occupe ? t('acces.verification') : t('acces.deverrouiller')}
      </button>
      {erreur && <span style={{ color: 'var(--err)', fontSize: 12.5 }}>{erreur}</span>}
    </form>
  )
}

/**
 * LA PORTE D'ADMINISTRATION. `pleinePage` : la page entière est réservée (Réglages) ;
 * sinon c'est un bloc dans une page ouverte (personnalisation, flotte, import T1).
 */
export function PorteAdmin({
  children,
  quoi,
  pleinePage,
}: {
  children: ReactNode
  /** Ce qui est réservé, pour la phrase : « la personnalisation VS ». */
  quoi: string
  pleinePage?: boolean
}) {
  const { acces, admin } = useAcces()
  if (admin) return <>{children}</>

  const rang =
    acces.etat === 'membre'
      ? t('acces.ton-rang', {
          alliance: acces.alliance || acces.tag || t('acces.ton-alliance'),
          rang: libelleRang(acces.rang),
        })
      : t('acces.aucun-uid')

  return (
    <>
      {pleinePage && <EnteteVue titre={t('acces.admin-titre')} quoi={t('acces.admin-quoi')} />}
      <section className="carte porte">
        <h2 className="carte-titre">{t('acces.reserve-titre')}</h2>
        <p className="aide">
          {t('acces.reserve', { quoi })} {rang}
          {acces.etat === 'membre' && acces.rang === 0 && ' ' + t('acces.rang-inconnu')}
          {acces.etat === 'membre' &&
            acces.rang > 0 &&
            acces.rang < 4 &&
            ' ' + t('acces.derogation-possible')}
        </p>
        <p className="aide">{t('acces.ou-mdp')}</p>
        <FormulaireMotDePasse />
      </section>
    </>
  )
}

/** Le rappel en haut de page : qui on est, et le bouton pour reverrouiller. */
export function BadgeAcces() {
  const { acces, motDePasse, admin, tout, deroge } = useAcces()
  if (acces.etat !== 'membre' && !motDePasse && !tout) return null
  const qui = tout
    ? t('acces.super')
    : acces.etat === 'membre'
      ? `${acces.nomJoueur || '····' + acces.uid.slice(-4)} · ${libelleRang(acces.rang)}`
      : t('acces.aucune-alliance')
  return (
    <span
      className="badge-acces tertiaire"
      title={
        motDePasse
          ? t('acces.badge-mdp', { email: emailAdmin() })
          : admin
            ? t('acces.badge-admin')
            : t('acces.badge-lecture')
      }
    >
      {qui}
      {admin && <span style={{ color: 'var(--acc)' }}> · admin</span>}
      {deroge && !estR4R5(acces) && (
        <span className="tertiaire"> ({t('acces.derogation')})</span>
      )}
      {motDePasse && (
        <button
          type="button"
          className="lien-bouton"
          onClick={() => void reverrouille()}
          title={t('acces.verrouiller-titre')}
        >
          {t('acces.verrouiller')}
        </button>
      )}
    </span>
  )
}

/** Réservé au super-utilisateur : rien ne s'affiche pour les autres (journal, source, identification). */
export function SuperSeulement({ children }: { children: ReactNode }) {
  return useAcces().tout ? <>{children}</> : null
}
