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
import { doc, serverTimestamp, setDoc } from 'firebase/firestore'
import {
  accesDe,
  estR4R5,
  estSuperUtilisateur,
  libelleRang,
  peutAdministrer,
  type Acces,
} from '../data/acces'
import { deverrouille, estAdminMotDePasse, reverrouille, useAuth, emailAdmin } from '../data/auth'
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
}

const Contexte = createContext<ContexteAcces>({
  acces: { etat: 'sans-uid' },
  motDePasse: false,
  admin: false,
  tout: false,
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
  const admin = peutAdministrer(acces, motDePasse)
  const tout = estSuperUtilisateur(uid)

  // La déclaration pour les règles : seulement un R4/R5 en session anonyme, une fois par
  // couple (session, uid, document).
  const authUid = auth.etat === 'connectee' && !auth.admin ? auth.uid : null
  const donsDoc = acces.etat === 'membre' ? acces.donsDoc : null
  const r4r5 = estR4R5(acces) || tout
  useEffect(() => {
    if (!authUid || !r4r5) return
    if (!tout && (!donsDoc || acces.etat !== 'membre')) return
    setDoc(doc(firestore(), 'acces', authUid), {
      uid,
      // Le super-utilisateur n'a pas besoin d'un rang publié : les règles le reconnaissent
      // à son UID. Le champ reste au format attendu.
      dons: donsDoc ?? 'super_0000_00',
      at: serverTimestamp(),
    }).catch(() => {
      /* règles pas encore déployées : l'écriture du train le dira, elle */
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUid, r4r5, donsDoc, uid])

  const valeur = useMemo(
    () => ({ acces, motDePasse, admin, tout }),
    [acces, motDePasse, admin, tout],
  )
  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>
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
        </p>
        <p className="aide">Ou, avec le mot de passe d’administration :</p>
        <FormulaireMotDePasse />
      </section>
    </>
  )
}

/** Le rappel en haut de page : qui on est, et le bouton pour reverrouiller. */
export function BadgeAcces() {
  const { acces, motDePasse, admin, tout } = useAcces()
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
