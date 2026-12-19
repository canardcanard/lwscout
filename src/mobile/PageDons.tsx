/** Dons sur téléphone : le total de la semaine, puis le classement des membres, avec recherche. */

import { useMemo, useState } from 'react'
import { nombre } from '../data/format'
import { useSemainesDons } from '../data/hooks'
import { joursDonsManquants, joursPresents, lignesDons, semainesDonsDe } from '../data/membres'
import { nomDuJour, t } from '../i18n'
import { useCtx } from './selection'
import { entree, plie, pousse, Recherche, Seg, Tete, useCompte } from './briques'
import { VideSemaine } from './VideSemaine'

type Tri = 'total' | 'nom'

export function PageDons() {
  const ctx = useCtx()
  const flux = useSemainesDons()
  const doc = useMemo(
    () => semainesDonsDe(flux.donnees, ctx.cle).find((d) => d.semaineIso === ctx.ouverte),
    [flux.donnees, ctx.cle, ctx.ouverte],
  )
  const [tri, setTri] = useState<Tri>('total')
  const [q, setQ] = useState('')
  const [ouvert, setOuvert] = useState('')
  const actif = ctx.page === 'dons'
  const lignes = useMemo(() => (doc ? lignesDons(doc) : []), [doc])
  const total = lignes.reduce((s, l) => s + l.weekly, 0)
  const donateurs = lignes.filter((l) => l.weekly > 0).length
  const n1 = useCompte(total, actif, `${ctx.ep}`)
  const n2 = useCompte(donateurs, actif, `${ctx.ep}`)

  const presents = doc ? joursPresents(doc) : []
  const manquants = doc ? joursDonsManquants(doc, ctx.maintenant) : []
  const max = Math.max(1, ...lignes.map((l) => l.weekly))
  const tries = [...lignes].sort((a, b) =>
    tri === 'nom' ? a.nom.localeCompare(b.nom) : b.weekly - a.weekly || a.nom.localeCompare(b.nom),
  )
  const rang = new Map(
    [...lignes]
      .sort((a, b) => b.weekly - a.weekly || a.nom.localeCompare(b.nom))
      .map((l, i) => [l.uid, i + 1] as const),
  )
  const f = plie(q.trim())
  const vus = f ? tries.filter((l) => plie(l.nom).includes(f)) : tries

  return (
    <div className="pgi">
      <div className="col">
        <Tete titre={t('page.dons')} sous={t('mobile.dons-sous')} />
        {!doc ? (
          <VideSemaine chargement={flux.statut === 'chargement'} />
        ) : (
          <div className="pile14">
            <div className="card total-carte">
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
            <Seg<Tri>
              label={t('commun.trier-par')}
              options={[
                ['total', t('mobile.par-total')],
                ['nom', t('mobile.par-nom')],
              ]}
              valeur={tri}
              surChoix={setTri}
            />
            <Recherche valeur={q} surSaisie={(v) => { setQ(v); setOuvert('') }} libelle={t('vs.rechercher')} />
            <div className="ligne-compte">
              <span />
              <span>{t('mobile.touchez-detail')}</span>
            </div>
            <div className="lst">
              {vus.map((l, k) => {
                const est = ouvert === l.uid
                const r = rang.get(l.uid) ?? 0
                const medaille = r <= 3 && l.weekly > 0
                return (
                  <div key={`${l.uid}|${ctx.ep}|${tri}`} style={entree(actif, ctx.ep, Math.min(k, 12) * 45)}>
                    <button
                      type="button"
                      className="row"
                      aria-expanded={est}
                      onClick={() => setOuvert(est ? '' : l.uid)}
                      style={{ borderColor: est ? 'var(--ac)' : 'var(--ln)' }}
                    >
                      <div className="ligne-vs">
                        <span
                          className={medaille ? `medal m${r}` : 'mono'}
                          style={medaille ? undefined : { color: 'var(--mu)', fontSize: 15, textAlign: 'center' }}
                        >
                          {r}
                        </span>
                        <div dir="auto" style={{ minWidth: 0, fontWeight: 600, fontSize: 16, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {l.nom}
                        </div>
                        <div className="mono" style={{ fontSize: 17, fontWeight: 600, textAlign: 'right' }}>
                          {nombre(l.weekly)}
                        </div>
                      </div>
                      <div style={{ height: 5, background: 'rgba(255,255,255,.06)' }}>
                        <div
                          className="bar gx"
                          style={{
                            height: '100%',
                            borderRadius: '0 99px 99px 0',
                            width: `${Math.min(100, (l.weekly / max) * 100)}%`,
                            background: 'var(--ac)',
                            animation: pousse(actif, ctx.ep, Math.min(k, 12) * 45),
                          }}
                        />
                      </div>
                      <div className={`xp${est ? ' open' : ''}`}>
                        <div>
                          {presents.length > 0 ? (
                            <div className="trois" style={{ padding: '0 16px 14px' }}>
                              {presents.map((c) => {
                                const v = l.jours[Number(c) - 1]
                                return (
                                  <div key={c} className="case-chiffre">
                                    <div>{nomDuJour(Number(c) - 1, 'court')}</div>
                                    <div className="mono">{v === null ? '—' : nombre(v)}</div>
                                  </div>
                                )
                              })}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </button>
                  </div>
                )
              })}
              {vus.length === 0 && q.trim() !== '' && (
                <div style={{ padding: '32px 0', textAlign: 'center', color: 'var(--mu)', fontSize: 15 }}>
                  {t('vs.aucun-resultat', { q })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
