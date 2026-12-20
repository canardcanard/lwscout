/**
 * L'ÉTAT DES BOTS, DANS LA REFONTE (2026-12-20) — la même lecture que `vues/VueBots.tsx`
 * (CANA-79/81), dans l'habit des pages VS, Dons, Puissance et Train.
 *
 * Ce que l'écran affirme ne change pas, et c'est la partie qui compte :
 *   • le silence n'est pas rouge — « vu il y a 12 mn », jamais « hors ligne » ;
 *   • le tunnel se lit À PART du battement, et seul un tunnel rapporté à terre est rouge ;
 *   • le daemon PC est un fait affiché, il ne teinte plus la pastille.
 *
 * Ce qui change, c'est la lecture : un résumé chiffré en tête, les alertes en cartes
 * colorées, puis une carte par bot — l'état en grand, la dernière nouvelle juste dessous,
 * les quatre faits utiles en tuiles, et le reste replié derrière « Plus de détails ».
 */

import { useState, type ReactNode } from 'react'
import type { Bot } from '../data'
import {
  age,
  ageBattement,
  ditTunnel,
  duree,
  etatBot,
  LIBELLE_BOT,
  nombre,
  PERIODE_BATTEMENT_MS,
  SEUIL_MUET_MS,
  type EtatBot,
} from '../data/format'
import { useBots, useHorloge } from '../data/hooks'
import { Alerte, Carte, IconeAlerte } from './briques'
import './refonte.css'

type Ton = 'vert' | 'ambre' | 'rouge' | 'gris'

/** Le silence n'est PAS rouge : seul un tunnel rapporté à terre est un constat de panne. */
const TON: Record<EtatBot, Ton> = {
  actif: 'vert',
  disponible: 'vert',
  degrade: 'rouge',
  muet: 'ambre',
  'jamais-vu': 'gris',
  publie: 'vert',
}

const COULEUR: Record<Ton, string> = {
  vert: 'var(--ac)',
  ambre: 'var(--am)',
  rouge: '#ff6b6b',
  gris: 'var(--mu)',
}

const EXPLICATION: Record<EtatBot, string> = {
  actif: 'Il bat, son tunnel passe, et il travaille sur une tâche.',
  disponible: 'Il bat et son tunnel passe.',
  degrade:
    'Il bat — donc l’APK tourne — mais il rapporte lui-même que son tunnel ne passe pas. C’est le tunnel qu’il faut regarder, pas le bot.',
  muet:
    'Plus de nouvelles depuis plus de deux périodes de battement. On ne sait pas s’il est arrêté : on sait seulement qu’il n’a rien écrit.',
  'jamais-vu':
    'Déclaré dans la base, mais aucun battement n’a jamais été écrit pour lui — APK pas encore à jour, ou jamais démarrée. Ce n’est pas une panne.',
  publie:
    'Il s’est inscrit seul et publie la semaine VS à chaque relevé. Il ne bat pas, par choix : c’est sa dernière publication qui dit qu’il vit.',
}

/** La dernière nouvelle du bot : battement s'il bat, publication sinon. */
function derniereNouvelle(bot: Bot, maintenant: number): { val: string; sous: string } {
  const a = ageBattement(bot, maintenant)
  if (a !== null)
    return {
      val: a < 90_000 ? 'Vu à l’instant' : `Vu il y a ${duree(a)}`,
      sous: `battement toutes les ${PERIODE_BATTEMENT_MS / 60_000} mn · silence constaté au-delà de ${SEUIL_MUET_MS / 60_000} mn`,
    }
  if (bot.lastPublishAt !== null)
    return { val: `Semaine VS publiée ${age(bot.lastPublishAt, maintenant)}`, sous: 'ce bot ne bat pas : il publie' }
  return { val: 'Jamais vu', sous: 'aucun battement ni aucune publication écrits pour ce bot' }
}

