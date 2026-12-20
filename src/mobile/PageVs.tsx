/**
 * VS sur téléphone — le duel de la semaine : une carte par jour (on glisse pour changer de
 * jour), le pouls des six jours, puis le classement des joueurs.
 *
 * Mêmes règles que la page d'ordinateur (`vues/VueSuiviVs.tsx`) : l'alliance s'identifie
 * par `alliance_id`, jamais par le tag, et un jour sans relevé se dit au lieu d'afficher
 * des zéros.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import './classement.css'
import { duree, nombre } from '../data/format'
import { useSemainesVs } from '../data/hooks'
import { libelleLigue } from '../data/ligue'
import type { AllianceVs, ReleveVs, SemaineVs } from '../data'
import {
  CLES_JOURS,
  VS_JOURS,
  VS_TOTAL,
  adverseDe,
  alliancesDuReleve,
  cleAlliance,
  libelleJour,
  nomJour,
  releveDe,
  releveVide,
  type CleJour,
  type OrigineReleve,
} from '../data/vs'
import { formatDate, t } from '../i18n'
import { useCtx } from './selection'
import { entree, plie, pousse, Recherche, reduit, Seg, Tete, useCompte } from './briques'
import { useDefilementBorne } from './defilement'
import { useReglageSemaineLu } from '../reglages/train'
import { AlerteSemaine, ValeurPlafonnee } from '../ui/AlerteSemaine'
import { classementCompte, compteJour } from '../data/compte'
import { VideSemaine } from './VideSemaine'
import { TotalLigue } from './TotalLigue'
import { useAcces } from '../acces/Acces'
import { Sauvegarde } from './PageTrain'
import { TrainVs } from './TrainVs'
import { premierDeMesUids, useMesUids } from '../reglages/uid'
import { EspaceMaLigne, MaLigne } from '../ui/MaLigne'

type Cote = 'A' | 'W' | 'G'

/** Les deux camps d'un relevé : le nôtre (par `alliance_id`) et l'autre. */
function deuxCamps(r: ReleveVs | undefined, notreAid: string, adverseAid: string) {
  const liste = alliancesDuReleve(r)
  const a = liste.find((x) => notreAid && x.alliance_id === notreAid) ?? (notreAid ? null : liste[0] ?? null)
  const b =
    liste.find((x) => adverseAid && x.alliance_id === adverseAid) ??
    liste.find((x) => x.alliance_id !== a?.alliance_id) ??
    null
  return { a, b }
}

const pct = (x: number) => `${nombre(Math.round(x * 1000) / 10)} %`
const nomCamp = (c: AllianceVs | null) => (c ? c.nom || c.tag : '—')

function quandDit(r: ReleveVs | undefined, origine: OrigineReleve, cle: CleJour, maintenant: number): string {
  if (cle === VS_TOTAL)
    return origine === 'calcule' ? t('mobile.total-calcule') : t('mobile.total-publie')
  if (!r?.quand) return t('vs.horodatage-absent')
  const ms = r.quand * 1000
  return t('mobile.enregistre', {
    quand: formatDate(new Date(ms), { weekday: 'short', hour: '2-digit', minute: '2-digit' }),
    duree: duree(maintenant - ms),
  })
}

export function PageVs() {
  const ctx = useCtx()
  const flux = useSemainesVs()
  const semaine = useMemo(
    () =>
      flux.donnees
        .filter((s) => cleAlliance(s) === ctx.cle && s.semaineIso === ctx.ouverte)
        .sort((a, b) => (b.publieAt ?? 0) - (a.publieAt ?? 0))[0],
    [flux.donnees, ctx.cle, ctx.ouverte],
  )

  const { admin } = useAcces()
  const [vue, setVue] = useState<VueVs>('ensemble')
  const semainesVs = useMemo(() => flux.donnees.filter((s) => cleAlliance(s) === ctx.cle), [flux.donnees, ctx.cle])
  // L'Administration est celle de Train > Vs, sur la ligue et la semaine CHOISIES ici
  // (Train S41 = Vs S40). Réservée aux R4/R5.
  const enAdmin = admin && vue === 'admin'

  return (
    <div className="pgi">
      <div className="col">
        <Tete titre={t('mobile.vs-titre')} sous={t('mobile.vs-sous')} total={ctx.totalLigue} />
        {admin && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
            <Seg<VueVs>
              label="Vs"
              role="tablist"
              taille={14}
              options={[
                ['ensemble', t('vs.vue-ensemble')],
                ['admin', t('vs.vue-admin')],
              ]}
              valeur={vue}
              surChoix={setVue}
            />
            {enAdmin && <Sauvegarde alliance={ctx.cle} ligue={ctx.ligue} semaines={semainesVs} />}
          </div>
        )}
        {enAdmin ? (
          <div className="pile">
            <TrainVs alliance={ctx.cle} ligue={ctx.ligue} iso={ctx.ouverte} semainesVs={semainesVs} actif={ctx.page === 'vs'} />
          </div>
        ) : ctx.totalLigue ? (
          <TotalLigue semaines={flux.donnees} chargement={flux.statut === 'chargement'} />
        ) : semaine ? (
          <Semaine key={semaine.id} semaine={semaine} />
        ) : (
          <SemaineVide chargement={flux.statut === 'chargement'} />
        )}
      </div>
    </div>
  )
}

