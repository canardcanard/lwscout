/**
 * LE BROUILLON DE LA PAGE TRAIN — objectifs, économie, modes du jour, dérogations.
 * (Le T1 s'importe depuis la page Puissance : `reglages/t1.ts`.)
 *
 * ── BROUILLON LOCAL, ENREGISTREMENT EXPLICITE ───────────────────────────────────────
 *
 * Chaque saisie est gardée tout de suite dans le `localStorage` (rien ne se perd en
 * rechargeant la page), mais elle ne part dans Firestore QUE sur le bouton « Enregistrer »
 * (`data/trainFirestore.ts`) : une écriture par validation, pas une par case cochée.
 *
 * Un dossier par ALLIANCE et par LIGUE (clé `<alliance>|<ligue>`), avec :
 *   • `brouillon` — ce que l'écran montre et modifie ;
 *   • `base`      — la dernière version enregistrée connue (pour « Annuler ») ;
 *   • `sale`      — vrai dès qu'une saisie n'est pas encore enregistrée.
 *
 * À l'ouverture d'une ligue, le document Firestore est lu UNE fois par visite. S'il existe
 * et que le brouillon n'a rien d'inenregistré, il le remplace ; sinon le brouillon est
 * gardé (et l'écran dit qu'il reste des modifications à enregistrer).
 *
 * Un stockage refusé ne lève jamais : le brouillon vaut alors pour la session.
 */

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { expliqueErreur } from '../data/sourceFirestore'
import { redeclare } from '../data/declaration'
import { projetFirebase } from '../data/firebase'
import { parametrageVide, type CaseTrain } from '../data/flotte'
import { OBJECTIFS_DEFAUT, reglageVide, type ModeJour, type ReglageSemaine } from '../data/train'
import {
  INELIGIBLES_MAX,
  enregistreDossier,
  lisDossier,
  type DossierLigue,
  type ResultatsLigue,
} from '../data/trainFirestore'

const CLE = 'lwscout.train.v2'

interface Entree {
  brouillon: DossierLigue
  base: DossierLigue | null
  sale: boolean
  enregistreAt: number | null
  modifieAt: number
}

type Etat = Record<string, Entree>

function lis(): Etat {
  try {
    const brut = window.localStorage.getItem(CLE)
    return brut ? (JSON.parse(brut) as Etat) : {}
  } catch {
    return {}
  }
}

let etat: Etat = typeof window === 'undefined' ? {} : lis()
const abonnes = new Set<() => void>()

function publie(suivant: Etat) {
  etat = suivant
  try {
    window.localStorage.setItem(CLE, JSON.stringify(etat))
  } catch {
    /* navigation privée stricte : le brouillon vaut pour la session */
  }
  for (const f of abonnes) f()
}

const abonne = (f: () => void) => {
  abonnes.add(f)
  const surStockage = (e: StorageEvent) => {
    if (e.key === CLE) {
      etat = lis()
      f()
    }
  }
  window.addEventListener('storage', surStockage)
  return () => {
    abonnes.delete(f)
    window.removeEventListener('storage', surStockage)
  }
}

const cleDe = (alliance: string, ligue: number) => `${alliance}|${ligue}`

// ──────────────────────────────────────────── les horaires, propres à l'ALLIANCE

/*
 * LES DEUX HORAIRES DE LA FLOTTE APPARTIENNENT À L'ALLIANCE, PAS À LA LIGUE (demande
 * d'Anthony, 2026-12-20 : « modifiable, non lié à la semaine mais à l'alliance »).
 *
 * Le document Firestore reste celui d'une ligue (`train/<alliance>_S<ligue>`, et ses règles
 * figent `trains.horaires`) : on n'ajoute donc AUCUN champ. Les libellés vivent ici, une
 * entrée par alliance datée de sa dernière modification ; chaque dossier qu'on enregistre
 * les emporte, et à la lecture d'un dossier plus récent que notre entrée, ce sont les siens
 * qui l'emportent. Le libellé le plus récent de l'alliance gagne, quelle que soit la ligue.
 */
const CLE_HORAIRES = 'lwscout.train.horaires.v1'

interface HorairesAlliance {
  horaires: string[]
  at: number
}

function lisHoraires(): Record<string, HorairesAlliance> {
  try {
    const brut = window.localStorage.getItem(CLE_HORAIRES)
    return brut ? (JSON.parse(brut) as Record<string, HorairesAlliance>) : {}
  } catch {
    return {}
  }
}

let horairesParAlliance: Record<string, HorairesAlliance> =
  typeof window === 'undefined' ? {} : lisHoraires()

