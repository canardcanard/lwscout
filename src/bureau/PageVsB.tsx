/**
 * VS sur ordinateur — le duel du jour choisi, le pouls des six jours, et le classement des
 * joueurs en tableau triable.
 *
 * Mêmes règles que le téléphone : l'alliance s'identifie par `alliance_id`, jamais par le
 * tag, et un jour sans relevé se dit au lieu d'afficher des zéros.
 */

import { useMemo, useState } from 'react'
import { nombre } from '../data/format'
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
  releveDe,
  releveVide,
  type CleJour,
  type OrigineReleve,
} from '../data/vs'
import { duree } from '../data/format'
import { formatDate, t } from '../i18n'
import { plie, useCompte } from '../mobile/briques'
import { useCtx } from '../mobile/selection'
import { apparait, EnteteTri, entreeB, lueur, RechercheB, SegB } from './briques'
import { VideSemaineB } from './VideSemaineB'
import { useReglageSemaineLu } from '../reglages/train'
import { AlerteSemaine, ValeurPlafonnee } from '../ui/AlerteSemaine'
import { useAcces } from '../acces/Acces'
import { Sauvegarde } from './PageTrainB'
import { TrainVsB } from './TrainVsB'
import { premierDeMesUids, useMesUids } from '../reglages/uid'
import { EspaceMaLigne, MaLigne } from '../ui/MaLigne'
import { classementCompte } from '../data/compte'
import { TotalLigueB } from './TotalLigueB'

type Cote = 'A' | 'W' | 'G'
type Tri = 'rang' | 'nom' | 'score'

function deuxCamps(r: ReleveVs | undefined, notreAid: string, adverseAid: string) {
  const liste = alliancesDuReleve(r)
  const a = liste.find((x) => notreAid && x.alliance_id === notreAid) ?? (notreAid ? null : liste[0] ?? null)
  const b =
    liste.find((x) => adverseAid && x.alliance_id === adverseAid) ??
    liste.find((x) => x.alliance_id !== a?.alliance_id) ??
    null
  return { a, b }
}

const pct = (x: number) => `${nombre(Math.round(x * 1000) / 10)}\u00a0%`
const nomCamp = (c: AllianceVs | null) => (c ? c.nom || c.tag : '—')
const nomComplet = (c: AllianceVs | null) => (c ? (c.nom && c.tag ? `${c.nom} [${c.tag}]` : c.nom || c.tag) : '—')

function quandDit(r: ReleveVs | undefined, origine: OrigineReleve, cle: CleJour, maintenant: number): string {
  if (cle === VS_TOTAL) return origine === 'calcule' ? t('mobile.total-calcule') : t('mobile.total-publie')
  if (!r?.quand) return t('vs.horodatage-absent')
  const ms = r.quand * 1000
  return t('mobile.enregistre', {
    quand: formatDate(new Date(ms), { weekday: 'short', hour: '2-digit', minute: '2-digit' }),
    duree: duree(maintenant - ms),
  })
}

export function PageVsB() {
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
  const [epVue, setEpVue] = useState(0)
  const semainesVs = useMemo(() => flux.donnees.filter((s) => cleAlliance(s) === ctx.cle), [flux.donnees, ctx.cle])
  // L'Administration est celle de Train > Vs, sur la ligue et la semaine CHOISIES ici (la
  // page Train, elle, lit la ligue précédente : Train S41 = Vs S40). Réservée aux R4/R5.
  const enAdmin = admin && vue === 'admin'
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {admin && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', ...apparait(0) }}>
          <SegB<VueVs>
            label="Vs"
            role="tablist"
            largeur="min(100%,380px)"
            options={[
              ['ensemble', t('vs.vue-ensemble')],
              ['admin', t('vs.vue-admin')],
            ]}
            valeur={vue}
            surChoix={(v) => {
              setVue(v)
              setEpVue((e) => e + 1)
            }}
          />
          {enAdmin && <Sauvegarde alliance={ctx.cle} ligue={ctx.ligue} semaines={semainesVs} />}
        </div>
      )}
      {enAdmin ? (
        <TrainVsB alliance={ctx.cle} ligue={ctx.ligue} iso={ctx.ouverte} semainesVs={semainesVs} ep={ctx.ep + epVue} />
      ) : ctx.totalLigue ? (
        <TotalLigueB semaines={flux.donnees} chargement={flux.statut === 'chargement'} />
      ) : semaine ? (
        <Semaine key={semaine.id} semaine={semaine} />
      ) : (
        <SemaineVideB />
      )}
    </section>
  )
}

/**
 * Une semaine sans relevé. Si elle n'est pas encore jouée, son réglage est déjà connu :
 * l'alerte (Économique, Push…) s'affiche quand même au-dessus (demande d'Anthony du
 * 2026-12-20).
 */
