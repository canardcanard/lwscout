/**
 * LES RÉGLAGES, DANS LA REFONTE (2026-12-20) — ce qui se règle, rangé par ce qu'on veut faire :
 *
 *   • **Ton UID** — ouvert à tous, c'est lui qui ouvre l'alliance (et le seul moyen de la
 *     changer depuis un téléphone) ;
 *   • **Langue** — une puce par langue, « Automatique » en tête ;
 *   • **Accès** — qui tu es pour le site, et le mot de passe d'administration ;
 *   • **Dérogations** — R4/R5 seulement (la carte se cache d'elle-même pour les autres) ;
 *   • **Source**, **identification** et **journal** — super-utilisateur seulement.
 *
 * Les règles d'avant ne bougent pas : un UID invalide n'est jamais mémorisé (clavier guidé,
 * 16 chiffres), et un UID saisi identifie, il ne signe rien (CANA-52).
 */

import { useState } from 'react'
import { SuperSeulement, useAcces } from '../acces/Acces'
import { CarteDerogations } from '../acces/CarteDerogations'
import { libelleRang, estR4R5 } from '../data/acces'
import { deverrouille, emailAdmin, reverrouille, useAuth } from '../data/auth'
import { useSourceActive } from '../data'
import { firebaseConfigure, projetFirebase } from '../data/firebase'
import { LANGUES, estLangue, infoLangue, choisisLangue, t } from '../i18n'
import { origineDit, useLangue } from '../i18n/Langue'
import { UID_LONGUEUR, UIDS_SUP_MAX, uidValide, useUid, useUidsSup } from '../reglages/uid'
import { ZoneLog } from '../ui/ZoneLog'
import { CarteIdentification } from '../vues/VueReglages'
import { Alerte, Carte, IconeBase, IconeCadenas, IconeCible, IconeGlobe, IconeId } from './briques'
import './refonte.css'

export function PageReglages() {
  return (
    <div className="rf">
      <div className="rf-grille">
        <CarteUidR />
        <CarteAccesR />
        <CarteLangueR />
        <CarteDerogations />
        <SuperSeulement>
          <CarteSourceR />
        </SuperSeulement>
        <SuperSeulement>
          <Carte large titre="Identification sur la carte" sous="Super-utilisateur · outil hérité, le scan est coupé côté APK" icone={<IconeCible />}>
            <div className="rf-herite">
              <CarteIdentification />
            </div>
          </Carte>
        </SuperSeulement>
      </div>
      <SuperSeulement>
        <ZoneLog />
      </SuperSeulement>
    </div>
  )
}

// ──────────────────────────────────────────────────────────────── ton UID

/**
 * « TON UID » — UNE seule liste (demande d'Anthony du 2026-12-20 : « un seul input qui
 * ajoute ») : chaque UID ajouté ouvre son alliance, avec ses droits ; ensemble, ils font la
 * vue combinée. Le premier de la liste reste, en coulisse, l'UID principal (langue, carte
 * Accès) ; le retirer fait monter le suivant.
 */
