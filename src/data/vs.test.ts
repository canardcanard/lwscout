/**
 * LE SUIVI VS, VÉRIFIÉ SUR LA FORME RÉELLE DE L'ARCHIVE.
 *
 * Les documents forgés ici copient `files/vs_semaines.json` relevé en vol le 2026-12-09
 * (royaume 8193, semaine 50, AZHO contre TsWs) : mêmes clés, mêmes types, même présence
 * d'un `jours.total` à côté des jours numérotés. Un test écrit sur une forme inventée ne
 * prouverait que la cohérence du test avec lui-même.
 *
 * Ce qui est vérifié ici, c'est ce qui FAIT MENTIR UN ÉCRAN quand on se trompe :
 *   • grouper les alliances par tag plutôt que par `alliance_id` ;
 *   • prendre un jour non joué (scores tous à zéro) pour un jour joué ;
 *   • recalculer le total par-dessus celui que le jeu publie ;
 *   • marquer un camp quand le document ne dit pas lequel est le nôtre.
 */

import { describe, expect, it } from 'vitest'
import {
  CLES_JOURS,
  VS_TOTAL,
  adverseDe,
  allianceRetenue,
  alliancesDuReleve,
  alliancesPubliantes,
  cleAlliance,
  classement,
  cumulCalcule,
  joursManquants,
  libelleAlliancePubliante,
  libelleJour,
  libelleSemaine,
  nomJour,
  parSemaineDecroissante,
  releveDe,
  releveVide,
  semainesDe,
  sommeScores,
} from './vs'
import { enSemaineVs, semaineDuDocId } from './sourceFirestore'
import type { JoueurVs, ReleveVs, SemaineVs } from './types'

// ─────────────────────────────────────────────────── les étalons, forgés à la main

const AZHO = 'b257a8168c6d486e8f95e551836d2b1a'
const TSWS = '58d3aa0d34b74f4aabe7e81005ed02d1'

/** Un joueur, dans la forme EXACTE de l'archive : huit clés, pas une de plus. */
function j(rang: number, uid: string, nom: string, score: number, cote: 'azho' | 'tsws'): JoueurVs {
  return cote === 'azho'
    ? { rang, uid, nom, score, tag: 'AZHO', alliance: 'Ashbourne Hounds', alliance_id: AZHO, serveur: 1562 }
    : { rang, uid, nom, score, tag: 'TsWs', alliance: 'The Silent Warriors', alliance_id: TSWS, serveur: 1524 }
}

function releve(jour: number | null, type: number, quand: number, joueurs: JoueurVs[]): ReleveVs {
  return { jour, type, quand, somme: sommeScores(joueurs), joueurs }
}

const LUNDI = releve(1, 0, 1_796_694_354, [
  j(1, 'u-bad', 'badbob19', 79_704_381, 'azho'),
  j(2, 'u-val', 'Valmax', 59_754_077, 'tsws'),
  j(3, 'u-jes', 'Jesusxela17', 58_745_584, 'azho'),
  j(4, 'u-eas', '01Easykill', 41_046_884, 'tsws'),
])

const MARDI = releve(2, 0, 1_796_747_903, [
  j(1, 'u-bad', 'badbob19', 40_000_000, 'azho'),
  j(2, 'u-val', 'Valmax', 30_000_000, 'tsws'),
  j(3, 'u-jes', 'Jesusxela17', 20_000_000, 'azho'),
])

/**
 * LE CUMUL PUBLIÉ PAR LE JEU — volontairement DIFFÉRENT de la somme lundi + mardi.
 *
 * `u-tar` n'apparaît dans aucun jour relevé : il a marqué un jour qu'on n'a pas capté. Le
 * classement de semaine le connaît, notre addition non. C'est tout l'intérêt de ne pas
 * recalculer par-dessus.
 */