function SemaineVideB() {
  const ctx = useCtx()
  const flux = useSemainesVs()
  const reglage = useReglageSemaineLu(ctx.cle, ctx.ligue, ctx.ouverte)
  const future = ctx.ouverte >= ctx.courante
  return (
    <>
      {future && <AlerteSemaine reglage={reglage} style={apparait(0)} />}
      <VideSemaineB chargement={flux.statut === 'chargement'} />
    </>
  )
}

type VueVs = 'ensemble' | 'admin'

function Semaine({ semaine }: { semaine: SemaineVs }) {
  const ctx = useCtx()
  const notreAid = semaine.allianceId
  const adverse = useMemo(() => adverseDe(semaine, notreAid), [semaine, notreAid])
  const dernier = CLES_JOURS.slice(0, VS_JOURS).filter((c) => !releveVide(semaine.jours[c])).pop() ?? VS_TOTAL
  const [jour, setJour] = useState<CleJour>(dernier)
  const [cote, setCote] = useState<Cote>('A')
  const [q, setQ] = useState('')
  const [tri, setTri] = useState<Tri>('rang')
  const [sens, setSens] = useState<1 | -1>(1)
  const [copie, setCopie] = useState(false)
  const [epLocal, setEpLocal] = useState(0)
  const ep = ctx.ep + epLocal
  const rejoue = () => setEpLocal((e) => e + 1)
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
  const cleCompte = `${jour}|${ep}`
  const n1 = useCompte(ici.a?.total ?? 0, true, cleCompte)
  const n2 = useCompte(ici.b?.total ?? 0, true, cleCompte)
  const maxJour = Math.max(1, ...jours.slice(0, VS_JOURS).map((j) => Math.max(j.a?.total ?? 0, j.b?.total ?? 0)))

  const choisis = (k: number) => {
    setJour(CLES_JOURS[k])
    rejoue()
  }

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
  // Classé sur les points COMPTÉS de NOTRE alliance (blocage Éco du jour, économie de la
  // semaine) ; le réel s'affiche dessous, en jaune.
  const complet = classementCompte(ici.releve, aid, notreAid, jour, semaine, reglage)
  // Ta place, collée en bas de page : lue sur TOUT le classement, filtres ou recherche mis à part.
  const mien = premierDeMesUids(
    mesUids,
    // « Le joueur » : le premier de mes UID qui a un score DANS l'alliance affichée.
    classementCompte(ici.releve, '', notreAid, jour, semaine, reglage).filter((j) => !notreAid || j.alliance_id === notreAid),
    (j) => j.score,
  )
  const max = Math.max(1, ...complet.map((j) => j.score))
  const f = plie(q.trim())
  const filtres = f ? complet.filter((j) => plie(j.nom).includes(f)) : complet
  const lignes = [...filtres].sort((a, b) =>
    sens * (tri === 'nom' ? a.nom.localeCompare(b.nom) : tri === 'score' ? a.score - b.score : a.rang - b.rang),
  )
  const totalDe = (a: string) => (a === aidA ? ici.a?.total : a === aidB ? ici.b?.total : 0) || ici.releve?.somme || 1
  const trie = (k: Tri) => {
    setSens(tri === k ? (sens === 1 ? -1 : 1) : k === 'score' ? -1 : 1)
    setTri(k)
    rejoue()
  }

  const copier = () => {
    const texte = lignes.map((j) => [j.rang, j.nom, j.tag, j.score].join('\t')).join('\n')
    void navigator.clipboard?.writeText(texte).catch(() => undefined)
    setCopie(true)
    window.setTimeout(() => setCopie(false), 1700)
  }

  const tot = ici.releve?.somme || 1
  const pA = ((ici.a?.total ?? 0) / tot) * 100
  const pB = ((ici.b?.total ?? 0) / tot) * 100

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <AlerteSemaine reglage={reglage} style={apparait(0)} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(420px,100%),1fr))', gap: 24 }}>
        <div className="card hero" onMouseMove={lueur} style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', ...apparait(0.05) }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <SegB<number>
              label={t('vs.jour-du-duel')}
              className="dseg"
              options={jours.map((j, k): [number, string, boolean] => [k, j.cle === VS_TOTAL ? t('commun.total') : libelleJour(j.cle), j.vide])}
              valeur={i}
              surChoix={choisis}
            />
            <span style={{ fontSize: 13, color: 'var(--mu)' }}>
              {ici.vide ? t('mobile.pas-encore') : quandDit(ici.releve, ici.origine, ici.cle, ctx.maintenant)}
            </span>
          </div>
          {!ici.vide ? (
            <>
              <div className="d-duel">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 15 }}>
                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--ac)' }} />
                    {nomComplet(ici.a)}
                  </div>
                  <div className="mono dnum" style={{ marginTop: 8, fontWeight: 600, color: 'var(--ac)', letterSpacing: '-.03em' }}>
                    {nombre(Math.round(n1))}
                  </div>
                  <div style={{ marginTop: 4, fontSize: 14, color: 'var(--mu)' }}>{t('bureau.du-score-total', { p: pct(pA / 100) })}</div>
                </div>
                <span className="disp vsb" aria-hidden="true">
                  VS
                </span>
                <div className="rt" style={{ textAlign: 'right' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, fontWeight: 600, fontSize: 15 }}>
                    {nomComplet(ici.b)}
                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--rv)' }} />
                  </div>
                  <div className="mono dnum" style={{ marginTop: 8, fontWeight: 600, color: 'var(--rv)', letterSpacing: '-.03em' }}>
                    {nombre(Math.round(n2))}
                  </div>
                  <div style={{ marginTop: 4, fontSize: 14, color: 'var(--mu)' }}>{t('bureau.du-score-total', { p: pct(pB / 100) })}</div>
                </div>
              </div>
              <div role="img" aria-label={`${nomCamp(ici.a)} ${pct(pA / 100)}, ${nomCamp(ici.b)} ${pct(pB / 100)}`} style={{ marginTop: 'auto', paddingTop: 24, display: 'flex', gap: 6, height: 42 }}>
                <div className="bar" style={{ position: 'relative', overflow: 'hidden', width: `${pA}%`, background: 'var(--ac)' }}>
                  <span className="reflet" aria-hidden="true" />
                </div>
                <div className="bar" style={{ position: 'relative', overflow: 'hidden', width: `${pB}%`, background: 'var(--rv)' }}>
                  <span className="reflet" aria-hidden="true" style={{ animationDelay: '1.2s', opacity: 0.8 }} />
                </div>
              </div>
            </>
          ) : (
            <div style={{ marginTop: 32, padding: '56px 0', textAlign: 'center', color: 'var(--mu)', fontSize: 15 }}>
              {t('mobile.jour-pas-enregistre')} {t('mobile.scores-arrivent')}
            </div>
          )}
        </div>

        <div className="card" onMouseMove={lueur} style={{ padding: '24px 28px', ...apparait(0.12) }}>
          <div className="disp" style={{ fontWeight: 600, fontSize: 17 }}>
            {t('vs.pouls')}
          </div>
          <div style={{ fontSize: 13, color: 'var(--mu)', marginTop: 2 }}>{t('bureau.touchez-jour')}</div>
          <div style={{ marginTop: 18, display: 'grid', gridTemplateColumns: 'repeat(6,1fr)', gap: 6 }}>
            {jours.slice(0, VS_JOURS).map((j, k) => (
              <button
                key={`${j.cle}|${ctx.ep}`}
                type="button"
                className={`col${k === i ? ' on' : ''}`}
                onClick={() => choisis(k)}
                aria-label={`${libelleJour(j.cle)} : ${j.vide ? t('mobile.non-enregistre') : `${nomCamp(j.a)} ${nombre(j.a?.total ?? 0)}, ${nomCamp(j.b)} ${nombre(j.b?.total ?? 0)}`}`}
              >
                <span style={{ height: 120, display: 'flex', alignItems: 'flex-end', gap: 4 }}>
                  {[
                    [j.a?.total ?? 0, 'var(--ac)'],
                    [j.b?.total ?? 0, 'var(--rv)'],
                  ].map(([v, c], n) => (
                    <span
                      key={n}
                      className="vb"
                      style={{ height: j.vide ? 4 : Math.round(((v as number) / maxJour) * 120), background: c as string, opacity: j.vide ? 0.25 : 1, animationDelay: `${k * 70}ms` }}
                    />
                  ))}
                </span>
                <span style={{ fontSize: 13, fontWeight: 600, color: k === i ? 'var(--tx)' : 'var(--mu)' }}>{libelleJour(j.cle)}</span>
              </button>
            ))}
          </div>
          <div style={{ marginTop: 14, display: 'flex', gap: 18, fontSize: 13, color: 'var(--mu)' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--ac)' }} />
              {nomCamp(ici.a)}
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--rv)' }} />
              {nomCamp(ici.b)}
            </span>
          </div>
        </div>
      </div>

      <div className="card tbc" style={{ overflow: 'hidden', ...apparait(0.2) }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', padding: '18px 20px', borderBottom: '1px solid var(--ln)' }}>
          {cotes.length >= 2 && (
            <SegB<Cote>
              label={t('commun.alliance')}
              largeur={88 * cotes.length}
              options={cotes}
              valeur={coteActif}
              surChoix={(c) => {
                setCote(c)
                rejoue()
              }}
            />
          )}
          <RechercheB valeur={q} surSaisie={setQ} libelle={t('vs.rechercher')} />
          <div style={{ flex: 1 }} />
          <span style={{ fontSize: 13, color: 'var(--mu)' }}>
            {complet.length ? t('vs.n-joueurs', { n: nombre(complet.length) }) : ''}
          </span>
          <button type="button" onClick={copier} className="ib" aria-label={t('bureau.copier')} title={t('bureau.copier')} style={{ border: '1px solid var(--ln)' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="9" y="9" width="11" height="11" rx="2.5" />
              <path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15" />
            </svg>
          </button>
          {copie && (
            <span className="chip" style={{ background: 'color-mix(in srgb,var(--ac) 18%,transparent)', color: 'var(--ac)', animation: 'lwd-pop .3s ease both' }}>
              {t('bureau.copie')}
            </span>
          )}
        </div>
        <div className="defile">
        <table className="tb">
          <thead>
            <tr>
              <th scope="col" style={{ width: '12%' }}>
                <EnteteTri actif={tri === 'rang'} sens={sens} surClic={() => trie('rang')}>
                  {t('bureau.rang')}
                </EnteteTri>
              </th>
              <th scope="col" style={{ width: '36%' }}>
                <EnteteTri actif={tri === 'nom'} sens={sens} surClic={() => trie('nom')}>
                  {t('bureau.joueur')}
                </EnteteTri>
              </th>
              <th scope="col" className="c-share" style={{ width: '14%' }} title={t('bureau.part-titre')}>
                {t('bureau.part-alliance')}
              </th>
              <th scope="col" style={{ width: '38%', textAlign: 'right' }}>
                <EnteteTri actif={tri === 'score'} sens={sens} surClic={() => trie('score')}>
                  {t('bureau.score')}
                </EnteteTri>
              </th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((j, k) => {
              const nous = Boolean(aidA) && j.alliance_id === aidA
              const couleur = nous ? 'var(--ac)' : 'var(--rv)'
              const medaille = j.rang <= 3
              return (
                <tr key={`${j.uid}|${j.alliance_id}|${ep}`} data-ligne={j.uid} className={`tr ${nous ? 'mine' : 'rv'}`} style={entreeB(ep, Math.min(k, 14) * 38)}>
                  <td>
                    <span className={medaille ? `medal m${j.rang}` : 'mono'} style={medaille ? undefined : { color: 'var(--mu)', fontSize: 14 }}>
                      {j.rang}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                      <span
                        className="chip"
                        style={{ flex: 'none', justifyContent: 'center', width: 64, height: 24, padding: '0 6px', fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', background: `color-mix(in srgb,${couleur} ${nous ? 16 : 18}%,transparent)`, color: couleur }}
                      >
                        {j.tag || '—'}
                      </span>
                      <span dir="auto" style={{ fontWeight: 600, fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {j.nom}
                      </span>
                    </div>
                  </td>
                  <td className="mono c-share" style={{ fontSize: 14, color: 'var(--mu)' }}>
                    {pct(j.score / totalDe(j.alliance_id))}
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16, justifyContent: 'flex-end' }}>
                      <div className="c-bar" style={{ flex: 1, height: 6, borderRadius: 99, background: 'rgba(255,255,255,.06)', overflow: 'hidden' }}>
                        <div className="bar" style={{ height: '100%', width: `${Math.min(100, (j.score / max) * 100)}%`, background: couleur }} />
                      </div>
                      <ValeurPlafonnee className="mono" exact={j.score} affiche={j.compte} style={{ width: 132, textAlign: 'right', fontSize: 15, fontWeight: 600 }} />
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        </div>
        {lignes.length === 0 && q.trim() !== '' && (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--mu)', fontSize: 15 }}>{t('vs.aucun-resultat', { q })}</div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', padding: '16px 20px', borderTop: '1px solid var(--ln)', fontSize: 13, color: 'var(--mu)' }}>
          <span>
            {semaine.id} · {libelleLigue(semaine.semaineIso)} · {t('mobile.serveur', { n: semaine.royaume || '—' })}
            {semaine.publieAt
              ? ` · ${t('bureau.publie', {
                  date: formatDate(new Date(semaine.publieAt), { day: '2-digit', month: '2-digit' }),
                  heure: formatDate(new Date(semaine.publieAt), { hour: '2-digit', minute: '2-digit' }),
                })}`
              : ''}
          </span>
          <span className="chip" style={{ background: 'rgba(255,255,255,.07)', color: 'var(--mu)' }}>
            {t('bureau.lecture-seule')}
          </span>
        </div>
      </div>
      {mien && (
        <>
          <EspaceMaLigne />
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
        </>
      )}
    </section>
  )
}
