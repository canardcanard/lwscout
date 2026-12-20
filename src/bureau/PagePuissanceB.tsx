/**
 * Puissance sur ordinateur : le total héros, puis les membres en tableau triable, avec le
 * T1 de la ligue sur chaque ligne. L'import du T1 est réservé aux R4/R5.
 */

import { useMemo, useRef, useState } from 'react'
import { useAcces } from '../acces/Acces'
import { nombre, puissance } from '../data/format'
import { usePuissances } from '../data/hooks'
import { libelleLigue, referenceDe } from '../data/ligue'
import { lignesPuissance, puissancesDe, type LignePuissance } from '../data/membres'
import { lisImportT1 } from '../data/train'
import { t } from '../i18n'
import { plie, useCompte } from '../mobile/briques'
import { useCtx } from '../mobile/selection'
import { useT1 } from '../reglages/t1'
import { toast } from '../ui/Toast'
import { apparait, EnteteTri, entreeB, lueur, RechercheB } from './briques'
import { VideSemaineB } from './VideSemaineB'
import { useUid } from '../reglages/uid'
import { EspaceMaLigne, MaLigne } from '../ui/MaLigne'

type Tri = 'nom' | 'heroPower' | 'armyPower' | 'power' | 'lv' | 't1' | 'evolution'