function Fait({ lib, val, sous, couleur }: { lib: string; val: ReactNode; sous?: ReactNode; couleur?: string }) {
  return (
    <div className="rf-fait">
      <div className="rf-fait-lib">{lib}</div>
      <div className="rf-fait-val" style={couleur ? { color: couleur } : undefined}>
        {val}
      </div>
      {sous && <div className="rf-fait-sous">{sous}</div>}
    </div>
  )
}

function CarteBot({ bot, maintenant }: { bot: Bot; maintenant: number }) {
  const [plus, setPlus] = useState(false)
  const etat = etatBot(bot, maintenant)
  const ton = TON[etat]
  const nouvelle = derniereNouvelle(bot, maintenant)

  return (
    <section className="card">
      <div className="rf-bot-tete">
        <div style={{ minWidth: 0 }}>
          {/* Le nom et le tag viennent de l'appareil et peuvent manquer : « — », jamais le botId. */}
          <div className="rf-bot-nom">
            {bot.name || '—'} <span className="rf-bot-tag">[{bot.tag || '—'}]</span>
          </div>
          <div className="rf-bot-id">royaume {bot.server || '—'} · uid {bot.uid || '—'}</div>
        </div>
        <span
          className="chip"
          style={{ flex: 'none', height: 30, padding: '0 12px', gap: 8, background: `color-mix(in srgb,${COULEUR[ton]} 16%,transparent)`, color: COULEUR[ton] }}
        >
          <span className={`rf-pastille ${ton === 'gris' ? '' : ton}`} style={{ width: 8, height: 8, boxShadow: 'none' }} />
          {LIBELLE_BOT[etat]}
        </span>
      </div>

      <div className="rf-vu">
        <span className={`rf-pastille ${ton === 'gris' ? '' : ton}`} />
        <div style={{ minWidth: 0 }}>
          <div className="rf-vu-val">{nouvelle.val}</div>
          <div className="rf-vu-sous">{nouvelle.sous}</div>
        </div>
      </div>

      <p className="rf-explique">{EXPLICATION[etat]}</p>

      <div className="rf-faits">
        <Fait
          lib="Tunnel"
          val={bot.tunnel ? (bot.tunnel.ok ? 'Monté' : 'À terre') : 'Non publié'}
          couleur={bot.tunnel ? (bot.tunnel.ok ? 'var(--ac)' : '#ff6b6b') : undefined}
          sous={
            <>
              {ditTunnel(bot)}
              {bot.tunnel?.at ? ` · constaté ${age(bot.tunnel.at, maintenant)}` : ''}
            </>
          }
        />
        <Fait
          lib="Dernière publication VS"
          val={bot.lastPublishAt ? age(bot.lastPublishAt, maintenant) : 'Aucune'}
          sous={bot.inscritAt ? 'inscrit seul depuis l’APK' : undefined}
        />
        <Fait
          lib="Version APK"
          val={bot.apkVersion ? <span className="mono">{bot.apkVersion}</span> : 'Non annoncée'}
          sous={bot.source ? `battement écrit par ${bot.source}` : undefined}
        />
        <Fait
          lib="Daemon PC"
          val={bot.daemonOk ? 'Vivant' : 'À l’arrêt'}
          couleur={bot.daemonOk ? 'var(--ac)' : undefined}
          sous={bot.daemonOk ? 'connexion vivante, gabarits présents' : 'pas une panne : seule la file de commandes en dépend'}
        />
      </div>

      <button type="button" className={`rf-plus${plus ? ' ouvert' : ''}`} aria-expanded={plus} onClick={() => setPlus(!plus)}>
        {plus ? 'Moins de détails' : 'Plus de détails'}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {plus && (
        <div className="rf-faits">
          <Fait
            lib="Alliance"
            val={bot.tag || '—'}
            sous={bot.allianceId ? `allianceId ${bot.allianceId.slice(0, 8)}…` : 'allianceId absent'}
          />
          <Fait lib="Tâche en cours" val={bot.currentTask ? <span className="mono">{bot.currentTask}</span> : 'Aucune'} />
          <Fait lib="Sait faire" val={bot.capabilities.length ? bot.capabilities.join(', ') : 'Rien d’annoncé'} />
          <Fait lib="Identifiant" val={<span className="mono">{bot.botId}</span>} />
          <Fait
            lib="Où regarder"
            val={
              <span className="mono">
                {bot.device || '—'} · port {bot.httpPort || '—'}
              </span>
            }
            sous="informatif, réécrit à chaque battement"
          />
        </div>
      )}
    </section>
  )
}

