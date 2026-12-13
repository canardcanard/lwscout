/**
 * VUE 1 — ÉTAT DU BOT. L'équivalent web de la pilule d'état de l'APK.
 *
 * ── CE QUE CET ÉCRAN AFFIRME, ET CE QU'IL REFUSE D'AFFIRMER (CANA-79) ───────────────
 *
 * Le constat de Canard, le 2026-12-13 : « Guevariño a son tunnel monté, mais ne ressort
 * pas comme actif dans la liste des bots. » Deux choses étaient fausses, et aucune des
 * deux n'était dans la donnée :
 *
 *   1. **Le seuil.** Il était calé sur 60 s, dérivé d'un écrivain qui battait toutes les
 *      15 s. L'écrivain est maintenant l'APK, qui bat toutes les **5 mn** hors du flux du
 *      jeu (CANA-77/78) : un bot parfaitement vivant tombait donc « hors-ligne » 90 % du
 *      temps. Le seuil suit la période — 2 × 5 mn, dans `format.ts`.
 *   2. **Le mot.** « Hors-ligne » est un VERDICT ; une absence de battement est une
 *      absence de nouvelles. Un battement est de la TÉLÉMÉTRIE : son silence ne prouve
 *      rien sur le bot, il prouve qu'on ne sait plus. L'écran écrit donc « vu il y a
 *      X mn », jamais un faux hors-ligne affirmatif.
 *
 * Et le tunnel se lit à part du battement, parce que ce sont deux faits distincts : un
 * bot qui bat avec un tunnel à terre n'est ni mort ni opérationnel — il est DÉGRADÉ, et
 * c'est le seul état où une panne est CONSTATÉE, puisque l'appareil la rapporte lui-même.
 *
 * ⚠️ Un `tunnel` absent du document ne vaut pas `tunnel.ok: false` : c'est une version
 * d'APK qui ne le publie pas encore. On le dit ainsi, et on ne dégrade rien.
 *
 * Les âges se recalculent chaque seconde (`useHorloge`). Sans ça, un bot qui cesse de
 * battre pendant qu'on regarde l'écran y resterait vert indéfiniment.
 *
 * `device` et `httpPort` sont affichés en gris, sous la mention « informatif » : le
 * schéma répète qu'aucune décision ne se prend dessus, et les deux ont déjà bougé en une
 * seule session. Seul l'**uid de compte** est stable.
 */

import {
  age,
  ageBattement,
  battementFrais,
  ditTunnel,
  duree,
  etatBot,
  LIBELLE_BOT,
  LIBELLE_STATUT_TACHE,
  nombre,
  PERIODE_BATTEMENT_MS,
  SEUIL_MUET_MS,
} from '../data/format'
import { useBots, useHorloge, useTaches } from '../data/hooks'
import type { Bot } from '../data'
import type { EtatBot } from '../data/format'
import type { Tache } from '../data'
import { Avertissement, EnteteVue, Flux, Pilule, Vide } from '../ui/Briques'
import type { Ton } from '../ui/Briques'

/**
 * LE TON DE CHAQUE ÉTAT — et le silence n'est PAS rouge.
 *
 * Le rouge dit « c'est cassé ». Le seul état qui le mérite est `degrade` : là, l'appareil
 * rapporte lui-même que son tunnel ne passe pas, et c'est un constat. `muet` et
 * `jamais-vu` sont des absences d'information — ambre et gris, parce qu'il n'y a rien à
 * réparer tant qu'on n'a pas regardé.
 */
const TON: Record<EtatBot, Ton> = {
  actif: 'vert',
  disponible: 'vert',
  degrade: 'rouge',
  muet: 'ambre',
  'jamais-vu': 'gris',
  'daemon-ko': 'ambre',
}

/** Ce que l'état veut dire, en une phrase. Une pilule seule ne dit pas quoi faire. */
const EXPLICATION: Record<EtatBot, string> = {
  actif: 'Il bat, son tunnel passe, et il travaille sur une tâche.',
  disponible: 'Il bat, son tunnel passe, et il peut prendre une tâche.',
  degrade:
    'Il bat — donc l’APK tourne — mais il rapporte lui-même que son tunnel ne passe pas. ' +
    'C’est le tunnel qu’il faut regarder, pas le bot.',
  muet:
    'Plus de nouvelles depuis plus de deux périodes de battement. On ne sait pas s’il est ' +
    'arrêté : on sait seulement qu’il n’a rien écrit. Ses tâches encore « en cours » ' +
    'peuvent être des bails expirés.',
  'jamais-vu':
    'Ce bot est déclaré dans la base, mais aucun battement n’a jamais été écrit pour lui — ' +
    'APK pas encore à jour, ou jamais démarrée. Ce n’est pas une panne.',
  'daemon-ko':
    'Il bat, et rien ne dit que son tunnel est à terre, mais son daemon ne répond pas ' +
    '(`daemonOk: false`) — connexion morte ou gabarits absents. Il ne doit pas prendre de tâche.',
}