export function PagePuissanceB() {
  const ctx = useCtx()
  const flux = usePuissances()
  const parSemaine = useMemo(() => puissancesDe(flux.donnees, ctx.cle), [flux.donnees, ctx.cle])
  const doc = parSemaine.get(ctx.ouverte)
  const refIso = referenceDe(ctx.ouverte)
  const ref = refIso ? parSemaine.get(refIso) : undefined
  const [tri, setTri] = useState<Tri>('heroPower')
  const [sens, setSens] = useState<1 | -1>(-1)
  const [q, setQ] = useState('')
  const [epLocal, setEpLocal] = useState(0)
  const ep = ctx.ep + epLocal
  const lignes = useMemo(() => (doc ? lignesPuissance(doc, ref) : []), [doc, ref])
  const total = lignes.reduce((s, l) => s + (l.heroPower ?? 0), 0)
  const n1 = useCompte(total, true, `${ctx.ep}`)
  const t1 = useT1(ctx.cle, ctx.ligue)
  const { admin } = useAcces()
  const fichier = useRef<HTMLInputElement>(null)
  const { uid: moi } = useUid()
  const occupe = t1.statut.etat === 'lecture' || t1.statut.etat === 'ecriture'

  if (!doc) return <VideSemaineB chargement={flux.statut === 'chargement'} />

  const valeurT1 = (uid: string): number | null => (uid in t1.dossier.valeurs ? t1.dossier.valeurs[uid] : null)
  const valeur = (l: LignePuissance, k: Tri): number | null => (k === 't1' ? valeurT1(l.uid) : k === 'nom' ? 0 : l[k])
  const f = plie(q.trim())
  const vues = lignes
    .filter((l) => !f || plie(l.nom).includes(f))
    .sort((a, b) => {
      if (tri === 'nom') return sens * a.nom.localeCompare(b.nom)
      const va = valeur(a, tri)
      const vb = valeur(b, tri)
      if (va === null && vb === null) return a.nom.localeCompare(b.nom)
      if (va === null) return 1
      if (vb === null) return -1
      return sens * (va - vb) || a.nom.localeCompare(b.nom)
    })
  const max = Math.max(1, ...lignes.map((l) => l.heroPower ?? 0))
  // Ta place, collée en bas de page : rang sur la puissance des héros.
  const parHeros = [...lignes].sort((a, b) => (b.heroPower ?? -1) - (a.heroPower ?? -1) || a.nom.localeCompare(b.nom))
  const kMien = moi ? parHeros.findIndex((l) => l.uid === moi) : -1
  const mien = kMien >= 0 ? parHeros[kMien] : undefined
  const trie = (k: Tri) => {
    setSens(tri === k ? (sens === 1 ? -1 : 1) : k === 'nom' ? 1 : -1)
    setTri(k)
    setEpLocal((e) => e + 1)
  }

  const importe = async (fi: File) => {
    const connus = new Set(lignes.map((l) => l.uid))
    const membres = [
      ...lignes.map((l) => ({ uid: l.uid, nom: l.nom })),
      ...Object.keys(t1.dossier.valeurs)
        .filter((uid) => !connus.has(uid))
        .map((uid) => ({ uid, nom: t1.dossier.noms[uid] ?? uid })),
    ]
    const r = lisImportT1(await fi.text(), membres)
    const n = Object.keys(r.valeurs).length
    if (n === 0) {
      toast('Aucune valeur T1 reconnue dans ce fichier.', 'erreur')
      return
    }
    const noms = Object.fromEntries(membres.filter((m) => m.uid in r.valeurs).map((m) => [m.uid, m.nom]))
    const ok = await t1.importe(r.valeurs, noms)
    toast(ok ? `T1 enregistré pour ${n} joueur(s) sur la ligue S${ctx.ligue}.` : 'Import non enregistré.', ok ? 'ok' : 'erreur')
  }

  const evo = (v: number | null) =>
    v === null ? (
      <span style={{ color: 'var(--dim)' }}>—</span>
    ) : (
      <span style={{ color: v > 0 ? 'var(--ac)' : v < 0 ? '#ff7a7a' : 'var(--mu)' }}>
        {v > 0 ? '+' : v < 0 ? '−' : ''}
        {puissance(Math.abs(v))}
      </span>
    )

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div className="card" onMouseMove={lueur} style={{ padding: '28px 32px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap', ...apparait(0.05) }}>
        <div>
          <div style={{ fontSize: 14, color: 'var(--mu)', fontWeight: 500 }}>{t('mobile.puissance-heros', { n: nombre(lignes.length) })}</div>
          <div className="mono" style={{ marginTop: 6, fontSize: 44, fontWeight: 600, color: 'var(--ac)', letterSpacing: '-.02em' }}>
            {nombre(Math.round(n1))}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-end' }}>
          {admin && (
            <>
              <button type="button" className="savebtn" onClick={() => fichier.current?.click()} disabled={!t1.lu || occupe}>
                {t1.statut.etat === 'ecriture' && <span className="spin" />}
                {t1.statut.etat === 'ecriture' ? 'Enregistrement…' : 'Importer T1'}
              </button>
              <input
                ref={fichier}
                type="file"
                accept=".csv,.tsv,.txt,text/csv"
                hidden
                onChange={(e) => {
                  const fi = e.target.files?.[0]
                  if (fi) void importe(fi)
                  e.target.value = ''
                }}
              />
            </>
          )}
          {refIso && (
            <span className="chip" style={{ background: 'rgba(255,200,87,.14)', color: 'var(--am)', height: 28 }}>
              {ref ? t('mobile.progression-depuis', { ref: libelleLigue(refIso) }) : t('mobile.progression-sans', { ref: libelleLigue(refIso) })}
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
                <th scope="col" style={{ width: '30%' }}>
                  <EnteteTri actif={tri === 'heroPower'} sens={sens} surClic={() => trie('heroPower')}>
                    {t('bureau.puissance-heros')}
                  </EnteteTri>
                </th>
                {(
                  [
                    ['armyPower', t('mobile.armee'), '11%'],
                    ['power', t('commun.total'), '11%'],
                    ['lv', t('mobile.niveau'), '8%'],
                    ['t1', 'T1', '9%'],
                    ['evolution', t('bureau.progression'), '11%'],
                  ] as [Tri, string, string][]
                ).map(([k, lib, w]) => (
                  <th key={k} scope="col" style={{ width: w, textAlign: 'right' }}>
                    <EnteteTri actif={tri === k} sens={sens} surClic={() => trie(k)}>
                      {lib}
                    </EnteteTri>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {vues.map((l, k) => {
                const v1 = valeurT1(l.uid)
                return (
                  <tr key={`${l.uid}|${ep}`} data-ligne={l.uid} className="tr" style={entreeB(ep, Math.min(k, 14) * 38)}>
                    <td>
                      <span dir="auto" style={{ fontWeight: 600, fontSize: 15 }}>
                        {l.nom}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                        <div style={{ flex: 1, height: 6, borderRadius: 99, background: 'rgba(255,255,255,.06)', overflow: 'hidden' }}>
                          <div className="bar" style={{ height: '100%', width: `${((l.heroPower ?? 0) / max) * 100}%`, background: 'var(--ac)' }} />
                        </div>
                        <span className="mono" style={{ width: 84, textAlign: 'right', fontSize: 15, fontWeight: 600 }}>
                          {puissance(l.heroPower)}
                        </span>
                      </div>
                    </td>
                    <td className="mono" style={{ textAlign: 'right', fontSize: 14, color: 'var(--mu)' }}>
                      {puissance(l.armyPower)}
                    </td>
                    <td className="mono" style={{ textAlign: 'right', fontSize: 14 }}>
                      {puissance(l.power)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <span className="chip mono" style={{ background: 'rgba(255,255,255,.08)' }}>
                        {l.lv ?? '—'}
                      </span>
                    </td>
                    <td className="mono" style={{ textAlign: 'right', fontSize: 14, color: v1 === null ? 'var(--dim)' : '#2dd4e6' }}>
                      {v1 === null ? '-' : puissance(v1)}
                    </td>
                    <td className="mono" style={{ textAlign: 'right', fontSize: 14 }}>
                      {evo(l.evolution)}
                    </td>
                  </tr>
                )
              })}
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
          <MaLigne uid={mien.uid} rang={kMien + 1} tag={ctx.alliance?.tag} nom={mien.nom} valeur={puissance(mien.heroPower)} avant={() => setQ('')} />
        </>
      )}
    </section>
  )
}