const TOTAL_PUBLIE = releve(null, 1, 1_796_771_683, [
  j(1, 'u-bad', 'badbob19', 119_704_381, 'azho'),
  j(2, 'u-val', 'Valmax', 89_754_077, 'tsws'),
  j(3, 'u-jes', 'Jesusxela17', 78_745_584, 'azho'),
  j(4, 'u-eas', '01Easykill', 41_046_884, 'tsws'),
  j(5, 'u-tar', 'Tardif', 7_000_000, 'tsws'),
])

/** Un jour NON JOUÉ : classement complet, tous les scores à zéro (étalon du 2026-12-07). */
const JEUDI_NON_JOUE = releve(4, 0, 1_796_800_000, LUNDI.joueurs.map((p) => ({ ...p, score: 0 })))

function semaineVs(partiel: Partial<SemaineVs> = {}): SemaineVs {
  return {
    id: 'ashbourne-hounds_2026_50',
    semaineIso: '2026-W50',
    royaume: 8193,
    allianceId: AZHO,
    alliance: 'Ashbourne Hounds',
    tag: 'AZHO',
    publieAt: 1_796_800_000_000,
    publiePar: 'bot-de-test',
    source: 'apk-archive',
    jours: { '1': LUNDI, '2': MARDI, total: TOTAL_PUBLIE },
    ...partiel,
  }
}

// ──────────────────────────────────────────── la traduction du document Firestore

describe('enSemaineVs — le corps est recopié, l’en-tête est normalisé', () => {
  const ts = (ms: number) => ({ toMillis: () => ms })

  const brut = {
    semaineIso: '2026-W50',
    royaume: 8193,
    allianceId: AZHO,
    alliance: 'Ashbourne Hounds',
    tag: 'AZHO',
    source: 'apk-archive',
    publieAt: ts(1_796_800_000_000),
    jours: {
      '1': {
        quand: 1_796_694_354.828,
        somme: 3_393_876_064,
        type: 0,
        jour: 1,
        joueurs: [
          {
            rang: 1,
            uid: '1913826933001562',
            nom: 'badbob19',
            score: 79_704_381,
            tag: 'AZHO',
            alliance: 'Ashbourne Hounds',
            alliance_id: AZHO,
            serveur: 1562,
          },
        ],
      },
      total: { quand: 1_796_771_683, somme: 5_964_810_796, type: 1, joueurs: [] },
    },
  }

  it('traduit `publieAt` en millisecondes et laisse `quand` en SECONDES', () => {
    const s = enSemaineVs('ashbourne-hounds_2026_50', brut)
    expect(s.publieAt).toBe(1_796_800_000_000)
    // Secondes, et avec sa fraction : c'est le `time.time()` du moteur, tel quel.
    expect(s.jours['1'].quand).toBeCloseTo(1_796_694_354.828, 3)
  })

  it('garde la somme du document — c’est elle qui tranche un jour non joué', () => {
    const s = enSemaineVs('x_2026_50', brut)
    // La somme annoncée porte sur les 197 joueurs du relevé, pas sur le seul qu'on forge
    // ici : la recalculer l'écraserait avec un chiffre plus petit, et plus faux.
    expect(s.jours['1'].somme).toBe(3_393_876_064)
  })

  it('recopie les huit clés d’un joueur sans en inventer une neuvième', () => {
    const p = enSemaineVs('x_2026_50', brut).jours['1'].joueurs[0]
    expect(Object.keys(p).sort()).toEqual(
      ['alliance', 'alliance_id', 'nom', 'rang', 'score', 'serveur', 'tag', 'uid'].sort(),
    )
    expect(p.alliance_id).toBe(AZHO)
  })

  it('déduit `jour` de la clé quand le champ manque, et `null` sur le total', () => {
    const s = enSemaineVs('x_2026_50', { jours: { '3': { joueurs: [] }, total: { joueurs: [] } } })
    expect(s.jours['3'].jour).toBe(3)
    expect(s.jours.total.jour).toBeNull()
  })

  it('dérive la semaine du docId quand le champ `semaineIso` manque', () => {
    expect(enSemaineVs('ehpad-wrgs_2026_50', {}).semaineIso).toBe('2026-W50')
    expect(semaineDuDocId('ehpad-wrgs_2026_7')).toBe('2026-W07')
    expect(semaineDuDocId('docid-sans-format')).toBe('')
  })

  it('ne tombe pas sur un document vide, tordu ou partiel', () => {
    const s = enSemaineVs('rien', {})
    expect(s.jours).toEqual({})
    expect(s.allianceId).toBe('')
    expect(s.publieAt).toBeNull()
    // `jours` qui n'est pas un objet, un jour qui n'est pas un objet, des joueurs qui ne
    // sont pas une liste : rien de tout ça ne doit jeter dans un `onSnapshot`.
    expect(enSemaineVs('x', { jours: 'oui' }).jours).toEqual({})
    expect(enSemaineVs('x', { jours: { '1': 42 } }).jours).toEqual({})
    expect(enSemaineVs('x', { jours: { '1': { joueurs: 'non' } } }).jours['1'].joueurs).toEqual([])
  })
})

