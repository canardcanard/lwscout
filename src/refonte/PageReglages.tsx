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

import { useEffect, useState } from 'react'
import { SuperSeulement, useAcces } from '../acces/Acces'
import { CarteDerogations } from '../acces/CarteDerogations'
import { libelleRang, estR4R5 } from '../data/acces'
import { deverrouille, emailAdmin, reverrouille, useAuth } from '../data/auth'
import { useSourceActive } from '../data'
import { firebaseConfigure, projetFirebase } from '../data/firebase'
import { LANGUES, estLangue, infoLangue, choisisLangue, t } from '../i18n'
import { origineDit, useLangue } from '../i18n/Langue'
import { UID_LONGUEUR, uidValide, useUid } from '../reglages/uid'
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

function CarteUidR() {
  const { uid, memorise, efface } = useUid()
  const { acces } = useAcces()
  const [saisie, setSaisie] = useState(uid)
  useEffect(() => setSaisie(uid), [uid])
  const valide = uidValide(saisie)
  const part = Math.min(1, saisie.length / UID_LONGUEUR)

  const etat =
    acces.etat === 'membre'
      ? { ton: 'vert', texte: t('acces.alliance-ouverte', { alliance: acces.alliance || acces.tag || acces.cle, rang: libelleRang(acces.rang) }) }
      : acces.etat === 'chargement'
        ? { ton: '', texte: t('acces.recherche') }
        : acces.etat === 'sans-uid'
          ? { ton: 'ambre', texte: t('acces.sans-uid') }
          : acces.etat === 'invalide'
            ? { ton: 'rouge', texte: t('acces.invalide', { uid: acces.uid, n: UID_LONGUEUR }) }
            : { ton: 'ambre', texte: t('acces.introuvable', { uid: acces.uid }) }

  return (
    <Carte titre={t('acces.ton-uid-court')} sous={t('acces.carte-quoi')} icone={<IconeId />}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (valide) memorise(saisie)
        }}
      >
        <div className="rf-rangee">
          <input
            className="rf-champ"
            inputMode="numeric"
            autoComplete="off"
            aria-label={t('acces.ton-uid')}
            maxLength={UID_LONGUEUR}
            placeholder={t('acces.n-chiffres', { n: UID_LONGUEUR })}
            value={saisie}
            onChange={(e) => setSaisie(e.target.value.replace(/\D/g, '').slice(0, UID_LONGUEUR))}
          />
          <button type="submit" className="savebtn" disabled={!valide || saisie === uid}>
            {t('acces.valider')}
          </button>
        </div>
        <div className="rf-jauge" aria-hidden="true">
          <span style={{ width: `${part * 100}%`, background: valide ? 'var(--ac)' : 'var(--am)' }} />
        </div>
        <div className="rf-compte">
          <span className={valide ? 'rf-ok' : undefined}>{t('acces.compte-chiffres', { n: saisie.length, max: UID_LONGUEUR })}</span>
        </div>
      </form>

      <div className="rf-etat" style={{ marginTop: 14 }}>
        <span className={`rf-pastille ${etat.ton}`} />
        <span style={{ fontSize: 14, lineHeight: 1.45 }}>{etat.texte}</span>
      </div>

      <div className="rf-rangee" style={{ marginTop: 12, justifyContent: 'space-between' }}>
        <span style={{ fontSize: 13, color: 'var(--mu)' }}>{t('acces.memorise-ici')}</span>
        {uid && (
          <button type="button" className="rf-bouton" onClick={efface}>
            {t('acces.oublier')}
          </button>
        )}
      </div>
      <p className="rf-aide">{t('acces.ou-lire-uid')}</p>
    </Carte>
  )
}

// ──────────────────────────────────────────────────────────────── l'accès

function CarteAccesR() {
  const { acces, motDePasse, admin, tout, deroge } = useAcces()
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
