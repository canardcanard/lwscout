/** Puissance sur téléphone : THP (relevé publié par l'APK) et T1 (dossier de la ligue). */

import { useMemo, useState } from 'react'
import { nombre, puissance } from '../data/format'
import { usePuissances } from '../data/hooks'
import { libelleLigue, referenceDe } from '../data/ligue'
import { lignesPuissance, puissancesDe } from '../data/membres'
import { t } from '../i18n'
import { useT1 } from '../reglages/t1'
import { useCtx } from './AppMobile'
import { entree, pousse, Seg, Tete, useCompte } from './briques'
import { VideSemaine } from './VideSemaine'

type Onglet = 'thp' | 't1'
type Tri = 'heroPower' | 'armyPower' | 'power'

export function PagePuissance() {
  const ctx = useCtx()
  const flux = usePuissances()
  const parSemaine = useMemo(() => puissancesDe(flux.donnees, ctx.cle), [flux.donnees, ctx.cle])
  const doc = parSemaine.get(ctx.ouverte)
  const refIso = referenceDe(ctx.ouverte)
  const ref = refIso ? parSemaine.get(refIso) : undefined
  const [onglet, setOnglet] = useState<Onglet>('thp')
  const [tri, setTri] = useState<Tri>('heroPower')
  const actif = ctx.page === 'puissance'
  const lignes = useMemo(() => (doc ? lignesPuissance(doc, ref) : []), [doc, ref])
  const total = lignes.reduce((s, l) => s + (l.heroPower ?? 0), 0)
  const n1 = useCompte(total, actif, `${ctx.ep}`)
  const max = Math.max(1, ...lignes.map((l) => l.heroPower ?? 0))
  const tries = [...lignes].sort((a, b) => (b[tri] ?? -1) - (a[tri] ?? -1) || a.nom.localeCompare(b.nom))
  const t1 = useT1(ctx.cle, ctx.ligue)
  const lignesT1 = Object.entries(t1.dossier.valeurs)
    .map(([uid, v]) => ({ uid, nom: t1.dossier.noms[uid] ?? uid, v }))
    .sort((a, b) => b.v - a.v)
  const maxT1 = Math.max(1, ...lignesT1.map((l) => l.v))

  return (
    <div className="pgi">
      <div className="col">
        <Tete titre={t('page.puissance')} sous={t('mobile.puissance-sous')} />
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
            <Seg<Onglet>
              label={t('commun.onglet')}
              mono
              options={[
                ['thp', 'THP'],
                ['t1', 'T1'],
              ]}
              valeur={onglet}
              surChoix={setOnglet}
            />
            {onglet === 't1' ? (
              lignesT1.length === 0 ? (
                <div className="card" style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--mu)', fontSize: 15 }}>
                  {t('mobile.aucun-t1')}
                </div>
              ) : (
                <div className="lst">
                  {lignesT1.map((l, k) => (
                    <div key={`${l.uid}|${ctx.ep}`} className="row" style={{ padding: '14px 16px 14px', ...entree(actif, ctx.ep, k * 45) }}>
                      <div className="nom-valeur">
                        <span dir="auto">{l.nom}</span>
                        <span className="mono">{puissance(l.v)}</span>
                      </div>
                      <div className="barre-fine">
                        <div className="bar gx" style={{ width: `${(l.v / maxT1) * 100}%`, animation: pousse(actif, ctx.ep, k * 45) }} />
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : (
              <div className="pile14">
                <Seg<Tri>
                  label={t('commun.trier-par')}
                  options={[
                    ['heroPower', t('mobile.heros')],
                    ['armyPower', t('mobile.armee')],
                    ['power', t('commun.total')],
                  ]}
                  valeur={tri}
                  surChoix={setTri}
                />
                <div className="lst">
                  {tries.map((l, k) => (
                    <div key={`${l.uid}|${ctx.ep}|${tri}`} className="row" style={{ padding: '14px 16px 14px', ...entree(actif, ctx.ep, k * 45) }}>
                      <div className="nom-valeur">
                        <span dir="auto">{l.nom}</span>
                        <span className="mono">{puissance(l.heroPower)}</span>
                      </div>
                      <div className="barre-fine">
                        <div className="bar gx" style={{ width: `${((l.heroPower ?? 0) / max) * 100}%`, animation: pousse(actif, ctx.ep, k * 45) }} />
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
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