// ───────────────────────────────────────────────────────── les agrégats de l'écran

describe('alliancesDuReleve — groupé par alliance_id, jamais par tag', () => {
  it('rend les deux camps du duel avec leur effectif et leur total', () => {
    const a = alliancesDuReleve(LUNDI)
    expect(a.map((x) => x.alliance_id)).toEqual([AZHO, TSWS])
    expect(a[0].total).toBe(79_704_381 + 58_745_584)
    expect(a[0].effectif).toBe(2)
    expect(a[1].total).toBe(59_754_077 + 41_046_884)
  })

  it('ne fusionne pas deux alliances homonymes de royaumes différents', () => {
    // Même tag « AZHO », deux `alliance_id` : ce sont DEUX alliances. Grouper par tag en
    // ferait une seule ligne dans le face-à-face, avec un total qui n'existe nulle part.
    const sosie = { ...j(1, 'u-x', 'Sosie', 1_000, 'azho'), alliance_id: 'autre-id' }
    const a = alliancesDuReleve(releve(1, 0, 0, [...LUNDI.joueurs, sosie]))
    expect(a.length).toBe(3)
  })

  it('rend une liste vide pour un relevé absent', () => {
    expect(alliancesDuReleve(undefined)).toEqual([])
  })
})

describe('releveVide — c’est la SOMME qui tranche, pas la longueur de la liste', () => {
  it('voit un jour non joué malgré son classement complet', () => {
    expect(JEUDI_NON_JOUE.joueurs.length).toBe(4)
    expect(releveVide(JEUDI_NON_JOUE)).toBe(true)
  })

  it('ne confond pas un jour joué avec un jour vide', () => {
    expect(releveVide(LUNDI)).toBe(false)
  })

  it('un relevé absent est vide', () => {
    expect(releveVide(undefined)).toBe(true)
  })
})

