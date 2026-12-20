/** Puissance sur téléphone : le relevé publié par l'APK, avec le T1 de la ligue sur chaque ligne. */

import { useMemo, useRef, useState } from 'react'
import { useAcces } from '../acces/Acces'
import { lisImportT1 } from '../data/train'
import { toast } from '../ui/Toast'
import { nombre, puissance } from '../data/format'
import { usePuissances } from '../data/hooks'
import { libelleLigue, referenceDe } from '../data/ligue'
import { lignesPuissance, puissancesDe } from '../data/membres'
import { t } from '../i18n'
import { useT1 } from '../reglages/t1'
import { useCtx } from './selection'
import { entree, plie, pousse, Recherche, Tete, useCompte } from './briques'
import { useUid } from '../reglages/uid'
import { EspaceMaLigne, MaLigne } from '../ui/MaLigne'
import { VideSemaine } from './VideSemaine'


export function PagePuissance() {
  const ctx = useCtx()
  const flux = usePuissances()
  const parSemaine = useMemo(() => puissancesDe(flux.donnees, ctx.cle), [flux.donnees, ctx.cle])
  const doc = parSemaine.get(ctx.ouverte)
  const refIso = referenceDe(ctx.ouverte)
  const ref = refIso ? parSemaine.get(refIso) : undefined
  const [q, setQ] = useState('')
  const actif = ctx.page === 'puissance'
  const lignes = useMemo(() => (doc ? lignesPuissance(doc, ref) : []), [doc, ref])
  const { uid: moi } = useUid()
  const parHeros = [...lignes].sort((a, b) => (b.heroPower ?? -1) - (a.heroPower ?? -1) || a.nom.localeCompare(b.nom))
  const kMien = moi ? parHeros.findIndex((l) => l.uid === moi) : -1
  const mien = kMien >= 0 ? parHeros[kMien] : undefined
  const total = lignes.reduce((s, l) => s + (l.heroPower ?? 0), 0)
  const n1 = useCompte(total, actif, `${ctx.ep}`)
  const max = Math.max(1, ...lignes.map((l) => l.heroPower ?? 0))
  const f = plie(q.trim())
  const tries = [...lignes]
    .sort((a, b) => (b.heroPower ?? -1) - (a.heroPower ?? -1) || a.nom.localeCompare(b.nom))
    .filter((l) => !f || plie(l.nom).includes(f))
  const t1 = useT1(ctx.cle, ctx.ligue)
  const { admin } = useAcces()
  const fichier = useRef<HTMLInputElement>(null)
  const occupe = t1.statut.etat === 'lecture' || t1.statut.etat === 'ecriture'

  // Même import que la page Puissance sur ordinateur : un CSV « joueur ; T1 », réservé aux R4/R5.
  const importe = async (f: File) => {
    const connus = new Set(lignes.map((l) => l.uid))
    const membres = [
      ...lignes.map((l) => ({ uid: l.uid, nom: l.nom })),
      ...Object.keys(t1.dossier.valeurs)
        .filter((uid) => !connus.has(uid))
        .map((uid) => ({ uid, nom: t1.dossier.noms[uid] ?? uid })),
    ]
    const r = lisImportT1(await f.text(), membres)
    const n = Object.keys(r.valeurs).length
    if (n === 0) {
      toast('Aucune valeur T1 reconnue dans ce fichier.', 'erreur')
      return
    }
    const noms = Object.fromEntries(membres.filter((m) => m.uid in r.valeurs).map((m) => [m.uid, m.nom]))
    const ok = await t1.importe(r.valeurs, noms)
    toast(
      ok ? `T1 enregistré pour ${n} joueur(s) sur la ligue S${ctx.ligue}.` : 'Import non enregistré.',
      ok ? 'ok' : 'erreur',
    )
  }
  const bouton = admin ? (
    <>
      <button type="button" className="btn-tete" onClick={() => fichier.current?.click()} disabled={!t1.lu || occupe}>
        {t1.statut.etat === 'ecriture' ? 'Enregistrement…' : 'Importer T1'}
      </button>
      <input
        ref={fichier}
        type="file"
        accept=".csv,.tsv,.txt,text/csv"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void importe(f)
          e.target.value = ''
        }}
      />
    </>
  ) : null

  return (
    <div className="pgi">
      <div className="col">
        <Tete titre={t('page.puissance')} sous={t('mobile.puissance-sous')} action={bouton} />
        {!doc ? (
          <VideSemaine chargement={flux.statut === 'chargement'} />
        ) : (
          <div className="pile14">
            <div className="card total-carte">
              <div>{t('mobile.puissance-heros', { n: nombre(lignes.length) })}</div>
              <div className="mono gros" style={{ fontSize: 30 }}>
                {nombre(Math.round(n1))}
              </div>
              {refIso && (
                <span className="chip m-ambre" style={{ marginTop: 12 }}>
                  {ref
                    ? t('mobile.progression-depuis', { ref: libelleLigue(refIso) })
                    : t('mobile.progression-sans', { ref: libelleLigue(refIso) })}
                </span>
              )}
            </div>
              <div className="pile14">
                <Recherche valeur={q} surSaisie={setQ} libelle={t('vs.rechercher')} />
                <div className="lst">
                  {tries.map((l, k) => (
                    <div key={`${l.uid}|${ctx.ep}`} data-ligne={l.uid} className="row" style={{ padding: '14px 16px 14px', ...entree(actif, ctx.ep, Math.min(k, 12) * 45) }}>
                      <div className="nom-valeur">
                        <span dir="auto">{l.nom}</span>
                        <span className="mono">{puissance(l.heroPower)}</span>
                      </div>
                      <div className="barre-fine">
                        <div className="bar gx" style={{ width: `${((l.heroPower ?? 0) / max) * 100}%`, animation: pousse(actif, ctx.ep, Math.min(k, 12) * 45) }} />
                      </div>
                      <div className="trois quatre" style={{ gridTemplateColumns: 'repeat(4,1fr)', gap: 6 }}>
                        <div className="case-chiffre">
                          <div>{t('mobile.armee')}</div>
                          <div className="mono">{puissance(l.armyPower)}</div>
                        </div>
                        <div className="case-chiffre">
                          <div>{t('commun.total')}</div>
                          <div className="mono">{puissance(l.power)}</div>
                        </div>
                        <div className="case-chiffre">
                          <div>{t('mobile.niveau')}</div>
                          <div className="mono">{l.lv ?? '—'}</div>
                        </div>
                        <div className="case-chiffre">
                          <div>T1</div>
                          <div className="mono">{l.uid in t1.dossier.valeurs ? puissance(t1.dossier.valeurs[l.uid]) : '-'}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                  {tries.length === 0 && q.trim() !== '' && (
                    <div style={{ padding: '32px 0', textAlign: 'center', color: 'var(--mu)', fontSize: 15 }}>
                      {t('vs.aucun-resultat', { q })}
                    </div>
                  )}
                  {mien && <EspaceMaLigne />}
                </div>
              </div>
          </div>
        )}
      </div>
      {mien && actif && (
        <MaLigne uid={mien.uid} rang={kMien + 1} tag={ctx.alliance?.tag} nom={mien.nom} valeur={puissance(mien.heroPower)} avant={() => setQ('')} />
      )}
    </div>
  )
}
