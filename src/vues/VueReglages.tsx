/**
 * VUE 6 — RÉGLAGES. Ton UID, et ce que le bot pourrait en faire.
 *
 * ── LE SCÉNARIO, TEL QUE CANARD L'A POSÉ ────────────────────────────────────────────
 *
 * « En fonction de cet UID le bot fera une recherche sur la map, il va déterminer son
 * alliance, on va mettre un indicateur comme quoi les messages partiront ou non via le bot
 * dans le tchat alliance (si le bot est présent dans l'alliance de l'utilisateur). »
 *
 * En v1, le « scan de la carte » est simulé : l'uid est rapproché des fixtures, et la
 * requête qui SERAIT forgée part au journal. Trois résultats possibles, et trois seulement :
 *   🟢 un bot est dans ton alliance → les partages alliance arrivent dans TON tchat ;
 *   ⚪ aucun bot dans ton alliance → ils partent dans le tchat du bot, pas le tien ;
 *   ∅  uid non trouvé au dernier scan → on le DIT, on n'invente pas d'indicateur.
 *
 * ── L'INDICATEUR NE S'AFFICHE PAS AVANT LE SCAN ─────────────────────────────────────
 *
 * Il tient à une mesure, pas à une saisie. Tant que le scan n'a pas été lancé — et tant
 * qu'on a changé d'uid ou de royaume depuis — il n'y a rien à montrer. Un indicateur qui
 * apparaît à la frappe laisserait croire que le site sait déjà ce que seul un relevé peut
 * dire.
 *
 * ── CET UID IDENTIFIE ET CIBLE ; IL NE SIGNE PAS ────────────────────────────────────
 *
 * Il sert à se retrouver sur la carte et à recevoir un privé. L'expéditeur d'un message
 * reste le compte de la connexion du bot, auto-détecté. Un uid saisi est une déclaration ;
 * une signature exige une constatation (CANA-52).
 */

import { useState } from 'react'
import { duree, nombre, position } from '../data/format'
import { useBots, useHorloge, useJoueurs } from '../data/hooks'
import { useModeSource } from '../data'
import { useBilanLot, useResultatJoueurs } from '../moteur/file'
import { journalise } from '../moteur/journal'
import { coutLisible, estRefus, requeteIdentification, ROYAUME_DEFAUT } from '../moteur/requetes'
import { indicateurAlliance, royaumeDOrigine, useUid } from '../reglages/uid'
import { Pilule, Vide } from '../ui/Briques'
import { LanceurTache } from '../ui/LanceurTache'
import { EchecDeLot, SuiviFile } from '../ui/SuiviFile'

/** Le nom de cette vue, tel que le journal et le suivi de file la nomment. */
const VUE = 'Réglages'

export { PageReglages as VueReglages } from '../refonte/PageReglages'

/**
 * L'IDENTIFICATION SUR LA CARTE — réservée au super-utilisateur, gardée telle quelle depuis
 * la refonte des Réglages (2026-12-20) : elle lance une tâche `search`, donc un scan, et
 * le scan est coupé côté APK (CANA-88). Elle reste pour mémoire, dans son habit d'origine.
 */
