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
import { firestore } from '../data/firebase'
import { useSemainesDons, useSemainesVs } from '../data/hooks'
import { UID_LONGUEUR, uidValide, useUid } from '../reglages/uid'
import { Chargement, EnteteVue } from '../ui/Briques'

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
}

const Contexte = createContext<ContexteAcces>({
  acces: { etat: 'sans-uid' },
  motDePasse: false,
  admin: false,
  tout: false,
  deroge: false,
})

export const useAcces = (): ContexteAcces => useContext(Contexte)

/** Ce que les pages peuvent montrer : la seule alliance de l'UID, ou toutes (super). */
export function useAllianceAutorisee(): (cle: string) => boolean {
  const { acces, tout } = useAcces()
  const cle = acces.etat === 'membre' ? acces.cle : null
  return useMemo(() => (c: string) => tout || c === cle, [tout, cle])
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
  const admin = peutAdministrer(acces, motDePasse) || deroge

  // La déclaration pour les règles : tout membre en session anonyme (un R3 peut être mis
  // en dérogation à tout moment), une fois par couple (session, uid, document).
  const authUid = auth.etat === 'connectee' && !auth.admin ? auth.uid : null
  const donsDoc = acces.etat === 'membre' ? acces.donsDoc : null
  useEffect(() => {
    if (!authUid) {
      void declare(null)
      return
    }
    if (!tout && (!donsDoc || acces.etat !== 'membre')) {
      void declare(null)
      return
    }
    // Le super-utilisateur n'a pas besoin d'un rang publié : les règles le reconnaissent
    // à son UID. Le champ reste au format attendu.
    void declare({ authUid, uid, dons: donsDoc ?? 'super_0000_00' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUid, tout, donsDoc, uid])

  const valeur = useMemo(
    () => ({ acces, motDePasse, admin, tout, deroge }),
    [acces, motDePasse, admin, tout, deroge],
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
      ? 'Refusé par les règles Firestore : seuls les R4/R5 de l’alliance (ou le mot de passe) tiennent cette liste. Si tu es R4/R5, les règles ne sont peut-être pas encore déployées.'
      : `Échec de l’enregistrement (${code || String(e)}).`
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
        aria-label="Ton UID de joueur"
        maxLength={UID_LONGUEUR}
        placeholder={`${UID_LONGUEUR} chiffres`}
        value={saisie}
        onChange={(e) => setSaisie(e.target.value.replace(/\D/g, '').slice(0, UID_LONGUEUR))}
      />
      <button
        type="submit"
        className="bouton primaire"
        disabled={!uidValide(saisie) || saisie === uid}
      >
        Valider
      </button>
      {uid && (
        <button type="button" className="bouton" onClick={efface}>
          Oublier mon UID
        </button>
      )}
      <span className="tertiaire" style={{ fontSize: 11.5 }}>
        {saisie.length}/{UID_LONGUEUR} chiffres
      </span>
    </form>
  )
}

export function PorteAlliance({ children }: { children: ReactNode }) {
  const { acces, tout } = useAcces()
  if (acces.etat === 'membre' || tout) return <>{children}</>
  if (acces.etat === 'chargement') return <Chargement quoi="Recherche de ton alliance…" />

  const phrase =
    acces.etat === 'sans-uid'
      ? 'Ajoute ton UID de joueur pour accéder aux données de ton alliance. Par défaut, le site n’ouvre aucune alliance.'
      : acces.etat === 'invalide'
        ? `L’UID mémorisé (« ${acces.uid} ») n’a pas ${UID_LONGUEUR} chiffres : corrige-le.`
        : `L’UID ${acces.uid} ne figure dans aucun relevé publié (dons ou VS). Vérifie-le — ou, s’il est juste, ton alliance n’a pas encore de bot qui publie.`

  return (
    <>
      <EnteteVue
        titre="Accès à ton alliance"
        quoi="Le site montre les données d’une seule alliance : la tienne, retrouvée à partir de ton UID de joueur."
      />
      <section className="carte porte">
        <h2 className="carte-titre">Ton UID de joueur</h2>
        <p className="aide">{phrase}</p>
        <SaisieUid autoFocus />
        <p className="aide">
          Ton UID se lit en jeu sur ton profil (icône de copie à côté de l’ID). Il est mémorisé
          dans ce navigateur seulement.
        </p>
      </section>
    </>
  )
}

/** « Ton UID » — la carte des Réglages pour qui n'administre pas : changer ou oublier l'UID. */
export function CarteUid() {
  const { acces } = useAcces()
  return (
    <>
      <EnteteVue titre="Réglages" quoi="Ton UID de joueur : c’est lui qui ouvre ton alliance sur le site." />
      <section className="carte porte">
        <h2 className="carte-titre">Ton UID</h2>
        <SaisieUid />
        <p className="aide">
          {acces.etat === 'membre'
            ? `Alliance ouverte : ${acces.alliance || acces.tag || acces.cle} · ${libelleRang(acces.rang)}.`
            : 'Mémorisé dans ce navigateur seulement.'}
        </p>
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
        aria-label="Mot de passe d’administration"
        placeholder="Mot de passe"
        value={mdp}
        onChange={(e) => {
          setMdp(e.target.value)
          setErreur(null)
        }}
      />
      <button type="submit" className="bouton primaire" disabled={occupe || !mdp}>
        {occupe ? 'Vérification…' : 'Déverrouiller'}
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
      ? `Ton rang dans ${acces.alliance || acces.tag || 'ton alliance'} : ${libelleRang(acces.rang)}.`
      : 'Aucun UID de joueur n’est mémorisé.'

  return (
    <>
      {pleinePage && (
        <EnteteVue titre="Administration" quoi="Cette page est réservée aux R4 et R5 de l’alliance." />
      )}
      <section className="carte porte">
        <h2 className="carte-titre">🔒 Réservé à l’administration</h2>
        <p className="aide">
          Réservé aux <strong>R4 et R5</strong> de l’alliance : {quoi}. {rang}
          {acces.etat === 'membre' && acces.rang === 0 &&
            ' Le rang se lit dans les dons publiés par l’application : il apparaîtra à la prochaine synchro.'}
          {acces.etat === 'membre' &&
            acces.rang > 0 &&
            acces.rang < 4 &&
            ' Un R4 ou R5 peut t’ouvrir l’accès depuis les Réglages (dérogation).'}
        </p>
        <p className="aide">Ou, avec le mot de passe d’administration :</p>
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
    ? 'super-utilisateur · toutes les alliances'
    : acces.etat === 'membre'
      ? `${acces.nomJoueur || '····' + acces.uid.slice(-4)} · ${libelleRang(acces.rang)}`
      : 'aucune alliance'
  return (
    <span
      className="badge-acces tertiaire"
      title={
        motDePasse
          ? `Administration déverrouillée par mot de passe (${emailAdmin()}).`
          : admin
            ? 'Administration ouverte : R4/R5 de l’alliance.'
            : 'Lecture seule : l’administration est réservée aux R4 et R5.'
      }
    >
      {qui}
      {admin && <span style={{ color: 'var(--acc)' }}> · admin</span>}
      {deroge && !estR4R5(acces) && <span className="tertiaire"> (dérogation)</span>}
      {motDePasse && (
        <button
          type="button"
          className="lien-bouton"
          onClick={() => void reverrouille()}
          title="Repasser en lecture seule (le mot de passe sera redemandé)."
        >
          verrouiller
        </button>
      )}
    </span>
  )
}

/** Réservé au super-utilisateur : rien ne s'affiche pour les autres (journal, source, identification). */
export function SuperSeulement({ children }: { children: ReactNode }) {
  return useAcces().tout ? <>{children}</> : null
}