/**
 * L'ÂGE DU BATTEMENT, DIT SANS CONCLURE.
 *
 * Trois phrases, trois faits, et aucune ne décide à la place de qui lit. « Jamais vu » ne
 * se confond pas avec « vu il y a longtemps », et « vu il y a 12 mn » ne se transforme
 * jamais en « hors ligne » : c'est précisément la substitution que ce ticket corrige.
 */
function ditBattement(bot: Bot, maintenant: number): string {
  const age = ageBattement(bot, maintenant)
  if (age === null) return 'jamais vu — aucun battement n’a été écrit pour ce bot'
  if (age < 90_000) return 'vu à l’instant'
  return `vu il y a ${duree(age)}`
}

function CarteBot({ bot, maintenant, taches }: { bot: Bot; maintenant: number; taches: Tache[] }) {
  const etat = etatBot(bot, maintenant)
  const frais = battementFrais(bot, maintenant)
  const courante = taches.find((t) => t.id === bot.currentTask)

  return (
    <div className="carte">
      <div className="entete-releve" style={{ marginBottom: 10 }}>
        <div>
          <div className="nom" style={{ fontSize: 15 }}>
            {/*
              LE NOM ET LE TAG VIENNENT DU WORKER, ET ILS PEUVENT MANQUER.

              `bots.name` / `bots.tag` sont remplis par le bot lui-même au moment du
              heartbeat (SCHEMA.md §3). Tant que le worker ne les écrit pas — c'est le
              chantier sœur lwscout-api — ils arrivent vides. On affiche alors « — », comme
              partout ailleurs dans la console, et surtout PAS le botId à la place : un
              identifiant technique glissé là où on attend un nom d'alliance se lirait
              comme une donnée de jeu. Le jour où le worker les écrit, ils s'affichent
              sans rien changer ici.
            */}
            {bot.name || <span className="tertiaire">—</span>}{' '}
            <span className="tag">[{bot.tag || '—'}]</span>
          </div>
          <div className="tertiaire" style={{ fontSize: 11 }}>
            botId <code className="num" style={{ fontSize: 11 }}>{bot.botId}</code>
          </div>
        </div>
        <Pilule ton={TON[etat]}>{LIBELLE_BOT[etat]}</Pilule>
      </div>

      <p className="secondaire" style={{ margin: '0 0 12px', fontSize: 11.5 }}>
        {EXPLICATION[etat]}
      </p>

      <dl className="defs">
        <dt>Dernier battement</dt>
        <dd className="texte" style={{ color: frais ? 'var(--txt)' : 'var(--warn)' }}>
          {ditBattement(bot, maintenant)}
          <span className="tertiaire">
            {' '}
            · l’APK bat toutes les {PERIODE_BATTEMENT_MS / 60_000} mn, silence constaté
            au-delà de {SEUIL_MUET_MS / 60_000} mn
          </span>
        </dd>

        {/* LE TUNNEL, LU À PART DU BATTEMENT. Les deux faits ne se déduisent pas l'un de
            l'autre : c'est tout le constat de Canard (« tunnel monté, pas actif »). */}
        <dt>Tunnel</dt>
        <dd
          className="texte"
          style={{
            color: !bot.tunnel ? undefined : bot.tunnel.ok ? 'var(--acc)' : 'var(--err)',
          }}
        >
          {ditTunnel(bot)}
          {bot.tunnel?.at && (
            <span className="tertiaire"> · constaté {age(bot.tunnel.at, maintenant)}</span>
          )}
          {!bot.tunnel && (
            <span className="tertiaire"> — champ absent, donc rien à en conclure</span>
          )}
        </dd>

        <dt>Version APK</dt>
        <dd className="texte">
          {bot.apkVersion ? (
            <code className="num" style={{ fontSize: 11 }}>{bot.apkVersion}</code>
          ) : (
            <span className="tertiaire">non annoncée</span>
          )}
          {bot.source && <span className="tertiaire"> · battement écrit par `{bot.source}`</span>}
        </dd>

        <dt>Compte (uid)</dt>
        <dd>{bot.uid}</dd>

        <dt>Royaume</dt>
        <dd>{bot.server}</dd>

        <dt>Alliance</dt>
        <dd className="texte">
          {bot.tag || <span className="tertiaire">—</span>}{' '}
          {bot.allianceId ? (
            <span className="tertiaire">· allianceId {bot.allianceId.slice(0, 8)}…</span>
          ) : (
            <span className="tertiaire">· allianceId absent</span>
          )}
        </dd>

        <dt>Tâche en cours</dt>
        <dd className="texte">
          {bot.currentTask ? (
            <>
              <code className="num" style={{ fontSize: 11 }}>{bot.currentTask}</code>
              {courante && (
                <span className="tertiaire"> · {courante.command}</span>
              )}
            </>
          ) : (
            <span className="tertiaire">aucune</span>
          )}
        </dd>

        <dt>Sait faire</dt>
        <dd className="texte">
          {bot.capabilities.length ? bot.capabilities.join(', ') : <span className="tertiaire">rien d’annoncé</span>}
        </dd>

        <dt>Daemon</dt>
        <dd className="texte" style={{ color: bot.daemonOk ? 'var(--acc)' : 'var(--warn)' }}>
          {bot.daemonOk ? 'connexion vivante, gabarits présents' : 'à l’arrêt'}
        </dd>

        <dt>Où regarder</dt>
        <dd className="tertiaire">
          {bot.device} · port {bot.httpPort}
          <span className="texte"> — informatif, réécrit à chaque battement</span>
        </dd>
      </dl>
    </div>
  )
}