type VueVs = 'ensemble' | 'admin'

/** Une semaine sans relevé : pas encore jouée, son alerte (Économique, Push…) s'affiche quand même. */
function SemaineVide({ chargement }: { chargement: boolean }) {
  const ctx = useCtx()
  const reglage = useReglageSemaineLu(ctx.cle, ctx.ligue, ctx.ouverte)
  return (
    <div className="pile">
      {ctx.ouverte >= ctx.courante && <AlerteSemaine reglage={reglage} />}
      <VideSemaine chargement={chargement} />
    </div>
  )
}

function Semaine({ semaine }: { semaine: SemaineVs }) {
  const ctx = useCtx()
  const actif = ctx.page === 'vs'
  const notreAid = semaine.allianceId
  const adverse = useMemo(() => adverseDe(semaine, notreAid), [semaine, notreAid])
  const dernier =
    CLES_JOURS.slice(0, VS_JOURS).filter((c) => !releveVide(semaine.jours[c])).pop() ?? VS_TOTAL
  const [jour, setJour] = useState<CleJour>(dernier)
  const [cote, setCote] = useState<Cote>(notreAid ? 'W' : 'A')
  const [q, setQ] = useState('')
  const [ouvert, setOuvert] = useState('')
  const [epLocal, setEpLocal] = useState(0)
  const ep = ctx.ep + epLocal
  const dp = useRef<HTMLDivElement>(null)
  const puces = useRef<HTMLDivElement>(null)
  const verrou = useRef(false)
  const minuterie = useRef(0)
  const ancre = useRef<HTMLDivElement>(null)
  const section = useRef<HTMLDivElement>(null)
  const liste = useRef<HTMLDivElement>(null)
  useDefilementBorne(ancre, section, liste)
  const reglage = useReglageSemaineLu(ctx.cle, ctx.ligue, semaine.semaineIso)
  const mesUids = useMesUids()

  const jours = useMemo(
    () =>
      CLES_JOURS.map((cle) => {
        const { releve, origine } = releveDe(semaine, cle)
        return { cle, releve, origine, vide: releveVide(releve), ...deuxCamps(releve, notreAid, adverse?.alliance_id ?? '') }
      }),
    [semaine, notreAid, adverse],
  )
  const i = Math.max(0, CLES_JOURS.indexOf(jour))
  const ici = jours[i]

  const centrePuce = (k: number, doux: boolean) => {
    const c = puces.current
    const b = c?.children[k] as HTMLElement | undefined
    if (c && b) c.scrollTo({ left: b.offsetLeft - (c.clientWidth - b.offsetWidth) / 2, behavior: doux && !reduit() ? 'smooth' : 'auto' })
  }
  const centreCarte = (k: number, doux: boolean) => {
    const d = dp.current
    const c = d?.children[k] as HTMLElement | undefined
    if (!d || !c) return
    verrou.current = true
    window.clearTimeout(minuterie.current)
    d.scrollTo({ left: c.offsetLeft + c.offsetWidth / 2 - d.clientWidth / 2, behavior: doux && !reduit() ? 'smooth' : 'auto' })
    minuterie.current = window.setTimeout(() => (verrou.current = false), doux ? 750 : 60)
  }

  useEffect(() => {
    centreCarte(i, false)
    centrePuce(i, false)
    return () => window.clearTimeout(minuterie.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const choisis = (k: number) => {
    setJour(CLES_JOURS[k])
    setOuvert('')
    setEpLocal((e) => e + 1)
    centreCarte(k, true)
    centrePuce(k, true)
  }

  const surDefile = () => {
    if (verrou.current) return
    const d = dp.current
    if (!d) return
    const milieu = d.scrollLeft + d.clientWidth / 2
    let mieux = 0
    let ecart = Infinity
    for (let k = 0; k < d.children.length; k++) {
      const c = d.children[k] as HTMLElement
      const e = Math.abs(c.offsetLeft + c.offsetWidth / 2 - milieu)
      if (e < ecart) {
        ecart = e
        mieux = k
      }
    }
    if (mieux !== i) {
      setJour(CLES_JOURS[mieux])
      setOuvert('')
      setEpLocal((e) => e + 1)
      centrePuce(mieux, true)
    }
  }

  const cleCompte = `${jour}|${ep}`
  const n1 = useCompte(ici.a?.total ?? 0, actif, cleCompte)
  const n2 = useCompte(ici.b?.total ?? 0, actif, cleCompte)

  const maxJour = Math.max(
    1,
    ...jours.slice(0, VS_JOURS).map((j) => Math.max(j.a?.total ?? 0, j.b?.total ?? 0)),
  )

  // Le classement.
  const tagA = semaine.tag || ici.a?.tag || ''
  const tagB = adverse?.tag || ici.b?.tag || ''
  const aidA = notreAid || ici.a?.alliance_id || ''
  const aidB = adverse?.alliance_id || ici.b?.alliance_id || ''
  const cotes: [Cote, string][] = [['A', t('vs.tous')]]
  if (aidA && tagA) cotes.push(['W', tagA])
  if (aidB && tagB) cotes.push(['G', tagB])
  const coteActif: Cote = cotes.some(([c]) => c === cote) ? cote : 'A'
  const aid = coteActif === 'W' ? aidA : coteActif === 'G' ? aidB : ''
  // Classé sur les points COMPTÉS (blocage Éco du jour, économie de la semaine) : le réel
  // s'affiche dessous, en jaune.
  const complet = classementCompte(ici.releve, aid, notreAid, jour, semaine, reglage)
  // Ta place, collée en bas de page : lue sur TOUT le classement, filtres ou recherche mis à part.
  const mien = premierDeMesUids(
    mesUids,
    // « Le joueur » : le premier de mes UID qui a un score DANS l'alliance affichée.
    classementCompte(ici.releve, '', notreAid, jour, semaine, reglage).filter((j) => !notreAid || j.alliance_id === notreAid),
    (j) => j.score,
  )
  const f = plie(q.trim())
  const lignes = f ? complet.filter((j) => plie(j.nom).includes(f)) : complet
  const totalDe = (a: string) => (a === aidA ? ici.a?.total : a === aidB ? ici.b?.total : 0) || ici.releve?.somme || 1
  const surTotal = jour === VS_TOTAL
  /** Les six jours d'un joueur : ses points et sa part du total de son alliance ce jour-là. */
  const joursDe = (uid: string, allianceId: string) =>
    jours.slice(0, VS_JOURS).map((j) => {
      const moi = j.vide ? undefined : j.releve?.joueurs.find((x) => x.uid === uid)
      const tot = alliancesDuReleve(j.releve).find((a) => a.alliance_id === allianceId)?.total ?? 0
      const score = j.vide ? null : (moi?.score ?? 0)
      const i = CLES_JOURS.indexOf(j.cle)
      const compte = score === null || !notreAid || allianceId !== notreAid ? score : compteJour(score, i, reglage)
      return { cle: j.cle, vide: j.vide, score, compte, part: moi && tot ? moi.score / tot : null }
    })

  return (
    <div className="pile">
      <AlerteSemaine reglage={reglage} />
      <div className="scr chips chips-jours" role="group" aria-label={t('vs.jour-du-duel')} ref={puces}>
        {jours.map((j, k) => (
          <button
            key={j.cle}
            type="button"
            className={`chipd${k === i ? ' on' : ''}${j.vide ? ' off' : ''}`}
            aria-pressed={k === i}
            onClick={() => choisis(k)}
          >
            {j.cle === VS_TOTAL ? t('commun.total') : libelleJour(j.cle)}
          </button>
        ))}
      </div>

      <div className="dp" ref={dp} onScroll={surDefile}>
        {jours.map((j, k) => {
          const vivant = actif && k === i
          const tot = j.releve?.somme || 1
          const pA = ((j.a?.total ?? 0) / tot) * 100
          const pB = ((j.b?.total ?? 0) / tot) * 100
          const anim = vivant ? pousse(true, ep, 0) : 'none'
          return (
            <div className="ds" key={j.cle}>
              <div className="card" style={{ padding: '14px 18px 16px' }}>
                <div style={{ fontSize: 12.5, color: 'var(--mu)' }}>
                  {j.vide ? t('mobile.pas-encore') : quandDit(j.releve, j.origine, j.cle, ctx.maintenant)}
                </div>
                {!j.vide ? (
                  <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {[
                      { c: j.a, n: vivant ? n1 : j.a?.total ?? 0, p: pA, couleur: 'var(--ac)', delai: '0s' },
                      { c: j.b, n: vivant ? n2 : j.b?.total ?? 0, p: pB, couleur: 'var(--rv)', delai: '1.2s' },
                    ].map((x, n) => (
                      <div key={n}>
                        <div className="duel-camp-tete">
                          <span>
                            <span className="pastille-camp" style={{ background: x.couleur }} />
                            {nomCamp(x.c)}
                          </span>
                          <span className="mono" style={{ fontSize: 22, fontWeight: 600, color: x.couleur, letterSpacing: '-.03em', whiteSpace: 'nowrap' }}>
                            {nombre(Math.round(x.n))}
                          </span>
                        </div>
                        <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div className="m-duel-jauge" style={{ flex: 1, marginTop: 0, height: 10 }}>
                            <div className="bar gx" style={{ width: `${x.p}%`, background: x.couleur, animation: anim }}>
                              <span className="reflet" aria-hidden="true" style={{ animationDelay: x.delai, opacity: n ? 0.8 : 1 }} />
                            </div>
                          </div>
                          <span className="mono" style={{ flex: 'none', minWidth: 52, textAlign: 'right', color: 'var(--mu)', fontSize: 13 }}>
                            {pct(x.p / 100)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ padding: '28px 0 16px', textAlign: 'center', color: 'var(--mu)', fontSize: 15, lineHeight: 1.5 }}>
                    {t('mobile.jour-pas-enregistre')}
                    <br />
                    {t('mobile.scores-arrivent')}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div className="card" ref={ancre} style={{ padding: '16px 20px 12px' }}>
        <div className="disp" style={{ fontWeight: 600, fontSize: 16 }}>
          {t('vs.pouls')}
        </div>
        <div className="m-pouls">
          {jours.slice(0, VS_JOURS).map((j, k) => {
            const hA = j.vide ? 4 : Math.round(((j.a?.total ?? 0) / maxJour) * 64)
            const hB = j.vide ? 4 : Math.round(((j.b?.total ?? 0) / maxJour) * 64)
            const anim = actif ? `growY${ep % 2} .9s cubic-bezier(.34,1.5,.5,1) ${k * 70}ms both` : 'none'
            return (
              <button
                key={j.cle}
                type="button"
                aria-label={`${libelleJour(j.cle)} : ${j.vide ? t('mobile.non-enregistre') : `${nomCamp(j.a)} ${nombre(j.a?.total ?? 0)}, ${nomCamp(j.b)} ${nombre(j.b?.total ?? 0)}`}`}
                style={{ background: k === i ? 'rgba(255,255,255,.1)' : 'transparent' }}
                onClick={() => choisis(k)}
              >
                <span className="m-pouls-barres">
                  <span className="vb" style={{ height: hA, background: 'var(--ac)', opacity: j.vide ? 0.25 : 1, animation: anim }} />
                  <span className="vb" style={{ height: hB, background: 'var(--rv)', opacity: j.vide ? 0.25 : 1, animation: anim }} />
                </span>
                <span style={{ fontSize: 12, fontWeight: 600, color: k === i ? 'var(--tx)' : 'var(--mu)' }}>
                  {libelleJour(j.cle)}
                </span>
              </button>
            )
          })}
        </div>
        <div className="m-legende">
          <span>
            <span style={{ background: 'var(--ac)' }} />
            {nomCamp(ici.a)}
          </span>
          <span>
            <span style={{ background: 'var(--rv)' }} />
            {nomCamp(ici.b)}
          </span>
        </div>
      </div>

      <div className="cl-section" ref={section}>
        <div className="cl-outils">
          {cotes.length >= 2 && (
            <Seg<Cote>
              label={t('commun.alliance')}
              options={cotes}
              valeur={coteActif}
              surChoix={(c) => {
                setCote(c)
                setOuvert('')
                setEpLocal((e) => e + 1)
              }}
            />
          )}
          <Recherche valeur={q} surSaisie={setQ} libelle={t('vs.rechercher')} />
        </div>
        <div className="ligne-compte">
          <span>{complet.length ? t('vs.n-joueurs', { n: nombre(complet.length) }) : ''}</span>
          {surTotal && <span>{t('mobile.touchez-detail')}</span>}
        </div>
        <div className="cl-entete" aria-hidden="true">
          <span>#</span>
          <span className="cl-entete-joueur">{t('col.joueur')}</span>
          <span>%</span>
          <span>{t('semaine.points')}</span>
        </div>
        <div className="cl-liste" ref={liste}>
          {lignes.map((j, k) => {
            const nous = Boolean(aidA) && j.alliance_id === aidA
            const cleL = `${j.uid}|${j.alliance_id}`
            const est = surTotal && ouvert === cleL
            const medaille = j.rang <= 3
            const couleur = nous ? 'var(--ac)' : 'var(--rv)'
            const cellules = (
              <>
                <span className="cl-rang">{medaille ? <span className={`medal m${j.rang}`}>{j.rang}</span> : j.rang}</span>
                <span className="cl-tag" style={{ background: `color-mix(in srgb,${couleur} 16%,transparent)`, color: couleur }}>
                  {j.tag || '—'}
                </span>
                <span className="cl-nom" dir="auto">
                  {j.nom}
                </span>
                <span className="cl-part mono">{pct(j.score / totalDe(j.alliance_id))}</span>
                <ValeurPlafonnee className="cl-pts mono" exact={j.score} affiche={j.compte} />
              </>
            )
            return (
              <div
                key={`${cleL}|${ep}`}
                data-ligne={j.uid}
                className={`cl-carte${nous ? ' nous' : ''}${est ? ' ouvert' : ''}`}
                style={entree(actif, ep, Math.min(k, 12) * 30)}
              >
                {surTotal ? (
                  <>
                    <button type="button" className="cl-ligne" aria-expanded={est} onClick={() => setOuvert(est ? '' : cleL)}>
                      {cellules}
                    </button>
                    <div className={`xp${est ? ' open' : ''}`}>
                      <div>
                        {est && (
                          <div className="cl-detail">
                            {joursDe(j.uid, j.alliance_id).map((d) => (
                              <div key={d.cle} className="cl-jour">
                                <span>{nomJour(d.cle)}</span>
                                <span className="mono">{d.part === null ? '—' : pct(d.part)}</span>
                                {d.score === null ? <span className="mono">—</span> : <ValeurPlafonnee className="mono" exact={d.score} affiche={d.compte ?? d.score} />}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="cl-ligne">{cellules}</div>
                )}
              </div>
            )
          })}
          {lignes.length === 0 && q.trim() !== '' && <div className="cl-vide">{t('vs.aucun-resultat', { q })}</div>}
          <div className="pied" style={{ marginTop: 8 }}>
            {semaine.id} · {libelleLigue(semaine.semaineIso)} · {t('mobile.serveur', { n: semaine.royaume || '—' })}
            <br />
            {semaine.publieAt
              ? t('mobile.publie', {
                  date: formatDate(new Date(semaine.publieAt), { day: '2-digit', month: '2-digit' }),
                  heure: formatDate(new Date(semaine.publieAt), { hour: '2-digit', minute: '2-digit' }),
                })
              : t('vs.date-absente')}
          </div>
          {mien && <EspaceMaLigne />}
        </div>
      </div>
      {mien && actif && (
        <MaLigne
          uid={mien.uid}
          rang={mien.rang}
          tag={mien.tag}
          nom={mien.nom}
          part={pct(mien.score / totalDe(mien.alliance_id))}
          valeur={<ValeurPlafonnee exact={mien.score} affiche={mien.compte} />}
          couleur={aidA && mien.alliance_id === aidA ? 'var(--ac)' : 'var(--rv)'}
          avant={() => {
            setQ('')
            setCote('A')
          }}
        />
      )}
    </div>
  )
}
