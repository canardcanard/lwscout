/**
 * L'ÉTAT D'UN BOT, VÉRIFIÉ SUR LE CONTRAT DE CHAMPS DE CANA-77.
 *
 * Les documents forgés ici portent les noms EXACTS du contrat publié par l'Expert
 * Firebase — `tunnel{ok, phase, at}`, `lastHeartbeat`, `apkVersion`, `source: 'apk'` — et
 * pas des noms devinés. Un test écrit sur une forme inventée ne prouverait que sa propre
 * cohérence.
 *
 * ── CE QUI FAIT MENTIR CET ÉCRAN, ET QUE CES TESTS INTERDISENT ──────────────────────
 *
 *   1. **Juger un bot sur l'ancien seuil.** 60 s dérivait d'un écrivain qui battait toutes
 *      les 15 s. L'APK bat toutes les 5 mn : au seuil d'avant, un bot sain passait « hors
 *      ligne » 90 % du temps. C'est le constat de Canard sur Guevariño, et c'est le bug.
 *   2. **Transformer une absence en verdict.** Un battement est de la TÉLÉMÉTRIE. Son
 *      silence dit « on ne sait plus », jamais « il est arrêté ».
 *   3. **Lire un champ absent comme un champ faux.** Pas de bloc `tunnel` ⇒ une version
 *      d'APK qui ne le publie pas, PAS un tunnel à terre.
 *   4. **Confondre « jamais vu » et « vu il y a longtemps ».** Un `lastHeartbeat` à 0 les
 *      écraserait l'un sur l'autre, et les deux n'appellent pas le même geste.
 *   5. **Teindre la pastille sur un daemon arrêté.** CANA-81 : le daemon PC est coupé
 *      EXPRÈS sur le poste de Canard. Un bot qui bat avec son tunnel monté y sortait en
 *      ambre comme une panne. Un daemon arrêté est un fait, pas un verdict — il s'écrit
 *      à côté de la pastille, il ne la colore plus.
 */

import { describe, expect, it } from 'vitest'
import { enBot, enTunnel } from './sourceFirestore'
import {
  ageBattement,
  battementFrais,
  daemonCourt,
  ditTunnel,
  etatBot,
  LIBELLE_BOT,
  PERIODE_BATTEMENT_MS,
  resumeBot,
  SEUIL_MUET_MS,
  tunnelCourt,
} from './format'
import type { Bot } from './types'

const MAINTENANT = 1_796_800_000_000

/** Un bot dans la forme que le site manipule, avec le contrat CANA-77 rempli par défaut. */
function bot(partiel: Partial<Bot> = {}): Bot {
  return {
    botId: 'guevarino',
    uid: '2093638339008193',
    name: 'Guevariño',
    allianceId: 'b257a8168c6d486e8f95e551836d2b1a',
    tag: 'AZHO',
    server: 8193,
    device: '127.0.0.1:16480',
    httpPort: 8779,
    status: 'idle',
    currentTask: null,
    lastHeartbeat: MAINTENANT - 60_000,
    capabilities: ['search', 'tasks', 'hunt'],
    daemonOk: true,
    tunnel: { ok: true, phase: 'ok', at: MAINTENANT - 60_000 },
    apkVersion: '0.6.37',
    source: 'apk',
    lastPublishAt: null,
    inscritAt: null,
    ...partiel,
  }
}

// ───────────────────────────────────────────────── le seuil, et d'où il vient

describe('le seuil du silence suit la période du battement', () => {
  it('vaut deux périodes, et la période est celle de l’APK (5 mn)', () => {
    expect(PERIODE_BATTEMENT_MS).toBe(300_000)
    expect(SEUIL_MUET_MS).toBe(2 * PERIODE_BATTEMENT_MS)
  })

  it('NE VAUT PLUS 60 s — c’est précisément le bug de Guevariño', () => {
    // Un bot qui vient de battre il y a 4 mn est sain : à l'ancien seuil, il était muet.
    const guevarino = bot({ lastHeartbeat: MAINTENANT - 4 * 60_000 })
    expect(MAINTENANT - (guevarino.lastHeartbeat as number)).toBeGreaterThan(60_000)
    expect(etatBot(guevarino, MAINTENANT)).toBe('disponible')
  })

  it('laisse passer UN battement manqué, et pas deux', () => {
    expect(battementFrais(bot({ lastHeartbeat: MAINTENANT - SEUIL_MUET_MS + 1 }), MAINTENANT)).toBe(true)
    expect(battementFrais(bot({ lastHeartbeat: MAINTENANT - SEUIL_MUET_MS }), MAINTENANT)).toBe(true)
    expect(battementFrais(bot({ lastHeartbeat: MAINTENANT - SEUIL_MUET_MS - 1 }), MAINTENANT)).toBe(false)
  })
})