export function VueBots() {
  const maintenant = useHorloge()
  const bots = useBots()
  const taches = useTaches()

  return (
    <>
      <EnteteVue
        titre="État du bot"
        quoi="Qui bat, depuis quand, avec quel tunnel et quelle version d’APK. Le battement arrive toutes les 5 mn : au-delà de 10 mn de silence, le site écrit « vu il y a X mn » — il ne conclut pas qu’un bot est hors ligne, parce qu’un battement est de la télémétrie, pas un verdict."
      />
      <Flux etat={bots} quoi="Lecture de l’état des bots...">
        {(liste) => {
          if (liste.length === 0) {
            return (
              <Vide
                titre="Aucun bot déclaré"
                quoi={
                  'La collection `bots` est vide : aucun daemon ne s’est encore annoncé.\n' +
                  'Ce n’est pas une panne de la console — il n’y a rien à afficher.'
                }
              />
            )
          }
          // DEUX BANDEAUX, PAS UN. Un tunnel à terre est un CONSTAT rapporté par
          // l'appareil ; un silence est une absence d'information. Les ranger sous le même
          // avertissement rouge ferait courir après une panne qui n'est peut-être qu'un
          // téléphone en veille.
          const degrades = liste.filter((b) => etatBot(b, maintenant) === 'degrade')
          const muets = liste.filter((b) => etatBot(b, maintenant) === 'muet')
          return (
            <>
              {degrades.length > 0 && (
                <Avertissement ton="rouge">
                  {degrades.length === 1
                    ? `${degrades[0].name || degrades[0].botId} bat, mais rapporte un tunnel qui ne passe pas`
                    : `${nombre(degrades.length)} bots battent en rapportant un tunnel qui ne passe pas`}{' '}
                  ({degrades.map((b) => ditTunnel(b)).join(' · ')}). L’APK tourne — c’est la
                  connexion au jeu qu’il faut regarder, pas le bot.
                </Avertissement>
              )}
              {muets.length > 0 && (
                <Avertissement ton="ambre">
                  {muets.length === 1
                    ? `${muets[0].name || muets[0].botId} n’a rien écrit depuis plus de ${SEUIL_MUET_MS / 60_000} mn. On ne sait pas s’il tourne encore.`
                    : `${nombre(muets.length)} bots n’ont rien écrit depuis plus de ${SEUIL_MUET_MS / 60_000} mn. On ne sait pas s’ils tournent encore.`}{' '}
                  Le battement est de la télémétrie, et son absence ne déclenche rien côté
                  serveur. Les tâches encore « en cours » de ce côté-là peuvent être des bails
                  expirés — une tâche à effet de bord tombée dans ce cas ne sera{' '}
                  <strong>jamais</strong> remise en file automatiquement, et un double envoi est
                  un motif visible dans le jeu.
                </Avertissement>
              )}
              <div className="grille-cartes">
                {liste.map((b) => (
                  <CarteBot
                    key={b.botId}
                    bot={b}
                    maintenant={maintenant}
                    taches={taches.statut === 'pret' ? taches.donnees : []}
                  />
                ))}
              </div>
              <FileTaches etat={taches} maintenant={maintenant} />
            </>
          )
        }}
      </Flux>
    </>
  )
}

