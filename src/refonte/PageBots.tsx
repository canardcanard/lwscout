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
import { t, type Cle } from '../i18n'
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

/** L'explication de chaque état, dans la langue du site (clés `bots.explique-…`). */
const EXPLICATION = (e: EtatBot): string => t(`bots.explique-${e}` as Cle)

/** La dernière nouvelle du bot : battement s'il bat, publication sinon. */
function derniereNouvelle(bot: Bot, maintenant: number): { val: string; sous: string } {
  const a = ageBattement(bot, maintenant)
  if (a !== null)
    return {
      val: a < 90_000 ? t('bots.vu-instant') : t('bots.vu-il-y-a', { duree: duree(a) }),
      sous: t('bots.periode', { p: PERIODE_BATTEMENT_MS / 60_000, s: SEUIL_MUET_MS / 60_000 }),
    }
  if (bot.lastPublishAt !== null)
    return { val: t('bots.vs-publiee', { age: age(bot.lastPublishAt, maintenant) }), sous: t('bots.ne-bat-pas') }
  return { val: t('bots.jamais-vu'), sous: t('bots.jamais-vu-sous') }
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
          <div className="rf-bot-id">{t('bots.royaume-uid', { royaume: bot.server || '—', uid: bot.uid || '—' })}</div>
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

      <p className="rf-explique">{EXPLICATION(etat)}</p>

      <div className="rf-faits">
        <Fait
          lib={t('bots.tunnel')}
          val={bot.tunnel ? (bot.tunnel.ok ? t('bots.monte') : t('bots.a-terre')) : t('bots.non-publie')}
          couleur={bot.tunnel ? (bot.tunnel.ok ? 'var(--ac)' : '#ff6b6b') : undefined}
          sous={
            <>
              {ditTunnel(bot)}
              {bot.tunnel?.at ? ` · ${t('bots.constate', { age: age(bot.tunnel.at, maintenant) })}` : ''}
            </>
          }
        />
        <Fait
          lib={t('bots.derniere-publication')}
          val={bot.lastPublishAt ? age(bot.lastPublishAt, maintenant) : t('bots.aucune')}
          sous={bot.inscritAt ? t('bots.inscrit-seul') : undefined}
        />
        <Fait
          lib={t('bots.version-apk')}
          val={bot.apkVersion ? <span className="mono">{bot.apkVersion}</span> : t('bots.non-annoncee')}
          sous={bot.source ? t('bots.ecrit-par', { source: bot.source }) : undefined}
        />
        <Fait
          lib={t('bots.daemon')}
          val={bot.daemonOk ? t('bots.vivant') : t('bots.arret')}
          couleur={bot.daemonOk ? 'var(--ac)' : undefined}
          sous={bot.daemonOk ? t('bots.daemon-ok') : t('bots.daemon-ko')}
        />
      </div>

      <button type="button" className={`rf-plus${plus ? ' ouvert' : ''}`} aria-expanded={plus} onClick={() => setPlus(!plus)}>
        {plus ? t('bots.moins') : t('bots.plus')}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {plus && (
        <div className="rf-faits">
          <Fait
            lib={t('commun.alliance')}
            val={bot.tag || '—'}
            sous={bot.allianceId ? `allianceId ${bot.allianceId.slice(0, 8)}…` : t('bots.alliance-absente')}
          />
          <Fait lib={t('bots.tache')} val={bot.currentTask ? <span className="mono">{bot.currentTask}</span> : t('bots.aucune')} />
          <Fait lib={t('bots.sait-faire')} val={bot.capabilities.length ? bot.capabilities.join(', ') : t('bots.rien-annonce')} />
          <Fait lib={t('bots.identifiant')} val={<span className="mono">{bot.botId}</span>} />
          <Fait
            lib={t('bots.ou-regarder')}
            val={
              <span className="mono">
                {bot.device || '—'} · port {bot.httpPort || '—'}
              </span>
            }
            sous={t('bots.informatif')}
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
            {t('bots.lecture')}
          </div>
        </Carte>
      </div>
    )

  if (bots.statut === 'erreur')
    return (
      <div className="rf">
        <Alerte ton="rouge">
          <strong>{t('bots.lecture-impossible')}</strong> {bots.erreur}
        </Alerte>
      </div>
    )

  const liste = bots.donnees
  if (liste.length === 0)
    return (
      <div className="rf">
        <section className="card rf-vide">
          <div className="rf-vide-titre">{t('bots.aucun')}</div>
          <div className="rf-vide-texte">
            {t('bots.aucun-quoi')}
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
          <div className="rf-stat-lib">{t('bots.stat-declares', { n: liste.length })}</div>
        </div>
        <div className="rf-stat">
          <div className="rf-stat-val" style={{ color: 'var(--ac)' }}>
            {nombre(vivants)}
          </div>
          <div className="rf-stat-lib">{t('bots.stat-vivants')}</div>
        </div>
        <div className="rf-stat">
          <div className="rf-stat-val" style={{ color: muets.length ? 'var(--am)' : undefined }}>
            {nombre(muets.length)}
          </div>
          <div className="rf-stat-lib">{t('bots.stat-muets', { n: SEUIL_MUET_MS / 60_000 })}</div>
        </div>
        <div className="rf-stat">
          <div className="rf-stat-val" style={{ color: degrades.length ? '#ff6b6b' : undefined }}>
            {nombre(degrades.length)}
          </div>
          <div className="rf-stat-lib">{t('bots.stat-degrades')}</div>
        </div>
      </div>

      {degrades.length > 0 && (
        <Alerte ton="rouge" icone={<IconeAlerte />}>
          {degrades.length === 1
            ? t('bots.degrade-un', { nom: degrades[0].name || degrades[0].botId })
            : t('bots.degrade-n', { n: nombre(degrades.length) })}{' '}
          {t('bots.degrade-quoi')}
        </Alerte>
      )}
      {muets.length > 0 && (
        <Alerte ton="ambre" icone={<IconeAlerte />}>
          {muets.length === 1
            ? t('bots.muet-un', { nom: muets[0].name || muets[0].botId, m: SEUIL_MUET_MS / 60_000 })
            : t('bots.muet-n', { n: nombre(muets.length), m: SEUIL_MUET_MS / 60_000 })}{' '}
          {t('bots.muet-quoi')}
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