// ────────────────────────────────────────────────── les cinq états, un par un

describe('etatBot — les cinq états, et ce que chacun affirme', () => {
  it('actif : il bat, son tunnel passe, il travaille', () => {
    expect(etatBot(bot({ status: 'busy', currentTask: 'abc' }), MAINTENANT)).toBe('actif')
  })

  it('disponible : il bat, son tunnel passe, il attend', () => {
    expect(etatBot(bot(), MAINTENANT)).toBe('disponible')
  })

  it('dégradé : il bat ET rapporte que son tunnel ne passe pas', () => {
    const creux = bot({ tunnel: { ok: false, phase: 'creux', at: MAINTENANT } })
    const absent = bot({ tunnel: { ok: false, phase: 'absent', at: MAINTENANT } })
    expect(etatBot(creux, MAINTENANT)).toBe('degrade')
    expect(etatBot(absent, MAINTENANT)).toBe('degrade')
  })

  it('muet : plus rien depuis plus de deux périodes', () => {
    expect(etatBot(bot({ lastHeartbeat: MAINTENANT - 12 * 60_000 }), MAINTENANT)).toBe('muet')
  })

  it('jamais vu : aucun battement n’a JAMAIS été écrit', () => {
    expect(etatBot(bot({ lastHeartbeat: null, tunnel: null }), MAINTENANT)).toBe('jamais-vu')
  })

  it('LE DAEMON NE FAIT PLUS D’ÉTAT : il bat, son tunnel passe, daemon coupé ⇒ disponible', () => {
    // CANA-81, le cas exact du poste de Canard : le daemon est à l'arrêt EXPRÈS. Un bot
    // joignable ne doit pas s'afficher comme une panne pour autant.
    expect(etatBot(bot({ daemonOk: false }), MAINTENANT)).toBe('disponible')
    expect(etatBot(bot({ daemonOk: false, status: 'busy' }), MAINTENANT)).toBe('actif')
  })
})

describe('etatBot — le bot auto-inscrit (2026-12-15)', () => {
  it('sans battement mais avec une publication : « publie », pas « jamais vu »', () => {
    expect(etatBot(bot({ lastHeartbeat: null, lastPublishAt: MAINTENANT - 3_600_000 }), MAINTENANT)).toBe('publie')
  })
  it('sans battement ni publication : toujours « jamais vu »', () => {
    expect(etatBot(bot({ lastHeartbeat: null, lastPublishAt: null }), MAINTENANT)).toBe('jamais-vu')
  })
})

describe('etatBot — l’ordre de décision, qui est tout le sujet', () => {
  it('LE SILENCE PASSE AVANT LE TUNNEL : un vieux constat « ok » ne rend pas un bot muet actif', () => {
    const vieux = bot({
      lastHeartbeat: MAINTENANT - 30 * 60_000,
      tunnel: { ok: true, phase: 'ok', at: MAINTENANT - 30 * 60_000 },
    })
    expect(etatBot(vieux, MAINTENANT)).toBe('muet')
  })

  it('« JAMAIS VU » PASSE AVANT « MUET » : les deux n’appellent pas le même geste', () => {
    expect(etatBot(bot({ lastHeartbeat: null }), MAINTENANT)).toBe('jamais-vu')
    expect(etatBot(bot({ lastHeartbeat: MAINTENANT - 86_400_000 }), MAINTENANT)).toBe('muet')
  })

  it('LE TUNNEL PASSE AVANT `status` : un bot `busy` au tunnel à terre est dégradé, pas actif', () => {
    const b = bot({ status: 'busy', tunnel: { ok: false, phase: 'absent', at: MAINTENANT } })
    expect(etatBot(b, MAINTENANT)).toBe('degrade')
  })

  it('UN `tunnel` ABSENT NE DÉGRADE RIEN — on ne dégrade que sur un `false` écrit', () => {
    expect(etatBot(bot({ tunnel: null }), MAINTENANT)).toBe('disponible')
    expect(etatBot(bot({ tunnel: null, status: 'busy' }), MAINTENANT)).toBe('actif')
  })

  it('le tunnel décide seul : un daemon arrêté n’ajoute ni ne retire rien à un tunnel à terre', () => {
    const b = bot({ daemonOk: false, tunnel: { ok: false, phase: 'creux', at: MAINTENANT } })
    expect(etatBot(b, MAINTENANT)).toBe('degrade')
  })

  it('UN DAEMON ARRÊTÉ NE CHANGE AUCUN ÉTAT — il est lu à côté, jamais dans la couleur', () => {
    // La preuve par les cinq : pour chaque situation, couper le daemon laisse l'état
    // identique. C'est exactement ce que la carte promet en l'écrivant à part.
    const situations = [
      bot(),
      bot({ status: 'busy' }),
      bot({ tunnel: { ok: false, phase: 'absent', at: MAINTENANT } }),
      bot({ lastHeartbeat: MAINTENANT - 30 * 60_000 }),
      bot({ lastHeartbeat: null, tunnel: null }),
    ]
    for (const b of situations) {
      expect(etatBot({ ...b, daemonOk: false }, MAINTENANT)).toBe(
        etatBot({ ...b, daemonOk: true }, MAINTENANT),
      )
    }
  })
})