function publieHoraires(suivant: Record<string, HorairesAlliance>) {
  horairesParAlliance = suivant
  try {
    window.localStorage.setItem(CLE_HORAIRES, JSON.stringify(suivant))
  } catch {
    /* la session seule */
  }
  for (const f of abonnes) f()
}

const vides = (h: string[] | undefined) => !h || h.every((x) => !x)

/** Les deux libellés de l'alliance : les siens, sinon ceux du dossier le plus récent. */
export function horairesAlliance(alliance: string): string[] {
  const propre = horairesParAlliance[alliance]
  if (propre) return [0, 1].map((i) => propre.horaires[i] ?? '')
  const voisin = Object.entries(etat)
    .filter(([k, e]) => k.startsWith(`${alliance}|`) && !vides(e.brouillon.trains?.horaires))
    .sort(([, a], [, b]) => Math.max(b.enregistreAt ?? 0, b.modifieAt) - Math.max(a.enregistreAt ?? 0, a.modifieAt))[0]
  const h = voisin?.[1].brouillon.trains?.horaires ?? []
  return [0, 1].map((i) => h[i] ?? '')
}

/** Adopte les libellés d'un dossier lu en base, s'il est plus récent que les nôtres. */
function adopteHoraires(alliance: string, dossier: DossierLigue, at: number | null) {
  const h = dossier.trains?.horaires
  if (vides(h) || at === null) return
  const actuel = horairesParAlliance[alliance]
  if (actuel && actuel.at >= at) return
  publieHoraires({ ...horairesParAlliance, [alliance]: { horaires: [0, 1].map((i) => h![i] ?? ''), at } })
}

export function useHorairesAlliance(alliance: string): string[] {
  const propre = useSyncExternalStore(abonne, () => horairesParAlliance[alliance])
  const tout = useSyncExternalStore(abonne, () => etat)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => horairesAlliance(alliance), [alliance, propre, tout])
}

/** Un dossier neuf : les objectifs repris du dossier le plus récent de l'alliance. */
function dossierNeuf(alliance: string): DossierLigue {
  const voisins = Object.entries(etat)
    .filter(([k]) => k.startsWith(`${alliance}|`))
    .sort(([, a], [, b]) => b.modifieAt - a.modifieAt)
  return {
    objectifs: [...(voisins[0]?.[1].brouillon.objectifs ?? OBJECTIFS_DEFAUT)],
    semaines: {},
    trains: parametrageVide(),
    // Un ancien membre le reste d'une ligue à l'autre.
    ineligibles: [...(voisins[0]?.[1].brouillon.ineligibles ?? [])],
  }
}

const entreeDe = (alliance: string, ligue: number): Entree | undefined =>
  etat[cleDe(alliance, ligue)]

function modifie(alliance: string, ligue: number, f: (d: DossierLigue) => DossierLigue) {
  const k = cleDe(alliance, ligue)
  const e = etat[k]
  const brouillon = f(e?.brouillon ?? dossierNeuf(alliance))
  publie({
    ...etat,
    [k]: {
      brouillon,
      base: e?.base ?? null,
      sale: true,
      enregistreAt: e?.enregistreAt ?? null,
      modifieAt: Date.now(),
    },
  })
}

// ──────────────────────────────────────────────────────────────── lecture

export function useDossier(alliance: string, ligue: number): DossierLigue {
  const e = useSyncExternalStore(abonne, () => entreeDe(alliance, ligue))
  const [neuf] = useState(() => dossierNeuf(alliance))
  const horaires = useHorairesAlliance(alliance)
  const d = e?.brouillon ?? neuf
  // Les libellés des horaires sont ceux de l'ALLIANCE, quelle que soit la ligue ouverte.
  return useMemo(
    () => ({ ...d, trains: { ...(d.trains ?? parametrageVide()), horaires } }),
    [d, horaires],
  )
}

export function useReglageSemaine(alliance: string, ligue: number, iso: string): ReglageSemaine {
  return useDossier(alliance, ligue).semaines[iso] ?? REGLAGE_VIDE
}
export const REGLAGE_VIDE = reglageVide()

// ──────────────────────────────────────────────────────────────── saisies

export const fixeObjectif = (alliance: string, ligue: number, jour: number, v: number | null) =>
  modifie(alliance, ligue, (d) => {
    const objectifs = [...d.objectifs]
    objectifs[jour] = v
    return { ...d, objectifs }
  })

function modifieSemaine(
  alliance: string,
  ligue: number,
  iso: string,
  f: (r: ReglageSemaine) => ReglageSemaine,
) {
  modifie(alliance, ligue, (d) => ({
    ...d,
    semaines: { ...d.semaines, [iso]: f(d.semaines[iso] ?? reglageVide()) },
  }))
}