describe('le Total — celui du jeu d’abord, le nôtre en repli, et on dit lequel', () => {
  it('sert le classement de semaine publié quand le document le porte', () => {
    const { releve: r, origine } = releveDe(semaineVs(), VS_TOTAL)
    expect(origine).toBe('document')
    expect(r?.somme).toBe(TOTAL_PUBLIE.somme)
    // Le joueur qu'on n'a vu dans AUCUN jour relevé est là : c'est pour lui qu'on ne
    // recalcule pas.
    expect(r?.joueurs.some((p) => p.uid === 'u-tar')).toBe(true)
  })

  it('additionne les jours relevés quand le classement de semaine manque', () => {
    const s = semaineVs({ jours: { '1': LUNDI, '2': MARDI } })
    const { releve: r, origine } = releveDe(s, VS_TOTAL)
    expect(origine).toBe('calcule')
    expect(r?.somme).toBe(LUNDI.somme + MARDI.somme)
    // Un joueur présent les deux jours est compté UNE fois, avec ses scores additionnés.
    const bad = r?.joueurs.find((p) => p.uid === 'u-bad')
    expect(bad?.score).toBe(79_704_381 + 40_000_000)
    expect(r?.joueurs.filter((p) => p.uid === 'u-bad').length).toBe(1)
  })

  it('renumérote le cumul calculé par score décroissant', () => {
    const c = cumulCalcule(semaineVs({ jours: { '1': LUNDI, '2': MARDI } }))
    expect(c.joueurs.map((p) => p.rang)).toEqual([1, 2, 3, 4])
    expect(c.joueurs[0].score).toBeGreaterThanOrEqual(c.joueurs[1].score)
  })

  it('n’additionne PAS un jour non joué dans le cumul', () => {
    const c = cumulCalcule(semaineVs({ jours: { '1': LUNDI, '4': JEUDI_NON_JOUE } }))
    expect(c.somme).toBe(LUNDI.somme)
  })

  it('rend un cumul vide quand aucun jour n’a été relevé', () => {
    const { origine } = releveDe(semaineVs({ jours: {} }), VS_TOTAL)
    expect(origine).toBe('absent')
  })
})

describe('les camps — notre alliance vient de l’en-tête, l’adverse est constatée', () => {
  it('trouve l’adverse par `alliance_id`, pas par tag', () => {
    expect(adverseDe(semaineVs(), AZHO)?.alliance_id).toBe(TSWS)
    expect(adverseDe(semaineVs(), TSWS)?.alliance_id).toBe(AZHO)
  })

  it('ne devine aucune adverse quand le document ne dit pas laquelle est la nôtre', () => {
    expect(adverseDe(semaineVs({ allianceId: '' }), '')).toBeNull()
  })

  it('trouve l’adverse même si le jour ouvert est vide, grâce au cumul', () => {
    const s = semaineVs({ jours: { '4': JEUDI_NON_JOUE, total: TOTAL_PUBLIE } })
    expect(adverseDe(s, AZHO)?.tag).toBe('TsWs')
  })
})

describe('classement — tri par score, filtre sur les lignes seulement', () => {
  it('trie par score décroissant', () => {
    const c = classement(TOTAL_PUBLIE, '')
    expect(c.map((p) => p.score)).toEqual([...c.map((p) => p.score)].sort((a, b) => b - a))
  })

  it('ne garde que le camp demandé, sans toucher au relevé', () => {
    const c = classement(LUNDI, TSWS)
    expect(c.every((p) => p.alliance_id === TSWS)).toBe(true)
    // Le relevé d'origine n'est pas amputé : le total du duel reste celui du duel.
    expect(LUNDI.joueurs.length).toBe(4)
    expect(LUNDI.somme).toBe(sommeScores(LUNDI.joueurs))
  })
})

describe('la semaine partielle se nomme, et le sélecteur est stable', () => {
  it('liste les jours qu’aucun relevé ne couvre, jour non joué compris', () => {
    const s = semaineVs({ jours: { '1': LUNDI, '4': JEUDI_NON_JOUE } })
    expect(joursManquants(s)).toEqual(['2', '3', '4', '5', '6'])
  })

  it('ordonne les semaines de la plus récente à la plus ancienne', () => {
    const a = semaineVs({ id: 'a_2026_49', semaineIso: '2026-W49' })
    const b = semaineVs({ id: 'b_2026_50', semaineIso: '2026-W50' })
    const c = semaineVs({ id: 'c_2027_01', semaineIso: '2027-W01' })
    expect([a, c, b].sort(parSemaineDecroissante).map((s) => s.id)).toEqual([
      'c_2027_01',
      'b_2026_50',
      'a_2026_49',
    ])
  })

  it('départage deux alliances de la même semaine par docId, pour un ordre stable', () => {
    const x = semaineVs({ id: 'zzz_2026_50' })
    const y = semaineVs({ id: 'aaa_2026_50' })
    expect([x, y].sort(parSemaineDecroissante).map((s) => s.id)).toEqual([
      'aaa_2026_50',
      'zzz_2026_50',
    ])
  })
})