export function CarteIdentification() {
  const mode = useModeSource()
  const maintenant = useHorloge(5000)
  const joueurs = useJoueurs()
  const bots = useBots()
  const { uid } = useUid()

  /** Le royaume tapé à la main. Vide = on retombe sur le candidat déduit de l'UID. */
  const [royaumeSaisi, setRoyaumeSaisi] = useState('')
  /** L'empreinte du scan simulé : `uid@royaume`. Différente de l'actuelle = plus d'indicateur. */
  const [scanne, setScanne] = useState<string | null>(null)

  const live = mode === 'firestore'
  const origine = royaumeDOrigine(uid)
  const royaume = Number(royaumeSaisi) || origine || ROYAUME_DEFAUT

  const { lot, joueurs: resultatScan } = useResultatJoueurs(VUE)
  const bilan = useBilanLot(VUE)
  const releve = resultatScan ?? joueurs.donnees

  const empreinte = `${uid}@${royaume}`
  const indicateur = indicateurAlliance(uid, royaume, releve, bots.donnees, maintenant)

  const lanceScan = () => {
    const forge = requeteIdentification(uid, royaume)
    if (estRefus(forge)) return
    journalise({
      vue: 'Réglages',
      geste: `identification UID ${uid} sur le royaume ${royaume}`,
      lignes: forge.lignes,
      cout: coutLisible(forge.cout),
      notes: forge.horsContrat,
    })
    setScanne(empreinte)
  }

  const royaumeScanne = lot?.taches[0]?.demande.params.server
  const scanAJour = live ? resultatScan !== null && royaumeScanne === royaume : scanne === empreinte

  return (
    // Posé dans la carte « Identification sur la carte » des Réglages (refonte) : elle porte le
    // titre, ce bloc n'en remet pas un second.
    <div className="rf-ident">
      {!uid ? (
        <Vide
          titre="Aucun UID mémorisé"
          quoi={
            'Sans UID, le bot n’a rien à chercher sur la carte, et l’alliance ne se devine pas.\n' +
            'Enregistre-le à gauche : rien ne part du site pour autant.'
          }
        />
      ) : (
        <>
          <div className="rf-ident-champ">
            <label className="rf-label" htmlFor="r-roy">
              Royaume à scanner
            </label>
            <input
              id="r-roy"
              className="rf-champ"
              inputMode="numeric"
              value={royaumeSaisi}
              placeholder={String(origine ?? ROYAUME_DEFAUT)}
              onChange={(e) => {
                setRoyaumeSaisi(e.target.value.replace(/\D/g, '').slice(0, 5))
                setScanne(null)
              }}
            />
            <span className="rf-ident-aide">
              {royaumeSaisi === ''
                ? origine
                  ? `vide = ${origine}, le royaume d’origine de ton UID`
                  : `vide = ${ROYAUME_DEFAUT}, le royaume par défaut du daemon`
                : royaume === origine
                  ? `${royaume} — royaume d’origine de ton UID`
                  : `le scan portera sur le royaume ${royaume}`}
            </span>
          </div>

          <div className="rf-rangee" style={{ marginTop: 16 }}>
            {live ? (
              // AUCUN ENDPOINT NE CHERCHE PAR UID : la tâche est un RECENSEMENT du
              // royaume (`search server=N`), et l'uid est rapproché à l'écran sur les
              // lignes rendues. C'est plus cher qu'un filtre serveur, et c'est écrit
              // dans le récapitulatif plutôt que maquillé.
              <LanceurTache
                vue={VUE}
                verbe="search"
                forge={requeteIdentification(uid, royaume)}
                libelle="Lancer le scan"
              />
            ) : (
              <button type="button" className="savebtn" onClick={lanceScan}>
                Lancer le scan (simulation)
              </button>
            )}
            {scanAJour && !live && (
              <span className="pilule ambre sans-point">simulation</span>
            )}
          </div>

          <SuiviFile vue={VUE} sinon="le relevé courant" />

          {bilan?.rienScanne ? (
            // « PAS ENCORE TOURNÉ » ET « A RATÉ » NE SONT PAS LA MÊME CHOSE (CANA-71) :
            // le premier appelle un clic, le second appelle une correction.
            <EchecDeLot bilan={bilan} quoi="Le scan d’identification" sinon="le relevé courant" />
          ) : !scanAJour ? (
            <p className="rf-aide">
              Aucun indicateur tant que le scan n’a pas tourné. Il tient à une mesure, pas
              à une saisie — et changer d’UID ou de royaume le remet à zéro.
              {live && royaumeScanne !== undefined && royaumeScanne !== royaume && (
                <>
                  {' '}
                  Le dernier scan portait sur le royaume{' '}
                  <strong>{String(royaumeScanne)}</strong>, pas sur {royaume}.
                </>
              )}
            </p>
          ) : (
            <IndicateurAlliance indicateur={indicateur} />
          )}
        </>
      )}
    </div>
  )
}

