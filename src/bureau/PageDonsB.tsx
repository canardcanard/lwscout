/** Dons sur ordinateur : le total de la semaine, puis les membres jour par jour en tableau triable. */

import { useMemo, useState } from 'react'
import { nombre } from '../data/format'
import { useSemainesDons } from '../data/hooks'
import { joursDonsManquants, lignesDons, semainesDonsDe } from '../data/membres'
import { nomDuJour, t } from '../i18n'
import { plie, useCompte } from '../mobile/briques'
import { useCtx } from '../mobile/selection'
import { apparait, EnteteTri, entreeB, lueur, RechercheB } from './briques'
import { VideSemaineB } from './VideSemaineB'
import { premierDeMesUids, useMesUids } from '../reglages/uid'
import { EspaceMaLigne, MaLigne } from '../ui/MaLigne'

type Tri = 'nom' | 'total'

export function PageDonsB() {
  const ctx = useCtx()
  const flux = useSemainesDons()
  const doc = useMemo(
    () => semainesDonsDe(flux.donnees, ctx.cle).find((d) => d.semaineIso === ctx.ouverte),
    [flux.donnees, ctx.cle, ctx.ouverte],
  )
  const [tri, setTri] = useState<Tri>('total')
  const [sens, setSens] = useState<1 | -1>(-1)
  const [q, setQ] = useState('')
  const [epLocal, setEpLocal] = useState(0)
  const ep = ctx.ep + epLocal
  const lignes = useMemo(() => (doc ? lignesDons(doc) : []), [doc])
  const mesUids = useMesUids()
  const total = lignes.reduce((s, l) => s + l.weekly, 0)
  const donateurs = lignes.filter((l) => l.weekly > 0).length
  const n1 = useCompte(total, true, `${ctx.ep}`)
  const n2 = useCompte(donateurs, true, `${ctx.ep}`)

  if (!doc) return <VideSemaineB chargement={flux.statut === 'chargement'} />

  const manquants = joursDonsManquants(doc, ctx.maintenant)
  const max = Math.max(1, ...lignes.map((l) => l.weekly))
  const maxCase = Math.max(1, ...lignes.flatMap((l) => l.jours.map((v) => v ?? 0)))
  const f = plie(q.trim())
  const vues = lignes
    .filter((l) => !f || plie(l.nom).includes(f))
    .sort((a, b) => sens * (tri === 'nom' ? a.nom.localeCompare(b.nom) : a.weekly - b.weekly) || a.nom.localeCompare(b.nom))
  // Ta place, collée en bas de page : rang sur le total de la semaine.
  const parTotal = [...lignes].sort((a, b) => b.weekly - a.weekly || a.nom.localeCompare(b.nom))
  const mien = premierDeMesUids(mesUids, parTotal, (l) => l.weekly)
  const k = mien ? parTotal.indexOf(mien) : -1
  const trie = (k: Tri) => {
    setSens(tri === k ? (sens === 1 ? -1 : 1) : k === 'nom' ? 1 : -1)
    setTri(k)
    setEpLocal((e) => e + 1)
  }

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div className="card" onMouseMove={lueur} style={{ padding: '28px 32px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap', ...apparait(0.05) }}>
        <div>
          <div style={{ fontSize: 14, color: 'var(--mu)', fontWeight: 500 }}>{t('mobile.total-semaine')}</div>
          <div className="mono" style={{ marginTop: 6, fontSize: 44, fontWeight: 600, color: 'var(--ac)', letterSpacing: '-.02em' }}>
            {nombre(Math.round(n1))}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-end' }}>
          <span style={{ fontSize: 15 }}>
            {t('mobile.donateurs', { n: '\u0000', total: nombre(lignes.length) })
              .split('\u0000')
              .map((m, k) => (k === 0 ? <span key={k}>{m}<b className="mono">{nombre(Math.round(n2))}</b></span> : <span key={k}>{m}</span>))}
          </span>
          {manquants.length > 0 && (
            <span className="chip" style={{ background: 'rgba(255,200,87,.14)', color: 'var(--am)', height: 28 }}>
              {t('mobile.dons-manquants', { jours: manquants.map((c) => nomDuJour(Number(c) - 1)).join(', ') })}
            </span>
          )}
        </div>
      </div>

      <div className="card tbc" style={{ overflow: 'hidden', ...apparait(0.15) }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', padding: '18px 20px', borderBottom: '1px solid var(--ln)' }}>
          <RechercheB valeur={q} surSaisie={setQ} libelle={t('vs.rechercher')} />
        </div>
        <div className="sxw defile">
          <table className="tb">
            <thead>
              <tr>
                <th scope="col" style={{ width: '20%' }}>
                  <EnteteTri actif={tri === 'nom'} sens={sens} surClic={() => trie('nom')}>
                    {t('bureau.membre')}
                  </EnteteTri>
                </th>
                {Array.from({ length: 7 }, (_, j) => (
                  <th key={j} scope="col" style={{ width: '7%', textAlign: 'right' }}>
                    {nomDuJour(j, 'court')}
                  </th>
                ))}
                <th scope="col" style={{ width: '31%', textAlign: 'right' }}>
                  <EnteteTri actif={tri === 'total'} sens={sens} surClic={() => trie('total')}>
                    {t('commun.total')}
                  </EnteteTri>
                </th>
              </tr>
            </thead>
            <tbody>
              {vues.map((l, k) => (
                <tr key={`${l.uid}|${ep}`} data-ligne={l.uid} className="tr" style={entreeB(ep, Math.min(k, 14) * 38)}>
                  <td>
                    <span dir="auto" style={{ fontWeight: 600, fontSize: 15 }}>
                      {l.nom}
                    </span>
                  </td>
                  {l.jours.map((v, j) => (
                    <td
                      key={j}
                      className="mono"
                      style={{
                        textAlign: 'right',
                        fontSize: 14,
                        color: v === null ? 'var(--dim)' : 'var(--tx)',
                        background: v ? `color-mix(in srgb,var(--ac) ${Math.round((v / maxCase) * 28)}%,transparent)` : 'transparent',
                      }}
                    >
                      {v === null ? '—' : nombre(v)}
                    </td>
                  ))}
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16, justifyContent: 'flex-end' }}>
                      <div style={{ flex: 1, height: 6, borderRadius: 99, background: 'rgba(255,255,255,.06)', overflow: 'hidden' }}>
                        <div className="bar" style={{ height: '100%', width: `${(l.weekly / max) * 100}%`, background: 'var(--ac)' }} />
                      </div>
                      <span className="mono" style={{ width: 84, textAlign: 'right', fontSize: 15, fontWeight: 600 }}>
                        {nombre(l.weekly)}
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {vues.length === 0 && q.trim() !== '' && (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--mu)', fontSize: 15 }}>{t('vs.aucun-resultat', { q })}</div>
        )}
        <div style={{ padding: '16px 20px', borderTop: '1px solid var(--ln)', fontSize: 13, color: 'var(--mu)' }}>
          {t('bureau.n-membres', { n: nombre(lignes.length) })}
        </div>
      </div>
      {mien && (
        <>
          <EspaceMaLigne />
          <MaLigne uid={mien.uid} rang={k + 1} tag={ctx.alliance?.tag} nom={mien.nom} valeur={nombre(mien.weekly)} avant={() => setQ('')} />
        </>
      )}
    </section>
  )
}