describe('les libellés', () => {
  it('nomme les sept sous-onglets', () => {
    expect(CLES_JOURS.map(libelleJour)).toEqual(['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Total'])
  })

  it('nomme les jours en toutes lettres pour les phrases', () => {
    expect(nomJour('3')).toBe('mercredi')
    expect(nomJour(VS_TOTAL)).toBe('total de la semaine')
  })

  it('rend une semaine ISO lisible, et ne ment pas sur ce qu’il ne comprend pas', () => {
    expect(libelleSemaine('2026-W50')).toBe('semaine 50 · 2026')
    expect(libelleSemaine('2026-W07')).toBe('semaine 7 · 2026')
    expect(libelleSemaine('')).toBe('(semaine inconnue)')
    expect(libelleSemaine('n’importe quoi')).toBe('n’importe quoi')
  })
})

// ─────────────────── le choix de l'alliance, en tête d'écran (CANA-79)
//
// Ce que ces tests protègent n'est pas « le filtre fonctionne », c'est : L'ÉCRAN NE PEUT
// PAS OUVRIR LE DUEL DES VOISINS EN SE FAISANT PASSER POUR LE NÔTRE. Deux documents de la
// semaine 50 publiés par deux alliances ont la même forme, le même numéro et les mêmes
// joueurs à l'intérieur — répartis dans l'autre sens. Rien ne signalerait l'erreur.

describe('alliancesPubliantes — les alliances distinctes de la collection', () => {
  // AZHO publie plus frais que TsWs : c'est ce qui décide de l'ordre à semaine égale.
  const azho = (iso: string, id: string) =>
    semaineVs({
      id,
      semaineIso: iso,
      allianceId: AZHO,
      alliance: 'Ashbourne Hounds',
      tag: 'AZHO',
      publieAt: 1_796_900_000_000,
    })
  const tsws = (iso: string, id: string) =>
    semaineVs({
      id,
      semaineIso: iso,
      allianceId: TSWS,
      alliance: 'The Silent Warriors',
      tag: 'TsWs',
      publieAt: 1_796_000_000_000,
    })

  it('déduplique sur `allianceId` et compte les semaines de chacune', () => {
    const a = alliancesPubliantes([
      azho('2026-W50', 'ashbourne-hounds_2026_50'),
      azho('2026-W49', 'ashbourne-hounds_2026_49'),
      tsws('2026-W50', 'the-silent-warriors_2026_50'),
    ])
    expect(a.map((x) => x.cle)).toEqual([AZHO, TSWS])
    expect(a.map((x) => x.semaines)).toEqual([2, 1])
  })

  it('ordonne par semaine la plus récente, pas par ordre alphabétique', () => {
    // TsWs publie la 51, AZHO s'arrête à la 50 : c'est TsWs qu'on vient regarder.
    const a = alliancesPubliantes([
      azho('2026-W50', 'ashbourne-hounds_2026_50'),
      tsws('2026-W51', 'the-silent-warriors_2026_51'),
    ])
    expect(a[0].cle).toBe(TSWS)
  })

  it('NE GROUPE JAMAIS SUR LE TAG : deux alliances homonymes restent deux entrées', () => {
    // Le piège du projet, au niveau de l'écran cette fois : deux royaumes, même tag.
    const autre = '0f1e2d3c4b5a69788796a5b4c3d2e1f0'
    const a = alliancesPubliantes([
      semaineVs({ id: 'azho_8193_2026_50', allianceId: AZHO, alliance: 'Ashbourne Hounds', tag: 'AZHO' }),
      semaineVs({ id: 'azho_1524_2026_50', allianceId: autre, alliance: 'Ashbourne Hounds', tag: 'AZHO' }),
    ])
    expect(a).toHaveLength(2)
  })

  it('retombe sur le nom quand le document n’a pas d’`allianceId`, sans confondre nom et id', () => {
    const a = alliancesPubliantes([
      semaineVs({ id: 'sans-id_2026_50', allianceId: '', alliance: 'Sans Id', tag: 'SIDS' }),
    ])
    expect(a[0].cle).toBe('nom:Sans Id')
    expect(a[0].allianceId).toBe('')
  })

  it('garde les documents qui ne nomment rien du tout, au lieu de les faire disparaître', () => {
    const a = alliancesPubliantes([
      semaineVs({ id: 'anonyme_2026_50', allianceId: '', alliance: '', tag: '' }),
    ])
    expect(a).toHaveLength(1)
    expect(libelleAlliancePubliante(a[0])).toBe('(alliance non nommée)')
  })

  it('complète le nom et le tag sur la première semaine qui les porte', () => {
    const a = alliancesPubliantes([
      azho('2026-W50', 'a_2026_50'),
      semaineVs({ id: 'a_2026_49', semaineIso: '2026-W49', allianceId: AZHO, alliance: '', tag: '' }),
    ])
    expect(a[0].nom).toBe('Ashbourne Hounds')
    expect(a[0].tag).toBe('AZHO')
  })
})

