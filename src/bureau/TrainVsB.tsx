/**
 * Train > Vs sur ordinateur — ce qui fait le classement VS que lit l'attribution :
 *
 *   • **Objectifs** : le plafond de la semaine ouverte (économie) et l'objectif minimal de
 *     chaque jour, du lundi au samedi (valable pour toute la ligue) ;
 *   • **Semaines** : le tableau de la semaine ouverte, un joueur par ligne — le mode de
 *     chaque jour (Normal, Éco, Push) et les dérogations par joueur.
 *
 * Mêmes données et mêmes gestes que la page historique (`reglages/train.ts`) : un brouillon
 * de ce navigateur jusqu'au bouton « Enregistrer ». Saisie réservée aux R4/R5.
 */

import { useMemo, useState } from 'react'
import { useAcces } from '../acces/Acces'
import type { SemaineVs } from '../data'
import { nombre, puissance } from '../data/format'
import { libelleLigue } from '../data/ligue'
import {
  JOURS_OBJECTIF,
  MODES_JOUR,
  PLAFOND_ECO_JOUR,
  lignesTrainVs,
  nombreSaisi,
  objectifDuJour,
  type CaseJour,
  type ModeJour,
} from '../data/train'
import { VS_JOURS } from '../data/vs'
import { majuscule, nomDuJour, t, type Cle } from '../i18n'
import { plie } from '../mobile/briques'
import { useCtx } from '../mobile/selection'
import { basculeDerogation, fixeEco, fixeMode, fixeObjectif, useDossier, useReglageSemaine } from '../reglages/train'
import { toast } from '../ui/Toast'
import { apparait, entreeB, lueur, RechercheB, SegB } from './briques'
import { VideSemaineB } from './VideSemaineB'

type SousVs = 'objectifs' | 'semaines'

export function TrainVsB({ alliance, semainesVs, ep }: { alliance: string; semainesVs: SemaineVs[]; ep: number }) {
  const ctx = useCtx()
  const [sous, setSous] = useState<SousVs>('objectifs')
  const semaine = semainesVs
    .filter((s) => s.semaineIso === ctx.ouverte)
    .sort((a, b) => (b.publieAt ?? 0) - (a.publieAt ?? 0))[0]
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, ...apparait(0) }}>
      <SegB<SousVs>
        label="Vs"
        role="tablist"
        largeur="min(100%,320px)"
        options={[
          ['objectifs', t('bureau.objectifs')],
          ['semaines', t('bureau.semaines')],
        ]}
        valeur={sous}
        surChoix={setSous}
      />
      {sous === 'objectifs' ? (
        <Objectifs alliance={alliance} ligue={ctx.ligue} iso={ctx.ouverte} />
      ) : semaine ? (
        <Semaine key={semaine.id} alliance={alliance} ligue={ctx.ligue} semaine={semaine} ep={ep} />
      ) : (
        <VideSemaineB />
      )}
    </div>
  )
}

/** Un nombre saisi : enregistré en quittant la case ou sur Entrée, Échap annule. */
function ChampNombre({
  valeur,
  surValeur,
  placeholder,
  label,
  disabled,
}: {
  valeur: number | null
  surValeur: (v: number | null) => void
  placeholder?: string
  label: string
  disabled?: boolean
}) {
  const [texte, setTexte] = useState<string | null>(null)
  const valide = () => {
    if (texte === null) return
    const v = nombreSaisi(texte)
    if (texte.trim() && v === null) toast(t('train.pas-un-nombre', { texte }), 'erreur')
    else surValeur(v)
    setTexte(null)
  }
  return (
    <input
      className="num-in"
      inputMode="numeric"
      aria-label={label}
      value={texte ?? (valeur === null ? '' : nombre(valeur))}
      placeholder={placeholder}
      disabled={disabled}
      title={disabled ? t('train.verrou') : undefined}
      onChange={(e) => setTexte(e.target.value)}
      onBlur={valide}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
        if (e.key === 'Escape') setTexte(null)
      }}
    />
  )
}