/**
 * LA FILE, SOUS LES BOTS — parce que « l'état du bot » et « ce qu'il a à faire » se
 * lisent ensemble. Un bot disponible au-dessus d'une file de dix tâches en attente est
 * une information ; séparés sur deux écrans, les deux chiffres ne se parlent pas.
 */
function FileTaches({
  etat,
  maintenant,
}: {
  etat: ReturnType<typeof useTaches>
  maintenant: number
}) {
  return (
    <section style={{ marginTop: 24 }}>
      <h2 style={{ fontSize: 15, margin: '0 0 4px' }}>File de commandes</h2>
      <p className="sous-titre">
        La collection `tasks`. Lecture seule : la console n’écrit rien — écrire ici déclenche une
        action réelle dans le jeu.
      </p>
      <Flux etat={etat} quoi="Lecture de la file...">
        {(taches) => {
          if (taches.length === 0) {
            return <Vide titre="File vide" quoi="Aucune commande n’attend, aucune n’est en cours." />
          }
          const ordre = [...taches].sort((a, b) => b.createdAt - a.createdAt)
          return (
            <div className="cadre-tableau">
              <table className="donnees">
                <thead>
                  <tr>
                    <th>Commande</th>
                    <th>Statut</th>
                    <th>Effet</th>
                    <th>Bot</th>
                    <th className="num">Essais</th>
                    <th>Créée</th>
                    <th>Journal</th>
                  </tr>
                </thead>
                <tbody>
                  {ordre.map((t) => (
                    <LigneTache key={t.id} t={t} maintenant={maintenant} />
                  ))}
                </tbody>
              </table>
            </div>
          )
        }}
      </Flux>
    </section>
  )
}

function LigneTache({ t, maintenant }: { t: Tache; maintenant: number }) {
  const ton: Ton = t.status === 3 ? 'rouge' : t.status === 2 ? 'vert' : t.status === 1 ? 'ambre' : 'gris'
  // `sideEffectStartedAt` sur une tâche en erreur : un message est PEUT-ÊTRE parti dans le
  // jeu. C'est le signal le plus important de la file — il se vérifie DANS LE JEU avant de
  // recréer quoi que ce soit (SCHEMA.md §1.5). Le taire serait la pire des discrétions.
  const peutEtreParti = t.effect === 'write' && t.sideEffectStartedAt !== undefined

  return (
    <tr>
      <td>
        <span className="nom">{t.command}</span>
        {t.note && <span className="tag"> · {t.note}</span>}
      </td>
      <td>
        <Pilule ton={ton}>{LIBELLE_STATUT_TACHE[t.status]}</Pilule>
      </td>
      <td>
        {t.effect === 'write' ? (
          <Pilule ton="ambre" sansPoint>
            écrit dans le jeu
          </Pilule>
        ) : (
          <span className="tertiaire">lecture</span>
        )}
      </td>
      <td className="secondaire">
        {t.claimedByBotId ?? <span className="tertiaire">{t.botId ?? 'n’importe lequel'}</span>}
      </td>
      <td className="num">{t.attempts ?? 0}</td>
      <td className="secondaire">{age(t.createdAt, maintenant)}</td>
      <td className="secondaire" style={{ whiteSpace: 'normal', maxWidth: 420 }}>
        {t.error ? <span style={{ color: 'var(--err)' }}>{t.error}</span> : t.log ?? '—'}
        {peutEtreParti && (
          <div style={{ color: 'var(--warn)', fontSize: 11 }}>
            ⚠ L’envoi avait commencé : un message est peut-être parti dans le jeu. À vérifier dans le
            jeu avant de recréer la tâche — cette tâche-ci ne sera jamais rejouée.
          </div>
        )}
      </td>
    </tr>
  )
}