function CarteUidR() {
  const { uid, memorise, efface } = useUid()
  const { uids: sup, ajoute, retire } = useUidsSup()
  const { acces, comptes } = useAcces()
  const [saisie, setSaisie] = useState('')
  const liste = uid ? [uid, ...sup.filter((u) => u !== uid)] : sup
  const valide = uidValide(saisie)
  const deja = liste.includes(saisie)
  const plein = liste.length >= UIDS_SUP_MAX + 1
  const part = Math.min(1, saisie.length / UID_LONGUEUR)

  const ajouteUid = () => {
    if (!valide || deja || plein) return
    const ok = uid ? ajoute(saisie) : memorise(saisie)
    if (ok) setSaisie('')
  }
  const retireUid = (u: string) => {
    if (u !== uid) return retire(u)
    // L'UID principal part : le suivant prend sa place.
    const suivant = sup.find((x) => x !== uid)
    if (suivant) {
      memorise(suivant)
      retire(suivant)
    } else efface()
  }
  const etatDe = (u: string): { ton: string; texte: string } => {
    const c = comptes.find((a) => a.etat === 'membre' && a.uid === u)
    if (c && c.etat === 'membre')
      return {
        ton: 'vert',
        texte: `${c.nomJoueur ? c.nomJoueur + ' · ' : ''}${c.alliance || c.tag || c.cle} · ${libelleRang(c.rang)}`,
      }
    if (acces.etat === 'chargement') return { ton: '', texte: t('acces.recherche') }
    return { ton: 'ambre', texte: 'Absent des relevés publiés : aucune alliance ouverte.' }
  }

  return (
    <Carte titre={t('acces.ton-uid-court')} sous="Tes UID de joueur : chacun ouvre son alliance sur le site." icone={<IconeId />}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          ajouteUid()
        }}
      >
        <div className="rf-rangee">
          <input
            className="rf-champ"
            inputMode="numeric"
            autoComplete="off"
            aria-label="Ajouter un UID"
            maxLength={UID_LONGUEUR}
            placeholder={t('acces.n-chiffres', { n: UID_LONGUEUR })}
            value={saisie}
            onChange={(e) => setSaisie(e.target.value.replace(/\D/g, '').slice(0, UID_LONGUEUR))}
          />
          <button type="submit" className="savebtn" disabled={!valide || deja || plein}>
            Ajouter
          </button>
        </div>
        <div className="rf-jauge" aria-hidden="true">
          <span style={{ width: `${part * 100}%`, background: valide ? 'var(--ac)' : 'var(--am)' }} />
        </div>
        <div className="rf-compte">
          <span className={valide && !deja ? 'rf-ok' : undefined}>
            {deja && saisie
              ? 'Cet UID est déjà dans la liste.'
              : plein
                ? `${UIDS_SUP_MAX + 1} UID au plus.`
                : t('acces.compte-chiffres', { n: saisie.length, max: UID_LONGUEUR })}
          </span>
        </div>
      </form>

      {liste.length > 0 ? (
        <div className="rf-uids" style={{ marginTop: 14 }}>
          {liste.map((u) => {
            const e = etatDe(u)
            return (
              <div key={u} className="rf-uid-ligne">
                <span className={`rf-pastille ${e.ton}`} />
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span className="rf-uid-num">{u}</span>
                  <span className="rf-membre-sous" dir="auto">
                    {e.texte}
                  </span>
                </span>
                <button type="button" className="rf-retire" aria-label={`Retirer l’UID ${u}`} title="Retirer" onClick={() => retireUid(u)}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="rf-etat" style={{ marginTop: 14 }}>
          <span className="rf-pastille ambre" />
          <span style={{ fontSize: 14, lineHeight: 1.45 }}>{t('acces.sans-uid')}</span>
        </div>
      )}

      <p className="rf-aide">
        Plusieurs UID donnent une vue combinée : chacun ouvre son alliance, avec ses droits
        (administration s’il y est R4/R5 ou en dérogation).
      </p>
      <p className="rf-aide">{t('acces.ou-lire-uid')}</p>
    </Carte>
  )
}

// ──────────────────────────────────────────────────────────────── l'accès

function CarteAccesR() {
  const { acces, motDePasse, admin, tout, deroge, invitees } = useAcces()
  const [mdp, setMdp] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)
  const [occupe, setOccupe] = useState(false)

  const qui = tout
    ? t('acces.super')
    : acces.etat === 'membre'
      ? `${acces.nomJoueur || '····' + acces.uid.slice(-4)} · ${libelleRang(acces.rang)}`
      : t('acces.aucune-alliance')
  const role = motDePasse
    ? t('acces.badge-mdp', { email: emailAdmin() })
    : admin
      ? deroge && !estR4R5(acces)
        ? `${t('acces.badge-admin')} (${t('acces.derogation')})`
        : t('acces.badge-admin')
      : t('acces.badge-lecture')

  return (
    <Carte titre="Accès" sous="Ce que le site te laisse faire" icone={<IconeCadenas />}>
      <div className="rf-etat">
        <span className={`rf-pastille ${admin ? 'vert' : ''}`} />
        <div style={{ minWidth: 0 }}>
          <strong style={{ display: 'block', fontSize: 15 }} dir="auto">
            {qui}
          </strong>
          <span style={{ fontSize: 13, color: 'var(--mu)' }}>{role}</span>
          {invitees.length > 0 && (
            <span style={{ display: 'block', fontSize: 13, color: 'var(--mu)' }}>
              Dérogation sur {invitees.map((i) => i.libelle).join(', ')}
            </span>
          )}
        </div>
      </div>

      {motDePasse ? (
        <div className="rf-rangee" style={{ marginTop: 14 }}>
          <button type="button" className="rf-bouton" title={t('acces.verrouiller-titre')} onClick={() => void reverrouille()}>
            {t('acces.verrouiller')}
          </button>
          <span style={{ fontSize: 13, color: 'var(--mu)' }}>{t('acces.verrouiller-titre')}</span>
        </div>
      ) : !admin ? (
        <form
          style={{ marginTop: 14 }}
          onSubmit={async (e) => {
            e.preventDefault()
            setOccupe(true)
            const err = await deverrouille(mdp)
            setOccupe(false)
            setErreur(err)
            if (!err) setMdp('')
          }}
        >
          <p className="rf-aide" style={{ marginTop: 0, marginBottom: 10 }}>
            {acces.etat === 'membre' && acces.rang > 0 && acces.rang < 4 && `${t('acces.derogation-possible')} `}
            {t('acces.ou-mdp')}
          </p>
          <div className="rf-rangee">
            <input
              className="rf-champ texte"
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
            <button type="submit" className="savebtn" disabled={occupe || !mdp}>
              {occupe && <span className="spin" />}
              {occupe ? t('acces.verification') : t('acces.deverrouiller')}
            </button>
          </div>
          {erreur && <p className="rf-aide rf-ko">{erreur}</p>}
        </form>
      ) : null}
    </Carte>
  )
}

// ──────────────────────────────────────────────────────────────── la langue

function CarteLangueR() {
  const { origine, pays, manuel, choisis } = useLangue()
  const auto = choisisLangue({
    manuel: null,
    pays,
    navigateur: typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : null,
  })
  return (
    <Carte titre={t('langue.titre')} sous={origineDit(manuel ? 'manuel' : origine, pays)} icone={<IconeGlobe />}>
      <div className="rf-langues" role="radiogroup" aria-label={t('langue.titre')}>
        <button type="button" role="radio" aria-checked={manuel === null} className={`rf-langue${manuel === null ? ' on' : ''}`} onClick={() => choisis(null)}>
          <span className="rf-drapeau">{infoLangue(auto.langue).drapeau}</span>
          {t('langue.auto-court')}
        </button>
        {LANGUES.map((l) => (
          <button
            key={l.code}
            type="button"
            role="radio"
            aria-checked={manuel === l.code}
            className={`rf-langue${manuel === l.code ? ' on' : ''}`}
            onClick={() => choisis(estLangue(l.code) ? l.code : null)}
          >
            <span className="rf-drapeau">{l.drapeau}</span>
            {l.nom}
          </button>
        ))}
      </div>
    </Carte>
  )
}

// ──────────────────────────────────────────────────────────────── la source (super)

function CarteSourceR() {
  const source = useSourceActive()
  const configure = firebaseConfigure()
  const projet = projetFirebase()
  const auth = useAuth()

  return (
    <Carte titre="Source de données" sous="Super-utilisateur" icone={<IconeBase />}>
      <div className="rf-etat">
        <span className={`rf-pastille ${configure ? 'vert' : ''}`} />
        <div style={{ minWidth: 0 }}>
          <strong style={{ display: 'block', fontSize: 15 }}>
            {configure ? `Firestore · ${projet}` : 'Aucune configuration Firebase'}
          </strong>
          <span style={{ fontSize: 13, color: 'var(--mu)' }}>
            source : <span className="mono">{source.nom}</span> · lecture en direct
          </span>
        </div>
      </div>
      {!configure ? (
        <div style={{ marginTop: 12 }}>
          <Alerte ton="ambre">
            Les variables <code>VITE_FIREBASE_*</code> ne sont pas définies dans ce build : les écrans restent vides et le
            disent. Copie <code>.env.example</code> en <code>.env.local</code> et relance.
          </Alerte>
        </div>
      ) : auth.etat === 'echec' ? (
        <div style={{ marginTop: 12, whiteSpace: 'pre-line' }}>
          <Alerte ton="rouge">
            <strong>Connexion anonyme refusée.</strong>
            {'\n'}
            {auth.message}
          </Alerte>
        </div>
      ) : (
        <p className="rf-aide">
          {auth.etat === 'connectee' ? (
            <>
              Connecté en anonyme — uid Firebase Auth <span className="mono">{auth.uid}</span>. Ce n’est pas ton UID de jeu.
            </>
          ) : (
            'Connexion anonyme en cours…'
          )}
        </p>
      )}
      <p className="rf-aide">{source.provenance}</p>
    </Carte>
  )
}
