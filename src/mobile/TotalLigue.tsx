/**
 * VS sur téléphone, « Total » : les points cumulés de NOTRE alliance sur la ligue, un joueur
 * par ligne ; toucher une ligne montre ses quatre semaines.
 */

import { useState } from 'react'
import type { SemaineVs } from '../data'
import { nombre } from '../data/format'
import { SEMAINES_PAR_LIGUE } from '../data/ligue'
import { t } from '../i18n'
import { entree, plie, pousse, Recherche, useCompte } from './briques'
import { useCtx } from './selection'
import { useTotalLigue } from './totalLigue'
import { premierDeMesUids, useMesUids } from '../reglages/uid'
import { EspaceMaLigne, MaLigne } from '../ui/MaLigne'
import { ValeurPlafonnee } from '../ui/AlerteSemaine'

export function TotalLigue({ semaines, chargement }: { semaines: SemaineVs[]; chargement: boolean }) {
  const ctx = useCtx()
  const actif = ctx.page === 'vs'
  const { lignes, releves, source } = useTotalLigue(semaines, ctx.cle, ctx.ligue)
  const [q, setQ] = useState('')
  const [ouvert, setOuvert] = useState('')
  const mesUids = useMesUids()
  const mien = premierDeMesUids(mesUids, lignes, (l) => l.total)
  const somme = lignes.reduce((s, l) => s + l.total, 0)
  const sommeAffichee = lignes.reduce((s, l) => s + l.compte, 0)
  const n = useCompte(sommeAffichee, actif, `${ctx.ligue}|${ctx.ep}`)

  if (source === 'rien')
    return (
      <div className="card m-vide">
        <div className="m-vide-titre">{chargement ? t('mobile.chargement') : t('mobile.rien')}</div>
        <div className="m-vide-texte">{chargement ? t('mobile.chargement-texte') : t('bureau.ligue-vide', { l: ctx.ligue })}</div>
      </div>
    )

  const f = plie(q.trim())
  const vus = f ? lignes.filter((l) => plie(l.nom).includes(f)) : lignes
  const max = Math.max(1, ...lignes.map((l) => l.total))
  const incomplet = source === 'import' || releves < SEMAINES_PAR_LIGUE

  return (
    <div className="pile14">
      <div className="card total-carte">
        <div>
          {t('bureau.points-ligue', { l: ctx.ligue })} · {t('bureau.n-membres', { n: nombre(lignes.length) })}
        </div>
        <div className="mono gros" style={{ fontSize: 36 }}>
          {nombre(Math.round(n))}
        </div>
        {sommeAffichee < somme && (
          <div className="valeur-plafonnee" style={{ fontSize: 15 }}>
            <span className="valeur-exacte">
              {t('semaine.plafonne')} ({nombre(somme)})
            </span>
          </div>
        )}
        <span className={`chip${incomplet ? ' m-ambre' : ''}`} style={{ marginTop: 12, ...(incomplet ? {} : { background: 'color-mix(in srgb,var(--ac) 16%,transparent)', color: 'var(--ac)' }) }}>
          {source === 'import' ? t('bureau.total-importe') : t('bureau.semaines-relevees', { n: releves, total: SEMAINES_PAR_LIGUE })}
        </span>
      </div>
      <Recherche
        valeur={q}
        surSaisie={(v) => {
          setQ(v)
          setOuvert('')
        }}
        libelle={t('vs.rechercher')}
      />
      <div className="ligne-compte">
        <span>{t('vs.n-joueurs', { n: nombre(lignes.length) })}</span>
        {source === 'releves' && <span>{t('mobile.touchez-detail')}</span>}
      </div>
      <div className="lst">
        {vus.map((l, k) => {
          const est = ouvert === l.uid
          const medaille = l.rang <= 3
          return (
            <div key={`${l.uid}|${ctx.ep}`} data-ligne={l.uid} style={entree(actif, ctx.ep, Math.min(k, 12) * 45)}>
              <button
                type="button"
                className="row"
                aria-expanded={est}
                onClick={() => setOuvert(est ? '' : l.uid)}
                style={{ borderColor: est ? 'var(--ac)' : 'var(--ln)', background: 'color-mix(in srgb,var(--ac) 6%,rgba(255,255,255,.04))' }}
              >
                <div className="ligne-vs">
                  <span className={medaille ? `medal m${l.rang}` : 'mono'} style={medaille ? undefined : { color: 'var(--mu)', fontSize: 15, textAlign: 'center' }}>
                    {l.rang}
                  </span>
                  <div dir="auto" style={{ minWidth: 0, fontWeight: 600, fontSize: 16, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {l.nom}
                  </div>
                  <ValeurPlafonnee
                    className="mono"
                    exact={l.total}
                    affiche={l.compte}
                    style={{ fontSize: 17, fontWeight: 600, textAlign: 'right' }}
                  />
                </div>
                <div style={{ height: 5, background: 'rgba(255,255,255,.06)' }}>
                  <div
                    className="bar gx"
                    style={{
                      height: '100%',
                      borderRadius: '0 99px 99px 0',
                      width: `${Math.min(100, (l.total / max) * 100)}%`,
                      background: 'var(--ac)',
                      animation: pousse(actif, ctx.ep, Math.min(k, 12) * 45),
                    }}
                  />
                </div>
                {source === 'releves' && (
                  <div className={`xp${est ? ' open' : ''}`}>
                    <div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 8, padding: '0 16px 14px' }}>
                        {l.semaines.map((v, s) => (
                          <div key={s} className="case-chiffre">
                            <div>{t('contexte.sem', { n: s + 1 })}</div>
                            <div className="mono">{v === null ? '—' : <ValeurPlafonnee exact={v} affiche={l.comptes[s] ?? v} aligne="left" />}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </button>
            </div>
          )
        })}
        {vus.length === 0 && q.trim() !== '' && (
          <div style={{ padding: '32px 0', textAlign: 'center', color: 'var(--mu)', fontSize: 15 }}>{t('vs.aucun-resultat', { q })}</div>
        )}
        {mien && <EspaceMaLigne />}
      </div>
      {mien && actif && (
        <MaLigne
          uid={mien.uid}
          rang={mien.rang}
          tag={mien.tag}
          nom={mien.nom}
          valeur={<ValeurPlafonnee exact={mien.total} affiche={mien.compte} />}
          avant={() => setQ('')}
        />
      )}
    </div>
  )
}
