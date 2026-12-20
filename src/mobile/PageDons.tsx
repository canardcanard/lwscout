/** Dons sur téléphone : le total de la semaine, puis le classement des membres, avec recherche. */

import { useMemo, useRef, useState } from 'react'
import './classement.css'
import { nombre } from '../data/format'
import { useSemainesDons } from '../data/hooks'
import { joursDonsManquants, joursPresents, lignesDons, semainesDonsDe } from '../data/membres'
import { nomDuJour, t } from '../i18n'
import { useCtx } from './selection'
import { entree, plie, Recherche, Tete, useCompte } from './briques'
import { useDefilementBorne } from './defilement'
import { premierDeMesUids, useMesUids } from '../reglages/uid'
import { EspaceMaLigne, MaLigne } from '../ui/MaLigne'
import { VideSemaine } from './VideSemaine'

const pct = (x: number) => `${nombre(Math.round(x * 1000) / 10)} %`

export function PageDons() {
  const ctx = useCtx()
  const flux = useSemainesDons()
  const doc = useMemo(
    () => semainesDonsDe(flux.donnees, ctx.cle).find((d) => d.semaineIso === ctx.ouverte),
    [flux.donnees, ctx.cle, ctx.ouverte],
  )
  const [q, setQ] = useState('')
  const [ouvert, setOuvert] = useState('')
  const actif = ctx.page === 'dons'
  const ancre = useRef<HTMLDivElement>(null)
  const section = useRef<HTMLDivElement>(null)
  const liste = useRef<HTMLDivElement>(null)
  const lignes = useMemo(() => (doc ? lignesDons(doc) : []), [doc])
  const mesUids = useMesUids()
  const total = lignes.reduce((s, l) => s + l.weekly, 0)
  const donateurs = lignes.filter((l) => l.weekly > 0).length
  const n1 = useCompte(total, actif, `${ctx.ep}`)
  const n2 = useCompte(donateurs, actif, `${ctx.ep}`)

  const presents = doc ? joursPresents(doc) : []
  const manquants = doc ? joursDonsManquants(doc, ctx.maintenant) : []
  const tries = [...lignes].sort((a, b) => b.weekly - a.weekly || a.nom.localeCompare(b.nom))
  const rang = new Map(tries.map((l, i) => [l.uid, i + 1] as const))
  const mien = premierDeMesUids(mesUids, tries, (l) => l.weekly)
  // Le total de l'alliance, jour par jour : la part d'un membre se lit dessus.
  const totauxJour = presents.map((c) => lignes.reduce((s, l) => s + (l.jours[Number(c) - 1] ?? 0), 0))
  const f = plie(q.trim())
  const vus = f ? tries.filter((l) => plie(l.nom).includes(f)) : tries
  useDefilementBorne(ancre, section, liste, Boolean(doc))

  return (
    <div className="pgi">
      <div className="col">
        <Tete titre={t('page.dons')} sous={t('mobile.dons-sous')} />
        {!doc ? (
          <VideSemaine chargement={flux.statut === 'chargement'} />
        ) : (
          <div className="pile14">
            <div className="card total-carte" ref={ancre}>
              <div>{t('mobile.total-semaine')}</div>
              <div className="mono gros" style={{ fontSize: 36 }}>
                {nombre(Math.round(n1))}
              </div>
              <div style={{ marginTop: 8, fontSize: 14 }}>
                {t('mobile.donateurs', { n: '\u0000', total: nombre(lignes.length) })
                  .split('\u0000')
                  .map((morceau, k) =>
                    k === 0 ? (
                      <span key={k}>
                        {morceau}
                        <b className="mono">{nombre(Math.round(n2))}</b>
                      </span>
                    ) : (
                      <span key={k}>{morceau}</span>
                    ),
                  )}
              </div>
              {manquants.length > 0 && (
                <span className="chip m-ambre" style={{ marginTop: 12 }}>
                  {t('mobile.dons-manquants', { jours: manquants.map((c) => nomDuJour(Number(c) - 1)).join(', ') })}
                </span>
              )}
            </div>
            <div className="cl-section" ref={section}>
              <Recherche valeur={q} surSaisie={(v) => { setQ(v); setOuvert('') }} libelle={t('vs.rechercher')} />
              <div className="ligne-compte">
                <span>{t('commun.n-membres', { n: nombre(lignes.length) })}</span>
                <span>{t('mobile.touchez-detail')}</span>
              </div>
              <div className="cl-entete cl-dons" aria-hidden="true">
                <span>#</span>
                <span>{t('col.joueur')}</span>
                <span>%</span>
                <span>{t('semaine.points')}</span>
              </div>
              <div className="cl-liste cl-dons" ref={liste}>
                {vus.map((l, k) => {
                  const est = ouvert === l.uid
                  const r = rang.get(l.uid) ?? 0
                  const medaille = r <= 3 && l.weekly > 0
                  return (
                    <div
                      key={`${l.uid}|${ctx.ep}`}
                      data-ligne={l.uid}
                      className={`cl-carte${est ? ' ouvert' : ''}`}
                      style={entree(actif, ctx.ep, Math.min(k, 12) * 30)}
                    >
                      <button type="button" className="cl-ligne" aria-expanded={est} onClick={() => setOuvert(est ? '' : l.uid)}>
                        <span className="cl-rang">{medaille ? <span className={`medal m${r}`}>{r}</span> : r}</span>
                        <span className="cl-nom" dir="auto">
                          {l.nom}
                        </span>
                        <span className="cl-part mono">{total ? pct(l.weekly / total) : '—'}</span>
                        <span className="cl-pts mono">{nombre(l.weekly)}</span>
                      </button>
                      <div className={`xp${est ? ' open' : ''}`}>
                        <div>
                          {est && (
                            <div className="cl-detail">
                              {presents.length === 0 ? (
                                <div className="cl-jour">
                                  <span>{t('mobile.non-enregistre')}</span>
                                </div>
                              ) : (
                                presents.map((c, n) => {
                                  const v = l.jours[Number(c) - 1]
                                  return (
                                    <div key={c} className="cl-jour">
                                      <span>{nomDuJour(Number(c) - 1)}</span>
                                      <span className="mono">{v === null || !totauxJour[n] ? '—' : pct(v / totauxJour[n])}</span>
                                      <span className="mono">{v === null ? '—' : nombre(v)}</span>
                                    </div>
                                  )
                                })
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
                {vus.length === 0 && q.trim() !== '' && <div className="cl-vide">{t('vs.aucun-resultat', { q })}</div>}
                {mien && <EspaceMaLigne />}
              </div>
            </div>
          </div>
        )}
      </div>
      {mien && actif && (
        <MaLigne uid={mien.uid} rang={rang.get(mien.uid) ?? null} tag={ctx.alliance?.tag} nom={mien.nom} valeur={nombre(mien.weekly)} avant={() => setQ('')} />
      )}
    </div>
  )
}
