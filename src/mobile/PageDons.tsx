/** Dons sur téléphone : le total de la semaine, puis une carte par membre. */

import { useMemo, useState } from 'react'
import { nombre } from '../data/format'
import { useSemainesDons } from '../data/hooks'
import { joursDonsManquants, joursPresents, lignesDons, semainesDonsDe } from '../data/membres'
import { nomDuJour, t } from '../i18n'
import { useCtx } from './AppMobile'
import { entree, pousse, Seg, Tete, useCompte } from './briques'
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
  const actif = ctx.page === 'dons'
  const lignes = useMemo(() => (doc ? lignesDons(doc) : []), [doc])
  const total = lignes.reduce((s, l) => s + l.weekly, 0)
  const donateurs = lignes.filter((l) => l.weekly > 0).length
  const n1 = useCompte(total, actif, `${ctx.ep}`)
  const n2 = useCompte(donateurs, actif, `${ctx.ep}`)

  const presents = doc ? joursPresents(doc) : []
  const montres = presents.slice(-3)
  const manquants = doc ? joursDonsManquants(doc, ctx.maintenant) : []
  const max = Math.max(1, ...lignes.map((l) => l.weekly))
  const tries = [...lignes].sort((a, b) =>
    tri === 'nom' ? a.nom.localeCompare(b.nom) : b.weekly - a.weekly || a.nom.localeCompare(b.nom),
  )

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
            <div className="lst">
              {tries.map((l, k) => (
                <div key={`${l.uid}|${ctx.ep}|${tri}`} className="row" style={{ padding: '14px 16px 12px', ...entree(actif, ctx.ep, k * 45) }}>
                  <div className="nom-valeur">
                    <span dir="auto">{l.nom}</span>
                    <span className="mono">{nombre(l.weekly)}</span>
                  </div>
                  <div className="barre-fine">
                    <div className="bar gx" style={{ width: `${(l.weekly / max) * 100}%`, animation: pousse(actif, ctx.ep, k * 45) }} />
                  </div>
                  {montres.length > 0 && (
                    <div className="trois">
                      {montres.map((c) => {
                        const v = l.jours[Number(c) - 1]
                        return (
                          <div key={c} className="case-chiffre">
                            <div>{nomDuJour(Number(c) - 1, 'court')}</div>
                            <div className="mono">{v === null ? '—' : nombre(v)}</div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