function Objectifs({ alliance, ligue, iso }: { alliance: string; ligue: number; iso: string }) {
  const { admin } = useAcces()
  const objectifs = useDossier(alliance, ligue).objectifs
  const reglage = useReglageSemaine(alliance, ligue, iso)
  return (
    <>
      <div className="card" onMouseMove={lueur} style={{ padding: '22px 24px', display: 'grid', gridTemplateColumns: 'minmax(220px,320px) 1fr', gap: 24, alignItems: 'center' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span className="disp" style={{ fontWeight: 600, fontSize: 16 }}>
            {t('bureau.plafond-semaine')}
          </span>
          <span style={{ fontSize: 13, color: 'var(--mu)' }}>{libelleLigue(iso)}</span>
          <ChampNombre
            label={t('train.eco')}
            valeur={reglage.eco}
            placeholder={t('train.aucun-plafond')}
            disabled={!admin}
            surValeur={(v) => fixeEco(alliance, ligue, iso, v)}
          />
        </label>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--mu)', lineHeight: 1.55 }}>
          <b style={{ color: 'var(--tx)', fontWeight: 600 }}>
            {reglage.eco === null ? t('train.sans-plafond') : t('train.plafond', { n: nombre(reglage.eco) })}
          </b>{' '}
          {t('train.explication', { eco: nombre(PLAFOND_ECO_JOUR) })}
        </p>
      </div>

      <div className="card" onMouseMove={lueur} style={{ padding: '22px 24px' }}>
        <div className="disp" style={{ fontWeight: 600, fontSize: 16 }}>
          {t('train.objectif-titre')}
        </div>
        <p style={{ margin: '6px 0 18px', fontSize: 13, color: 'var(--mu)', lineHeight: 1.55, maxWidth: 820 }}>{t('train.objectif-quoi')}</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: 12 }}>
          {Array.from({ length: JOURS_OBJECTIF }, (_, i) => (
            <label key={i} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span style={{ fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--mu)', fontWeight: 600 }}>{nomDuJour(i)}</span>
              <ChampNombre
                label={t('train.objectif-du', { jour: nomDuJour(i) })}
                valeur={objectifs[i] ?? null}
                placeholder={t('train.aucun')}
                disabled={!admin}
                surValeur={(v) => fixeObjectif(alliance, ligue, i, v)}
              />
            </label>
          ))}
        </div>
      </div>
    </>
  )
}

