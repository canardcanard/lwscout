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
  classement,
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
import { VideSemaine } from './VideSemaine'
import { TotalLigue } from './TotalLigue'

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

  return (
    <div className="pgi">
      <div className="col">
        <Tete titre={t('mobile.vs-titre')} sous={t('mobile.vs-sous')} total={ctx.totalLigue} />
        {ctx.totalLigue ? (
          <TotalLigue semaines={flux.donnees} chargement={flux.statut === 'chargement'} />
        ) : semaine ? (
          <Semaine key={semaine.id} semaine={semaine} />
        ) : (
          <VideSemaine chargement={flux.statut === 'chargement'} />
        )}
      </div>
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
  const n3 = useCompte(ici.releve?.somme ?? 0, actif, cleCompte)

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
  const complet = classement(ici.releve, aid)
  const f = plie(q.trim())
  const lignes = f ? complet.filter((j) => plie(j.nom).includes(f)) : complet
  const totalDe = (a: string) => (a === aidA ? ici.a?.total : a === aidB ? ici.b?.total : 0) || ici.releve?.somme || 1
  // Le plafond de la semaine ne touche que le TOTAL de la semaine (un jour se lit brut),
  // et seulement NOTRE alliance : c'est notre règle, pas celle d'en face.
  const surTotal = jour === VS_TOTAL
  const plafond = surTotal ? reglage.eco : null
  /** Les six jours d'un joueur : ses points et sa part du total de son alliance ce jour-là. */
  const joursDe = (uid: string, allianceId: string) =>
    jours.slice(0, VS_JOURS).map((j) => {
      const moi = j.vide ? undefined : j.releve?.joueurs.find((x) => x.uid === uid)
      const tot = alliancesDuReleve(j.releve).find((a) => a.alliance_id === allianceId)?.total ?? 0
      return { cle: j.cle, vide: j.vide, score: j.vide ? null : (moi?.score ?? 0), part: moi && tot ? moi.score / tot : null }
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
          const avance = (j.a?.total ?? 0) - (j.b?.total ?? 0)
          const meneur = avance >= 0 ? j.a : j.b
          return (
            <div className="ds" key={j.cle}>
              <div className="card" style={{ padding: 20 }}>
                <div style={{ fontSize: 13, color: 'var(--mu)' }}>
                  {j.vide ? t('mobile.pas-encore') : quandDit(j.releve, j.origine, j.cle, ctx.maintenant)}
                </div>
                {!j.vide ? (
                  <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 18 }}>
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
                          <span className="mono" style={{ color: 'var(--mu)', fontSize: 14 }}>
                            {pct(x.p / 100)}
                          </span>
                        </div>
                        <div className="mono" style={{ marginTop: 6, fontSize: 30, fontWeight: 600, color: x.couleur, letterSpacing: '-.03em' }}>
                          {nombre(Math.round(x.n))}
                        </div>
                        <div className="m-duel-jauge">
                          <div className="bar gx" style={{ width: `${x.p}%`, background: x.couleur, animation: anim }}>
                            <span className="reflet" aria-hidden="true" style={{ animationDelay: x.delai, opacity: n ? 0.8 : 1 }} />
                          </div>
                        </div>
                      </div>
                    ))}
                    <div className="duel-pied">
                      <span
                        className="chip avance"
                        style={{
                          background: `color-mix(in srgb,${avance >= 0 ? 'var(--ac)' : 'var(--rv)'} 16%,transparent)`,
                          color: avance >= 0 ? 'var(--ac)' : 'var(--rv)',
                        }}
                      >
                        {t('vs.avance-de', { nom: nomCamp(meneur) })}&nbsp;:{' '}
                        <span className="mono" style={{ whiteSpace: 'nowrap', marginLeft: 4 }}>
                          +{nombre(Math.abs(avance))}
                        </span>
                      </span>
                      <span style={{ fontSize: 14, color: 'var(--mu)' }}>
                        {t('vs.total-du-jour')}{' '}
                        <b className="mono" style={{ color: 'var(--tx)', fontWeight: 600 }}>
                          {nombre(Math.round(vivant ? n3 : j.releve?.somme ?? 0))}
                        </b>{' '}
                        · {t('vs.n-joueurs', { n: nombre(j.releve?.joueurs.length ?? 0) })}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div style={{ padding: '36px 0 24px', textAlign: 'center', color: 'var(--mu)', fontSize: 15, lineHeight: 1.5 }}>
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
          <span>{t('col.joueur')}</span>
          <span>{t('commun.alliance')}</span>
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
                <span className="cl-nom" dir="auto">
                  {j.nom}
                </span>
                <span className="cl-tag" style={{ background: `color-mix(in srgb,${couleur} 16%,transparent)`, color: couleur }}>
                  {j.tag || '—'}
                </span>
                <span className="cl-part mono">{pct(j.score / totalDe(j.alliance_id))}</span>
                <ValeurPlafonnee className="cl-pts mono" exact={j.score} plafond={nous ? plafond : null} mention={false} />
              </>
            )
            return (
              <div
                key={`${cleL}|${ep}`}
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
                                <span className="mono">{d.score === null ? '—' : nombre(d.score)}</span>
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
        </div>
      </div>
    </div>
  )
}
