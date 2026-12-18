/**
 * VS sur ordinateur, « Total » : les points cumulés de NOTRE alliance sur les quatre
 * semaines de la ligue, joueur par joueur. L'adversaire change chaque semaine : pas de
 * face-à-face ici, seulement notre classement.
 *
 * Une ligue jouée avant les relevés n'a que le total importé (`vsLigue`) : il sert alors,
 * et l'écran le dit.
 */

import { useMemo, useState } from 'react'
import type { SemaineVs } from '../data'
import { nombre } from '../data/format'
import { ligueDe, SEMAINES_PAR_LIGUE } from '../data/ligue'
import { cleAlliance, cumulLigue, type LigneLigueVs } from '../data/vs'
import { t } from '../i18n'
import { plie, useCompte } from '../mobile/briques'
import { useCtx } from '../mobile/selection'
import { useVsLigue } from '../reglages/vsLigue'
import { apparait, EnteteTri, entreeB, lueur, RechercheB, VideB } from './briques'

type Tri = 'rang' | 'nom' | number | 'total'

export function TotalLigueB({ semaines, chargement }: { semaines: SemaineVs[]; chargement: boolean }) {
  const ctx = useCtx()
  const importe = useVsLigue(ctx.cle, ctx.ligue)
  const [q, setQ] = useState('')
  const [tri, setTri] = useState<Tri>('rang')
  const [sens, setSens] = useState<1 | -1>(1)
  const [epLocal, setEpLocal] = useState(0)
  const ep = ctx.ep + epLocal

  const { lignes: toutes, releves, source } = useMemo(() => {
    const dedans = semaines
      .filter((s) => cleAlliance(s) === ctx.cle && ligueDe(s.semaineIso)?.ligue === ctx.ligue)
      .map((s) => ({ semaine: s, rangDansLigue: ligueDe(s.semaineIso)!.semaine }))
    const calcule = cumulLigue(dedans)
    if (calcule.length > 0)
      return { lignes: calcule, releves: new Set(dedans.map((d) => d.rangDansLigue)).size, source: 'releves' as const }
    const imp: LigneLigueVs[] = Object.entries(importe.valeurs)
      .map(([uid, v]) => ({ uid, nom: importe.noms[uid] ?? uid, tag: '', semaines: [null, null, null, null], total: v, rang: 0 }))
      .sort((a, b) => b.total - a.total || a.nom.localeCompare(b.nom))
      .map((l, i) => ({ ...l, rang: i + 1 }))
    return { lignes: imp, releves: 0, source: imp.length ? ('import' as const) : ('rien' as const) }
  }, [semaines, ctx.cle, ctx.ligue, importe])

  const somme = toutes.reduce((s, l) => s + l.total, 0)
  const n = useCompte(somme, true, `${ctx.ligue}|${ep}`)

  if (source === 'rien')
    return chargement ? (
      <VideB titre={t('mobile.chargement')} texte={t('mobile.chargement-texte')} />
    ) : (
      <VideB titre={t('mobile.rien')} texte={t('bureau.ligue-vide', { l: ctx.ligue })} />
    )

  const f = plie(q.trim())
  const filtres = f ? toutes.filter((l) => plie(l.nom).includes(f)) : toutes
  const valeur = (l: LigneLigueVs) => (typeof tri === 'number' ? (l.semaines[tri] ?? -1) : tri === 'total' ? l.total : 0)
  const lignes = [...filtres].sort((a, b) =>
    tri === 'nom' ? sens * a.nom.localeCompare(b.nom) : tri === 'rang' ? sens * (a.rang - b.rang) : sens * (valeur(a) - valeur(b)),
  )
  const max = Math.max(1, ...toutes.map((l) => l.total))
  const trie = (k: Tri) => {
    setSens(tri === k ? (sens === 1 ? -1 : 1) : k === 'rang' || k === 'nom' ? 1 : -1)
    setTri(k)
    setEpLocal((e) => e + 1)
  }
  const semainesCols = Array.from({ length: SEMAINES_PAR_LIGUE }, (_, k) => k)

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div className="card hero" onMouseMove={lueur} style={{ padding: '24px 28px', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap', ...apparait(0.05) }}>
        <div>
          <div style={{ fontSize: 14, color: 'var(--mu)' }}>
            {t('bureau.points-ligue', { l: ctx.ligue })} · {t('bureau.n-membres', { n: nombre(toutes.length) })}
          </div>
          <div className="mono" style={{ marginTop: 6, fontSize: 44, fontWeight: 600, color: 'var(--ac)', letterSpacing: '-.03em', lineHeight: 1.1 }}>
            {nombre(Math.round(n))}
          </div>
        </div>
        <span
          className="chip"
          style={{
            height: 28,
            background: source === 'import' || releves < SEMAINES_PAR_LIGUE ? 'rgba(255,200,87,.16)' : 'color-mix(in srgb,var(--ac) 16%,transparent)',
            color: source === 'import' || releves < SEMAINES_PAR_LIGUE ? 'var(--am)' : 'var(--ac)',
          }}
        >
          {source === 'import' ? t('bureau.total-importe') : t('bureau.semaines-relevees', { n: releves, total: SEMAINES_PAR_LIGUE })}
        </span>
      </div>

      <div className="card tbc" style={{ overflow: 'hidden', ...apparait(0.12) }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', padding: '18px 20px', borderBottom: '1px solid var(--ln)' }}>
          <RechercheB valeur={q} surSaisie={setQ} libelle={t('vs.rechercher')} />
          <div style={{ flex: 1 }} />
          <span style={{ fontSize: 13, color: 'var(--mu)' }}>{t('vs.n-joueurs', { n: nombre(toutes.length) })}</span>
        </div>
        <div className="defile sxw">
          <table className="tb">
            <thead>
              <tr>
                <th scope="col" style={{ width: 90 }}>
                  <EnteteTri actif={tri === 'rang'} sens={sens} surClic={() => trie('rang')}>
                    {t('bureau.rang')}
                  </EnteteTri>
                </th>
                <th scope="col">
                  <EnteteTri actif={tri === 'nom'} sens={sens} surClic={() => trie('nom')}>
                    {t('bureau.joueur')}
                  </EnteteTri>
                </th>
                {semainesCols.map((k) => (
                  <th key={k} scope="col" style={{ textAlign: 'right' }}>
                    <EnteteTri actif={tri === k} sens={sens} surClic={() => trie(k)}>
                      {t('contexte.sem', { n: k + 1 })}
                    </EnteteTri>
                  </th>
                ))}
                <th scope="col" style={{ textAlign: 'right', width: '28%' }}>
                  <EnteteTri actif={tri === 'total'} sens={sens} surClic={() => trie('total')}>
                    {t('commun.total')}
                  </EnteteTri>
                </th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((l, k) => {
                const medaille = l.rang <= 3
                return (
                  <tr key={`${l.uid}|${ep}`} className="tr mine" style={entreeB(ep, Math.min(k, 14) * 38)}>
                    <td>
                      <span className={medaille ? `medal m${l.rang}` : 'mono'} style={medaille ? undefined : { color: 'var(--mu)', fontSize: 14 }}>
                        {l.rang}
                      </span>
                    </td>
                    <td>
                      <span dir="auto" style={{ fontWeight: 600, fontSize: 15 }}>
                        {l.nom}
                      </span>
                    </td>
                    {l.semaines.map((v, s) => (
                      <td key={s} className="mono" style={{ textAlign: 'right', fontSize: 14, color: v === null ? 'var(--mu)' : 'var(--tx)' }}>
                        {v === null ? '—' : nombre(v)}
                      </td>
                    ))}
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 16, justifyContent: 'flex-end' }}>
                        <div className="c-bar" style={{ flex: 1, height: 6, borderRadius: 99, background: 'rgba(255,255,255,.06)', overflow: 'hidden' }}>
                          <div className="bar" style={{ height: '100%', width: `${Math.min(100, (l.total / max) * 100)}%`, background: 'var(--ac)' }} />
                        </div>
                        <span className="mono" style={{ minWidth: 120, textAlign: 'right', fontSize: 15, fontWeight: 600 }}>
                          {nombre(l.total)}
                        </span>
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
      </div>
    </section>
  )
}