function Semaine({ alliance, ligue, semaine, ep }: { alliance: string; ligue: number; semaine: SemaineVs; ep: number }) {
  const { admin } = useAcces()
  const iso = semaine.semaineIso
  const reglage = useReglageSemaine(alliance, ligue, iso)
  const objectifs = useDossier(alliance, ligue).objectifs
  const lignes = useMemo(() => lignesTrainVs(semaine, reglage, objectifs), [semaine, reglage, objectifs])
  const [q, setQ] = useState('')
  const jours = Array.from({ length: VS_JOURS }, (_, i) => i)
  const f = plie(q.trim())
  const vues = f ? lignes.filter((l) => plie(l.nom).includes(f)) : lignes

  if (!semaine.allianceId || lignes.length === 0)
    return (
      <div className="card" style={{ padding: '40px 24px', textAlign: 'center', color: 'var(--mu)', fontSize: 15 }}>
        {!semaine.allianceId ? t('train.sans-alliance-id', { doc: `vs/${semaine.id}` }) : t('train.aucun-joueur-alliance')}
      </div>
    )

  return (
    <div className="card tbc" style={{ overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', padding: '18px 20px', borderBottom: '1px solid var(--ln)' }}>
        <RechercheB valeur={q} surSaisie={setQ} libelle={t('vs.rechercher')} />
        <div style={{ flex: 1 }} />
        <span style={{ fontSize: 13, color: 'var(--mu)' }}>
          {t('bureau.n-membres', { n: nombre(lignes.length) })} · {libelleLigue(iso)}
          {reglage.eco !== null ? ` · ${t('train.plafond', { n: nombre(reglage.eco) })}` : ''}
        </span>
      </div>
      <div className="sxw defile">
        <table className="tb" style={{ minWidth: 1040 }}>
          <thead>
            <tr>
              <th scope="col" style={{ verticalAlign: 'bottom', paddingBottom: 12 }}>
                {t('bureau.joueur')}
              </th>
              {jours.map((i) => {
                const obj = objectifDuJour(objectifs, i)
                return (
                  <th key={i} scope="col" style={{ height: 'auto', padding: '10px 8px', textAlign: 'right' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                      <span>{majuscule(nomDuJour(i, 'court'))}</span>
                      <select
                        className="sel"
                        disabled={!admin}
                        title={admin ? undefined : t('train.verrou')}
                        aria-label={t('train.mode-du', { jour: nomDuJour(i) })}
                        value={reglage.modes[i] ?? 'normal'}
                        onChange={(e) => fixeMode(alliance, ligue, iso, i, e.target.value as ModeJour)}
                      >
                        {MODES_JOUR.map((m) => (
                          <option key={m.cle} value={m.cle}>
                            {t(`mode.${m.cle}` as Cle)}
                          </option>
                        ))}
                      </select>
                      <span style={{ fontSize: 11, letterSpacing: 0, textTransform: 'none', fontWeight: 500 }}>
                        {obj === null ? t('train.sans-objectif') : t('train.obj', { n: puissance(obj) })}
                      </span>
                    </div>
                  </th>
                )
              })}
              <th scope="col" style={{ textAlign: 'right', verticalAlign: 'bottom', paddingBottom: 12 }}>
                {t('commun.total')}
              </th>
            </tr>
          </thead>
          <tbody>
            {vues.map((l, k) => (
              <tr key={`${l.uid}|${ep}`} className="tr" style={entreeB(ep, Math.min(k, 14) * 38)}>
                <td>
                  <span dir="auto" style={{ fontWeight: 600, fontSize: 15 }}>
                    {l.nom}
                  </span>
                </td>
                {l.jours.map((c, i) => {
                  const sansObjectif = objectifDuJour(objectifs, i) === null
                  const sansReleve = c.brut === null
                  return (
                    <td key={i} style={{ padding: '0 8px', textAlign: 'right' }}>
                      <ScoreJour
                        c={c}
                        cliquable={admin && !sansObjectif && !sansReleve}
                        title={
                          c.brut === null
                            ? t('train.jour-non-releve')
                            : t('train.score-brut', { n: nombre(c.brut) }) +
                              (c.atteint === null ? '' : c.atteint ? ` · ${t('train.atteint')}` : ` · ${t('train.manque')}`) +
                              (!admin ? '' : sansObjectif ? ` · ${t('train.derog-sans-objectif')}` : ` · ${t('train.derog')}`)
                        }
                        label={t('train.derog-label', { nom: l.nom, jour: nomDuJour(i) })}
                        surClic={() => basculeDerogation(alliance, ligue, iso, l.uid, i)}
                      />
                    </td>
                  )
                })}
                <td className="mono" style={{ textAlign: 'right', fontSize: 15, fontWeight: 600 }} title={l.total < l.somme ? t('train.avant-plafond', { n: nombre(l.somme) }) : undefined}>
                  {nombre(l.total)}
                  {l.total < l.somme && <span style={{ display: 'block', fontSize: 11, color: 'var(--am)', fontWeight: 500 }}>{t('train.plafonne')}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: '14px 20px', borderTop: '1px solid var(--ln)', fontSize: 13, color: 'var(--mu)' }}>
        {jours.map((i) => {
          const cases = lignes.map((l) => l.jours[i])
          const ok = cases.filter((c) => c.atteint).length
          const juges = cases.filter((c) => c.atteint !== null).length
          return (
            <span key={i} className="chip" style={{ background: 'rgba(255,255,255,.06)', height: 26 }}>
              {majuscule(nomDuJour(i, 'court'))} · {juges ? t('train.a-l-objectif', { ok, n: juges }) : '—'}
            </span>
          )
        })}
        <span style={{ flex: 1 }} />
        <span>
          {t('commun.total')}{' '}
          <b className="mono" style={{ color: 'var(--tx)' }}>
            {nombre(lignes.reduce((s, l) => s + l.total, 0))}
          </b>
        </span>
      </div>
      {admin && <div style={{ padding: '0 20px 14px', fontSize: 13, color: 'var(--mu)' }}>{t('train.derog')}</div>}
    </div>
  )
}

/**
 * LE SCORE D'UN JOUR, qui se touche pour valider l'objectif (demande d'Anthony du
 * 2026-12-20 : « retire les cases à cocher, un clic suffit sur le score »). Le score affiché
 * reste le sien ; une dérogation le marque d'un crayon vert et le passe en « atteint ».
 */
function ScoreJour({
  c,
  cliquable,
  title,
  label,
  surClic,
}: {
  c: CaseJour
  cliquable: boolean
  title: string
  label: string
  surClic: () => void
}) {
  const classe = `mono sc ${c.atteint === null ? '' : c.atteint ? 'ok' : 'ko'}${c.derogation ? ' sc-derog' : ''}`
  const contenu = (
    <>
      {c.derogation && (
        <svg className="sc-crayon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
      )}
      {c.retenu === null ? '—' : nombre(c.retenu)}
    </>
  )
  if (!cliquable)
    return (
      <span className={classe} title={title} style={c.atteint === null ? { color: 'var(--mu)' } : undefined}>
        {contenu}
      </span>
    )
  return (
    <button type="button" className={`${classe} sc-btn`} title={title} aria-label={label} aria-pressed={c.derogation} onClick={surClic}>
      {contenu}
    </button>
  )
}