export const fixeEco = (alliance: string, ligue: number, iso: string, eco: number | null) =>
  modifieSemaine(alliance, ligue, iso, (r) => ({ ...r, eco }))

export const fixeMode = (
  alliance: string,
  ligue: number,
  iso: string,
  jour: number,
  mode: ModeJour,
) =>
  modifieSemaine(alliance, ligue, iso, (r) => {
    const modes = [...r.modes]
    modes[jour] = mode
    return { ...r, modes }
  })

export const basculeDerogation = (
  alliance: string,
  ligue: number,
  iso: string,
  uid: string,
  jour: number,
) =>
  modifieSemaine(alliance, ligue, iso, (r) => {
    const cases = [...(r.derogations[uid] ?? Array(6).fill(false))]
    cases[jour] = !cases[jour]
    return { ...r, derogations: { ...r.derogations, [uid]: cases } }
  })

/**
 * Le libellé d'un des deux horaires de la flotte — pour TOUTE l'alliance. Le dossier de la
 * ligue ouverte passe en brouillon : c'est lui qui portera les libellés au prochain
 * « Enregistrer ».
 */
export function fixeHoraire(alliance: string, ligue: number, horaire: number, texte: string) {
  const horaires = horairesAlliance(alliance)
  horaires[horaire] = texte.slice(0, 20)
  publieHoraires({ ...horairesParAlliance, [alliance]: { horaires, at: Date.now() } })
  modifie(alliance, ligue, (d) => {
    const t = d.trains ?? parametrageVide()
    return { ...d, trains: { ...t, horaires: [...horaires] } }
  })
}

/** Remplace TOUTES les cases de la flotte (le bouton « Appliquer le modèle »). */
export const fixeCases = (alliance: string, ligue: number, cases: Record<string, CaseTrain>) =>
  modifie(alliance, ligue, (d) => ({
    ...d,
    trains: { ...(d.trains ?? parametrageVide()), cases: { ...cases } },
  }))

/** Coche ou décoche un membre dans l'onglet « Membres » : décoché = hors de la flotte. */
export const basculeEligible = (alliance: string, ligue: number, uid: string) =>
  modifie(alliance, ligue, (d) => {
    const actuels = d.ineligibles ?? []
    const ineligibles = actuels.includes(uid)
      ? actuels.filter((u) => u !== uid)
      : [...actuels, uid].slice(0, INELIGIBLES_MAX)
    return { ...d, ineligibles }
  })

/** Pose (ou vide, avec `null`) une case de la flotte. */
export const fixeCase = (alliance: string, ligue: number, cle: string, c: CaseTrain | null) =>
  modifie(alliance, ligue, (d) => {
    const t = d.trains ?? parametrageVide()
    const cases = { ...t.cases }
    if (c) cases[cle] = c
    else delete cases[cle]
    return { ...d, trains: { ...t, cases } }
  })

// ──────────────────────────────────────────────────────── la synchronisation Firestore

export type EtatSauvegarde =
  | { etat: 'lecture' }
  | { etat: 'pret' }
  | { etat: 'enregistrement' }
  | { etat: 'erreur'; message: string }

/** Un refus d'écriture se dit avec son remède : ce n'est pas le message de lecture. */
function erreurEcriture(err: unknown): string {
  const code = (err as { code?: string } | null)?.code ?? ''
  if (code.endsWith('permission-denied')) {
    return (
      `Enregistrement refusé par les règles Firestore (${code}) sur ` +
      `${projetFirebase() ?? '(projet inconnu)'} : soit ton accès n’est pas reconnu ` +
      '(UID non déclaré, ou ni R4/R5 ni dérogation dans cette alliance), soit les règles ' +
      'déployées sont anciennes. Le brouillon est gardé dans ce navigateur, rien n’est perdu.'
    )
  }
  return `Enregistrement impossible — ${expliqueErreur(err)}\nLe brouillon est gardé dans ce navigateur.`
}

// Les dossiers déjà lus pendant cette visite : un aller-retour par ligue, pas par rendu.
const dejaLus = new Set<string>()

/**
 * LIT LE DOSSIER ENREGISTRÉ d'une ligue, une fois par visite. Sert à `useSauvegarde` et aux
 * pages qui ne font que LIRE le réglage (VS, accueil) : sans elle, un membre qui n'est pas
 * admin n'aurait jamais vu le plafond de la semaine.
 */