// ───────────────────────────────────── les deux faits de l'appareil, séparés

describe('resumeBot — « Tunnel ok · Daemon à l’arrêt », deux faits et pas un verdict', () => {
  it('écrit la ligne demandée par CANA-81, mot pour mot', () => {
    expect(resumeBot(bot({ daemonOk: false }))).toBe('Tunnel ok · Daemon à l’arrêt')
  })

  it('dit le daemon vivant quand il l’est, sans rien promettre de plus', () => {
    expect(resumeBot(bot())).toBe('Tunnel ok · Daemon vivant')
  })

  it('garde les deux faits SÉPARÉS : l’un ne se déduit jamais de l’autre', () => {
    expect(resumeBot(bot({ tunnel: { ok: false, phase: 'absent', at: null } }))).toBe(
      'Tunnel à terre · Daemon vivant',
    )
    expect(
      resumeBot(bot({ daemonOk: false, tunnel: { ok: false, phase: 'creux', at: null } })),
    ).toBe('Tunnel à terre · Daemon à l’arrêt')
  })

  it('un bloc `tunnel` absent reste une absence, même dans l’étiquette courte', () => {
    expect(tunnelCourt(bot({ tunnel: null }))).toBe('Tunnel non publié')
    expect(tunnelCourt(bot({ tunnel: null })).toLowerCase()).not.toContain('terre')
  })

  it('ne conclut pas sur le bot : « à l’arrêt », jamais « hors-ligne » ni « KO »', () => {
    const dit = `${daemonCourt(bot({ daemonOk: false }))} ${daemonCourt(bot())}`.toLowerCase()
    expect(dit).not.toContain('hors')
    expect(dit).not.toContain('ko')
  })
})

describe('LIBELLE_BOT — le vocabulaire ne conclut pas à la place de qui lit', () => {
  it('n’écrit JAMAIS « hors-ligne » : un silence n’est pas une mort constatée', () => {
    expect(Object.values(LIBELLE_BOT).join(' ').toLowerCase()).not.toContain('hors-ligne')
    expect(Object.values(LIBELLE_BOT).join(' ').toLowerCase()).not.toContain('hors ligne')
  })

  it('dit « Muet » pour un silence et « Jamais vu » pour une absence totale', () => {
    expect(LIBELLE_BOT.muet).toBe('Muet')
    expect(LIBELLE_BOT['jamais-vu']).toBe('Jamais vu')
  })

  it('nomme le seul état où une panne est constatée', () => {
    expect(LIBELLE_BOT.degrade).toBe('Tunnel à terre')
  })
})

// ─────────────────────────────────────────── l'âge, qui se propage sans mentir

describe('ageBattement — `null` se propage au lieu de devenir un grand nombre', () => {
  it('mesure l’âge d’un battement existant', () => {
    expect(ageBattement(bot({ lastHeartbeat: MAINTENANT - 90_000 }), MAINTENANT)).toBe(90_000)
  })

  it('rend `null` quand il n’y a jamais eu de battement', () => {
    expect(ageBattement(bot({ lastHeartbeat: null }), MAINTENANT)).toBeNull()
  })

  it('ne rend jamais d’âge négatif quand l’horloge du bot avance sur la nôtre', () => {
    expect(ageBattement(bot({ lastHeartbeat: MAINTENANT + 30_000 }), MAINTENANT)).toBe(0)
  })
})