describe('allianceRetenue — le choix mémorisé, confronté à la collection', () => {
  const liste = () =>
    alliancesPubliantes([
      semaineVs({ id: 'azho_2026_51', semaineIso: '2026-W51', allianceId: AZHO }),
      semaineVs({ id: 'tsws_2026_50', allianceId: TSWS, alliance: 'The Silent Warriors', tag: 'TsWs' }),
    ])

  it('honore un choix mémorisé qui publie encore', () => {
    expect(allianceRetenue(liste(), TSWS)?.cle).toBe(TSWS)
  })

  it('ouvre la plus récemment publiée quand rien n’a encore été choisi', () => {
    expect(allianceRetenue(liste(), '')?.cle).toBe(AZHO)
  })

  it('retombe sur le défaut quand l’alliance mémorisée ne publie plus — sans planter', () => {
    expect(allianceRetenue(liste(), 'une-alliance-qui-a-disparu')?.cle).toBe(AZHO)
  })

  it('rend `null` sur une collection vide : il n’y a rien à retenir', () => {
    expect(allianceRetenue([], AZHO)).toBeNull()
  })
})

describe('semainesDe — le choix d’alliance filtre bien les semaines proposées', () => {
  const toutes = [
    semaineVs({ id: 'azho_2026_50', semaineIso: '2026-W50', allianceId: AZHO }),
    semaineVs({ id: 'azho_2026_49', semaineIso: '2026-W49', allianceId: AZHO }),
    semaineVs({ id: 'tsws_2026_50', semaineIso: '2026-W50', allianceId: TSWS, alliance: 'The Silent Warriors', tag: 'TsWs' }),
  ]

  it('ne garde que les documents de l’alliance retenue, les plus récents d’abord', () => {
    expect(semainesDe(toutes, AZHO).map((s) => s.id)).toEqual(['azho_2026_50', 'azho_2026_49'])
    expect(semainesDe(toutes, TSWS).map((s) => s.id)).toEqual(['tsws_2026_50'])
  })

  it('DEUX « semaine 50 » NE SE MÉLANGENT PAS — c’est tout l’objet du sélecteur', () => {
    // Sans filtre, le `.sort()` départagerait sur le docId et ouvrirait `azho_2026_50`
    // même pour qui regarde TsWs : même libellé à l'écran, l'autre camp dans le tableau.
    const retenues = semainesDe(toutes, TSWS)
    expect(retenues).toHaveLength(1)
    expect(retenues[0].allianceId).toBe(TSWS)
  })

  it('rend une liste vide pour une clé inconnue, pas la collection entière', () => {
    expect(semainesDe(toutes, 'inconnue')).toEqual([])
  })
})

