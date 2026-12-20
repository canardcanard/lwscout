/**
 * LA LANGUE, CÔTÉ ÉCRAN — le fournisseur, le menu de l'en-tête, et le choix des Réglages.
 *
 * ── D'OÙ VIENT LE DRAPEAU ───────────────────────────────────────────────────────────
 *
 * Le jeu envoie le drapeau d'un joueur (`country` / `countryflag`, code ISO « FR », « US »,
 * « TW »…) dans les points de carte. Les documents publiés par l'application (`dons`, `vs`,
 * `puissance`) ne le portent pas ; `players/{uid}` le porte, pour tout joueur qu'un relevé
 * de carte a vu. On le lit UNE fois par UID — une lecture de document, aucun abonnement —
 * et on le garde dans ce navigateur : le prochain chargement n'attend pas Firestore.
 *
 * Pas de drapeau connu → la langue du navigateur → l'anglais (`langues.ts`).
 *
 * ── LE CHOIX MANUEL GAGNE TOUJOURS ──────────────────────────────────────────────────
 *
 * Il est gardé dans ce navigateur (`lwscout.langue`). « Automatique » l'efface.
 */

import { Fragment, createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { doc, getDoc } from 'firebase/firestore'
import { assureConnexion } from '../data/auth'
import { firebaseConfigure, firestore } from '../data/firebase'
import { uidValide, useUid } from '../reglages/uid'
import {
  LANGUES,
  choisisLangue,
  emojiDrapeau,
  estLangue,
  fixeLangueCourante,
  infoLangue,
  t,
  type Langue,
  type OrigineLangue,
} from '.'

const CLE_LANGUE = 'lwscout.langue'
const CLE_PAYS = (uid: string) => `lwscout.pays.${uid}`

function lis(cle: string): string | null {
  try {
    return window.localStorage.getItem(cle)
  } catch {
    return null
  }
}

function ecris(cle: string, v: string | null): void {
  try {
    if (v === null) window.localStorage.removeItem(cle)
    else window.localStorage.setItem(cle, v)
  } catch {
    /* stockage refusé : le choix vaut pour la visite */
  }
}

interface ContexteLangue {
  langue: Langue
  origine: OrigineLangue
  /** Le drapeau du joueur, s'il est connu (« FR »). */
  pays: string | null
  /** Le choix manuel, `null` = automatique. */
  manuel: Langue | null
  choisis: (l: Langue | null) => void
}

const Contexte = createContext<ContexteLangue>({
  langue: 'fr',
  origine: 'defaut',
  pays: null,
  manuel: null,
  choisis: () => {},
})

export const useLangue = (): ContexteLangue => useContext(Contexte)

/**
 * Le drapeau de l'UID : celui gardé dans ce navigateur, puis `players/{uid}.country`.
 * `''` gardé = « cherché, pas de drapeau » : on ne relit pas à chaque visite.
 */
function usePays(uid: string): string | null {
  const [pays, setPays] = useState<string | null>(() => (uid ? lis(CLE_PAYS(uid)) || null : null))

  useEffect(() => {
    if (!uidValide(uid)) {
      setPays(null)
      return
    }
    const garde = lis(CLE_PAYS(uid))
    setPays(garde || null)
    if (garde !== null || !firebaseConfigure()) return
    let fini = false
    assureConnexion()
      .then(() => getDoc(doc(firestore(), 'players', uid)))
      .then((snap) => {
        const c = snap.exists() ? snap.data().country : null
        const p = typeof c === 'string' && /^[A-Za-z]{2}$/.test(c.trim()) ? c.trim().toUpperCase() : ''
        ecris(CLE_PAYS(uid), p)
        if (!fini) setPays(p || null)
      })
      .catch(() => {
        /* lecture refusée ou réseau : pas de drapeau, on retentera à la prochaine visite */
      })
    return () => {
      fini = true
    }
  }, [uid])

  return pays
}

export function FournisseurLangue({ children }: { children: ReactNode }) {
  const { uid } = useUid()
  const pays = usePays(uid)
  const [manuel, setManuel] = useState<Langue | null>(() => {
    const v = lis(CLE_LANGUE)
    return estLangue(v) ? v : null
  })

  const { langue, origine } = choisisLangue({
    manuel,
    pays,
    navigateur: typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : null,
  })
  // AVANT de peindre les enfants : leurs `t()` lisent la langue courante.
  fixeLangueCourante(langue)

  const valeur = useMemo<ContexteLangue>(
    () => ({
      langue,
      origine,
      pays,
      manuel,
      choisis: (l) => {
        ecris(CLE_LANGUE, l)
        setManuel(l)
      },
    }),
    [langue, origine, pays, manuel],
  )

  return (
    <Contexte.Provider value={valeur}>
      {/* La clé remonte tout l'arbre au changement de langue : aucun texte ne reste dans
          l'ancienne. Un changement de langue est rare ; perdre un sous-onglet ouvert est le
          prix d'une traduction sans trou. */}
      <Fragment key={langue}>{children}</Fragment>
    </Contexte.Provider>
  )
}

/** D'où vient la langue automatique, en une phrase. */
export function origineDit(origine: OrigineLangue, pays: string | null): string {
  switch (origine) {
    case 'drapeau':
      return t('langue.origine-drapeau', { drapeau: `${emojiDrapeau(pays)} ${pays ?? ''}`.trim() })
    case 'navigateur':
      return t('langue.origine-navigateur')
    case 'manuel':
      return t('langue.origine-manuel')
    default:
      return t('langue.origine-defaut')
  }
}

/** Le menu compact de l'en-tête : drapeau + code, « Automatique » en tête. */
export function MenuLangue() {
  const { origine, pays, manuel, choisis } = useLangue()
  const auto = choisisLangue({
    manuel: null,
    pays,
    navigateur: typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : null,
  })
  return (
    <select
      className="menu-langue"
      value={manuel ?? ''}
      aria-label={t('langue.titre')}
      title={`${t('langue.titre')} — ${origineDit(origine, pays)}`}
      onChange={(e) => choisis(estLangue(e.target.value) ? e.target.value : null)}
    >
      <option value="">
        {infoLangue(auto.langue).drapeau} {t('langue.auto-court')}
      </option>
      {LANGUES.map((l) => (
        <option key={l.code} value={l.code}>
          {l.drapeau} {l.nom}
        </option>
      ))}
    </select>
  )
}

/** Le choix détaillé, dans la carte « Réglages » : dit d'où vient la langue automatique. */
export function ChoixLangue() {
  const { origine, pays, manuel, choisis } = useLangue()
  return (
    <>
      <div className="rangee">
        <select
          value={manuel ?? ''}
          aria-label={t('langue.titre')}
          onChange={(e) => choisis(estLangue(e.target.value) ? e.target.value : null)}
        >
          <option value="">{t('langue.auto')}</option>
          {LANGUES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.drapeau} {l.nom}
            </option>
          ))}
        </select>
      </div>
      <p className="aide">{origineDit(manuel ? 'manuel' : origine, pays)}</p>
    </>
  )
}