// ────────────────────────────────── la lecture du document, champ par champ

describe('enTunnel — le contrat CANA-77, lu sans rien inventer', () => {
  it('lit les trois champs du bloc', () => {
    expect(enTunnel({ ok: true, phase: 'ok', at: { toMillis: () => MAINTENANT } })).toEqual({
      ok: true,
      phase: 'ok',
      at: MAINTENANT,
    })
  })

  it('accepte les trois phases du contrat, et SEULEMENT celles-là', () => {
    expect(enTunnel({ ok: false, phase: 'creux' })?.phase).toBe('creux')
    expect(enTunnel({ ok: false, phase: 'absent' })?.phase).toBe('absent')
    // Une phase hors contrat n'est pas recopiée : `ok` fait foi, et on ne nomme pas une
    // phase qu'on ne sait pas traduire.
    expect(enTunnel({ ok: false, phase: 'bidule' })?.phase).toBeNull()
  })

  it('rend `null` quand le bloc est absent — PAS `{ ok: false }`', () => {
    expect(enTunnel(undefined)).toBeNull()
    expect(enTunnel(null)).toBeNull()
    expect(enTunnel('ok')).toBeNull()
  })

  it('rend `null` quand le bloc existe sans son booléen : il ne tranche rien', () => {
    expect(enTunnel({ phase: 'ok', at: MAINTENANT })).toBeNull()
  })

  it('accepte un bloc sans `at` : un constat non daté reste un constat', () => {
    expect(enTunnel({ ok: true, phase: 'ok' })).toEqual({ ok: true, phase: 'ok', at: null })
  })
})

describe('enBot — les champs d’appareil arrivent, et leur absence reste une absence', () => {
  it('lit `tunnel`, `lastHeartbeat`, `apkVersion` et `source` du document', () => {
    const b = enBot('guevarino', {
      uid: '2093638339008193',
      name: 'Guevariño',
      lastHeartbeat: { toMillis: () => MAINTENANT },
      tunnel: { ok: true, phase: 'ok', at: { toMillis: () => MAINTENANT } },
      apkVersion: '0.6.38',
      source: 'apk',
      daemonOk: true,
      status: 'idle',
    })
    expect(b.lastHeartbeat).toBe(MAINTENANT)
    expect(b.tunnel).toEqual({ ok: true, phase: 'ok', at: MAINTENANT })
    expect(b.apkVersion).toBe('0.6.38')
    expect(b.source).toBe('apk')
    expect(etatBot(b, MAINTENANT)).toBe('disponible')
  })

  it('UN `lastHeartbeat` ABSENT DEVIENT `null`, PAS `0` — sinon « jamais vu » se lirait « muet depuis 1970 »', () => {
    const b = enBot('phare', { uid: '2093641455001524', name: 'Phare' })
    expect(b.lastHeartbeat).toBeNull()
    expect(etatBot(b, MAINTENANT)).toBe('jamais-vu')
  })

  it('un document d’APK ancienne, sans bloc `tunnel`, n’est pas dégradé pour autant', () => {
    const b = enBot('vieux', {
      uid: '2093638401001524',
      lastHeartbeat: { toMillis: () => MAINTENANT - 60_000 },
      daemonOk: true,
      status: 'busy',
    })
    expect(b.tunnel).toBeNull()
    expect(b.apkVersion).toBe('')
    expect(etatBot(b, MAINTENANT)).toBe('actif')
  })
})

describe('ditTunnel — y compris quand le site ne sait rien', () => {
  it('traduit les trois phases en mots du projet', () => {
    expect(ditTunnel(bot({ tunnel: { ok: true, phase: 'ok', at: null } }))).toContain('monté')
    expect(ditTunnel(bot({ tunnel: { ok: false, phase: 'creux', at: null } }))).toContain(
      'ne répond plus',
    )
    expect(ditTunnel(bot({ tunnel: { ok: false, phase: 'absent', at: null } }))).toBe('pas monté')
  })

  it('dit que le champ n’est pas publié plutôt que d’affirmer une panne', () => {
    const dit = ditTunnel(bot({ tunnel: null }))
    expect(dit).toContain('non publié')
    expect(dit).not.toContain('terre')
  })

  it('s’appuie sur `ok` quand la phase manque', () => {
    expect(ditTunnel(bot({ tunnel: { ok: false, phase: null, at: null } }))).toContain('ne passe pas')
  })
})