describe('cleAlliance — ce sur quoi le choix est mémorisé', () => {
  it('préfère toujours l’`allianceId`, même quand le nom est présent', () => {
    expect(cleAlliance(semaineVs({ allianceId: AZHO, alliance: 'Ashbourne Hounds' }))).toBe(AZHO)
  })

  it('préfixe le nom pour qu’il ne puisse jamais passer pour un identifiant', () => {
    expect(cleAlliance(semaineVs({ allianceId: '', alliance: 'Ashbourne Hounds' }))).toBe(
      'nom:Ashbourne Hounds',
    )
  })

  it('rend une chaîne vide quand le document ne nomme rien — une absence, pas une invention', () => {
    expect(cleAlliance(semaineVs({ allianceId: '', alliance: '' }))).toBe('')
  })
})

describe('l’ordre des alliances décide du défaut — et le défaut n’est pas un pari', () => {
  it('DEUX ALLIANCES SUR LA MÊME SEMAINE : la publication la plus FRAÎCHE passe devant, pas le docId', () => {
    // `parSemaineDecroissante` départagerait sur le docId : `aaa_…` ouvrirait d'office.
    // Qui ouvre le site tomberait une fois sur deux sur le camp d'en face.
    const vieille = semaineVs({
      id: 'aaa-alliance_2026_50',
      allianceId: 'aaa',
      alliance: 'Aaa Alliance',
      tag: 'AAAA',
      publieAt: 1_796_000_000_000,
    })
    const fraiche = semaineVs({
      id: 'zzz-alliance_2026_50',
      allianceId: 'zzz',
      alliance: 'Zzz Alliance',
      tag: 'ZZZZ',
      publieAt: 1_796_900_000_000,
    })
    expect(alliancesPubliantes([vieille, fraiche]).map((a) => a.cle)).toEqual(['zzz', 'aaa'])
  })

  it('la semaine passe quand même AVANT la fraîcheur de publication', () => {
    // Republier une vieille semaine ne fait pas passer son alliance devant celle qui
    // publie la semaine en cours.
    const republiee = semaineVs({
      id: 'aaa_2026_49',
      semaineIso: '2026-W49',
      allianceId: 'aaa',
      publieAt: 1_796_900_000_000,
    })
    const courante = semaineVs({
      id: 'zzz_2026_50',
      semaineIso: '2026-W50',
      allianceId: 'zzz',
      publieAt: 1_796_000_000_000,
    })
    expect(alliancesPubliantes([republiee, courante])[0].cle).toBe('zzz')
  })

  it('reste stable quand tout est à égalité — sinon le défaut changerait à chaque instantané', () => {
    const a = semaineVs({ id: 'a_2026_50', allianceId: 'aaa', publieAt: null })
    const b = semaineVs({ id: 'b_2026_50', allianceId: 'bbb', publieAt: null })
    expect(alliancesPubliantes([a, b]).map((x) => x.cle)).toEqual(['aaa', 'bbb'])
    expect(alliancesPubliantes([b, a]).map((x) => x.cle)).toEqual(['aaa', 'bbb'])
  })

  it('retient la semaine la plus récente de chaque alliance, pas la première rencontrée', () => {
    const a = alliancesPubliantes([
      semaineVs({ id: 'azho_2026_49', semaineIso: '2026-W49', allianceId: AZHO }),
      semaineVs({ id: 'azho_2026_51', semaineIso: '2026-W51', allianceId: AZHO }),
    ])
    expect(a[0].derniereSemaine).toBe('2026-W51')
  })
})