function IndicateurAlliance({
  indicateur,
}: {
  indicateur: ReturnType<typeof indicateurAlliance>
}) {
  if (indicateur.etat === 'vide' || indicateur.etat === 'invalide') return null

  if (indicateur.etat === 'introuvable') {
    return (
      <div className="indicateur neutre">
        <div className="indicateur-tete">
          <span aria-hidden>∅</span> Non trouvé au dernier scan
        </div>
        <p>
          Ton UID n’apparaît pas dans le relevé du royaume {indicateur.royaume}. Ça ne veut
          pas dire « sans alliance » : le relevé peut simplement ne pas couvrir ta base.
          Aucun indicateur n’est affiché — il serait inventé.
        </p>
      </div>
    )
  }

  const j = indicateur.joueur

  if (indicateur.etat === 'sans-alliance') {
    return (
      <div className="indicateur gris">
        <div className="indicateur-tete">
          <span aria-hidden>⚪</span> Tu n’es dans aucune alliance au dernier relevé
        </div>
        <p>
          <strong>{j.name}</strong> · QG {j.level ?? '—'} · {position(j.x, j.y)} · royaume{' '}
          {j.server} — aucun `allianceId`. Les partages alliance partiraient dans le tchat du
          bot, pas le tien. Le privé vers ton UID reste possible.
        </p>
      </div>
    )
  }

  if (indicateur.etat === 'hors-alliance') {
    return (
      <div className="indicateur gris">
        <div className="indicateur-tete">
          <span aria-hidden>⚪</span> Le bot n’est pas dans ton alliance
        </div>
        <p>
          <strong>{j.name}</strong> {j.tag ? `[${j.tag}]` : ''} · QG {j.level ?? '—'} ·{' '}
          {position(j.x, j.y)} · royaume {j.server}. Les partages alliance partiront dans le
          tchat <em>du bot</em>, pas le tien. <strong>Le privé vers ton UID reste possible.</strong>
        </p>
        <p className="tertiaire">
          Comparaison faite sur `allianceId`, jamais sur le tag : un tag se répète d’un
          royaume à l’autre et se change en une minute.
        </p>
      </div>
    )
  }

  const b = indicateur.bot
  return (
    <div className="indicateur vert">
      <div className="indicateur-tete">
        <span aria-hidden>🟢</span> Les partages alliance arriveront dans TON tchat
      </div>
      <p>
        Le bot <strong>{b.nom}</strong> <span className="tertiaire">({b.botId})</span> est dans
        ton alliance <strong>{b.tag}</strong>. Ton QG au dernier relevé :{' '}
        <strong>{j.name}</strong> · QG {j.level ?? '—'} · {position(j.x, j.y)} · royaume{' '}
        {j.server} · puissance {j.power === null ? 'non mesurée' : nombre(j.power)}.
      </p>
      {!b.vivant && (
        <p style={{ color: 'var(--warn)' }}>
          ⚠️{' '}
          {b.silence === null
            ? 'Ce bot n’a jamais écrit de battement'
            : `Ce bot n’a pas battu depuis ${duree(b.silence)}`}{' '}
          : il est dans ton alliance, mais on ne peut pas dire qu’il posterait quoi que ce soit
          en l’état. L’appartenance est un fait ; le battement en est un autre, et ils ne se
          remplacent pas.
        </p>
      )}
      <p className="tertiaire">
        Alliance déterminée par `allianceId` ({j.allianceId?.slice(0, 8)}…), jamais par le tag.
      </p>
      <Pilule ton="gris">lecture seule — rien n’est envoyé</Pilule>
    </div>
  )
}