export function PageBots() {
  const maintenant = useHorloge()
  const bots = useBots()

  if (bots.statut === 'chargement')
    return (
      <div className="rf">
        <Carte>
          <div className="rf-vide-texte" style={{ marginTop: 0 }}>
            Lecture de l’état des bots…
          </div>
        </Carte>
      </div>
    )

  if (bots.statut === 'erreur')
    return (
      <div className="rf">
        <Alerte ton="rouge">
          <strong>Lecture de la collection `bots` impossible.</strong> {bots.erreur}
        </Alerte>
      </div>
    )

  const liste = bots.donnees
  if (liste.length === 0)
    return (
      <div className="rf">
        <section className="card rf-vide">
          <div className="rf-vide-titre">Aucun bot déclaré</div>
          <div className="rf-vide-texte">
            La collection `bots` est vide : aucun appareil ne s’est encore annoncé. Ce n’est pas une panne du site.
          </div>
        </section>
      </div>
    )

  const etats = liste.map((b) => etatBot(b, maintenant))
  const vivants = etats.filter((e) => e === 'actif' || e === 'disponible' || e === 'publie').length
  const degrades = liste.filter((_, i) => etats[i] === 'degrade')
  const muets = liste.filter((_, i) => etats[i] === 'muet')

  return (
    <div className="rf">
      <div className="rf-resume">
        <div className="rf-stat">
          <div className="rf-stat-val">{nombre(liste.length)}</div>
          <div className="rf-stat-lib">bot{liste.length > 1 ? 's' : ''} déclaré{liste.length > 1 ? 's' : ''}</div>
        </div>
        <div className="rf-stat">
          <div className="rf-stat-val" style={{ color: 'var(--ac)' }}>
            {nombre(vivants)}
          </div>
          <div className="rf-stat-lib">donnent des nouvelles</div>
        </div>
        <div className="rf-stat">
          <div className="rf-stat-val" style={{ color: muets.length ? 'var(--am)' : undefined }}>
            {nombre(muets.length)}
          </div>
          <div className="rf-stat-lib">muet{muets.length > 1 ? 's' : ''} depuis plus de {SEUIL_MUET_MS / 60_000} mn</div>
        </div>
        <div className="rf-stat">
          <div className="rf-stat-val" style={{ color: degrades.length ? '#ff6b6b' : undefined }}>
            {nombre(degrades.length)}
          </div>
          <div className="rf-stat-lib">tunnel à terre</div>
        </div>
      </div>

      {degrades.length > 0 && (
        <Alerte ton="rouge" icone={<IconeAlerte />}>
          {degrades.length === 1
            ? `${degrades[0].name || degrades[0].botId} bat, mais rapporte un tunnel qui ne passe pas.`
            : `${nombre(degrades.length)} bots battent en rapportant un tunnel qui ne passe pas.`}{' '}
          L’APK tourne : c’est la connexion au jeu qu’il faut regarder, pas le bot.
        </Alerte>
      )}
      {muets.length > 0 && (
        <Alerte ton="ambre" icone={<IconeAlerte />}>
          {muets.length === 1
            ? `${muets[0].name || muets[0].botId} n’a rien écrit depuis plus de ${SEUIL_MUET_MS / 60_000} mn.`
            : `${nombre(muets.length)} bots n’ont rien écrit depuis plus de ${SEUIL_MUET_MS / 60_000} mn.`}{' '}
          On ne sait pas s’il{muets.length > 1 ? 's tournent' : ' tourne'} encore : un battement est de la télémétrie, son
          absence ne prouve pas une panne.
        </Alerte>
      )}

      <div className="rf-bots">
        {liste.map((b) => (
          <CarteBot key={b.botId} bot={b} maintenant={maintenant} />
        ))}
      </div>
    </div>
  )
}