function useLectureDossier(alliance: string, ligue: number): [EtatSauvegarde, (e: EtatSauvegarde) => void] {
  const k = cleDe(alliance, ligue)
  const [statut, setStatut] = useState<EtatSauvegarde>(
    dejaLus.has(k) ? { etat: 'pret' } : { etat: 'lecture' },
  )

  useEffect(() => {
    if (!alliance || !ligue || dejaLus.has(k)) {
      setStatut({ etat: 'pret' })
      return
    }
    let vivant = true
    setStatut({ etat: 'lecture' })
    lisDossier(alliance, ligue)
      .then((lu) => {
        dejaLus.add(k)
        if (lu) adopteHoraires(alliance, lu.dossier, lu.enregistreAt)
        if (!vivant && !lu) return
        if (lu) {
          const actuel = etat[k]
          publie({
            ...etat,
            [k]: actuel?.sale
              ? { ...actuel, base: lu.dossier, enregistreAt: lu.enregistreAt }
              : {
                  brouillon: lu.dossier,
                  base: lu.dossier,
                  sale: false,
                  enregistreAt: lu.enregistreAt,
                  modifieAt: actuel?.modifieAt ?? 0,
                },
          })
        }
        if (vivant) setStatut({ etat: 'pret' })
      })
      .catch((err) => {
        if (!vivant) return
        const code = (err as { code?: string } | null)?.code ?? ''
        setStatut({
          etat: 'erreur',
          message: code.endsWith('permission-denied')
            ? 'Lecture de `train` refusée par les règles Firestore : la collection n’est pas ' +
              'encore déployée. Le brouillon de ce navigateur est affiché.'
            : 'La ligue est inexistante en base, aucune attribution possible.',
        })
      })
    return () => {
      vivant = false
    }
  }, [alliance, ligue, k])

  return [statut, setStatut]
}

/** Le dossier entier d'une ligue, en LECTURE SEULE, après lecture du dossier enregistré. */
export function useDossierLu(alliance: string, ligue: number): DossierLigue {
  useLectureDossier(alliance, ligue)
  return useDossier(alliance, ligue)
}

/** Le réglage d'une semaine, en LECTURE SEULE, après lecture du dossier enregistré. */
export function useReglageSemaineLu(alliance: string, ligue: number, iso: string): ReglageSemaine {
  return useDossierLu(alliance, ligue).semaines[iso] ?? REGLAGE_VIDE
}

/**
 * L'ÉTAT DE LA SAUVEGARDE D'UN DOSSIER, et les deux gestes : enregistrer, annuler.
 *
 * `resultats` est demandé au moment d'enregistrer (le tableau calculé des semaines de la
 * ligue) : ils partent avec les réglages, pour qu'une autre page puisse les relire sans
 * refaire le calcul.
 */
export function useSauvegarde(alliance: string, ligue: number) {
  const k = cleDe(alliance, ligue)
  const e = useSyncExternalStore(abonne, () => etat[k])
  const [statut, setStatut] = useLectureDossier(alliance, ligue)

  const enregistre = useCallback(
    async (resultats: ResultatsLigue): Promise<boolean> => {
      const brut = etat[k]?.brouillon ?? dossierNeuf(alliance)
      // Le dossier enregistré emporte les libellés de l'alliance, pas ceux de sa ligue.
      const brouillon: DossierLigue = {
        ...brut,
        trains: { ...(brut.trains ?? parametrageVide()), horaires: horairesAlliance(alliance) },
      }
      setStatut({ etat: 'enregistrement' })
      try {
        await redeclare(alliance)
        await enregistreDossier(alliance, ligue, brouillon, resultats)
        const actuel = etat[k]
        publie({
          ...etat,
          [k]: {
            brouillon,
            base: brouillon,
            // Une saisie arrivée PENDANT l'écriture reste à enregistrer.
            sale: Boolean(actuel && actuel.brouillon !== brut),
            enregistreAt: Date.now(),
            modifieAt: actuel?.modifieAt ?? Date.now(),
          },
        })
        setStatut({ etat: 'pret' })
        return true
      } catch (err) {
        setStatut({ etat: 'erreur', message: erreurEcriture(err) })
        return false
      }
    },
    [alliance, ligue, k],
  )

  const annule = useCallback(() => {
    const actuel = etat[k]
    if (!actuel) return
    if (actuel.base)
      publie({
        ...etat,
        [k]: { ...actuel, brouillon: actuel.base, sale: false },
      })
    else {
      const suivant = { ...etat }
      delete suivant[k]
      publie(suivant)
    }
  }, [k])

  return {
    statut,
    sale: e?.sale ?? false,
    enregistreAt: e?.enregistreAt ?? null,
    aUneBase: Boolean(e?.base),
    enregistre,
    annule,
  }
}
