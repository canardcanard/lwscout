/**
 * Train > Vs sur téléphone — mêmes données que l'ordinateur (`bureau/TrainVsB.tsx`) :
 *
 *   • **Objectifs** : le plafond de la semaine ouverte et l'objectif minimal de chaque jour ;
 *   • **Semaines** : un jour à la fois (puces en haut) — son mode (Normal, Éco, Push), son
 *     objectif, et la liste des joueurs avec leur score et leur case de dérogation.
 *
 * Saisie réservée aux R4/R5 ; brouillon jusqu'au bouton « Enregistrer ».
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
  type ModeJour,
} from '../data/train'
import { VS_JOURS } from '../data/vs'
import { majuscule, nomDuJour, t, type Cle } from '../i18n'
import { basculeDerogation, fixeEco, fixeMode, fixeObjectif, useDossier, useReglageSemaine } from '../reglages/train'
import { toast } from '../ui/Toast'
import { entree, plie, Recherche, Seg } from './briques'
import { useCtx } from './selection'
import { VideSemaine } from './VideSemaine'

type SousVs = 'objectifs' | 'semaines'

export function TrainVs({ alliance, semainesVs, actif }: { alliance: string; semainesVs: SemaineVs[]; actif: boolean }) {
  const ctx = useCtx()
  const [sous, setSous] = useState<SousVs>('objectifs')
  const semaine = semainesVs
    .filter((s) => s.semaineIso === ctx.ouverte)
    .sort((a, b) => (b.publieAt ?? 0) - (a.publieAt ?? 0))[0]
  return (
    <>
      <Seg<SousVs>
        label="Vs"
        role="tablist"
        taille={14}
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
        <Semaine key={semaine.id} alliance={alliance} ligue={ctx.ligue} semaine={semaine} actif={actif} />
      ) : (
        <VideSemaine />
      )}
    </>
  )
}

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
      <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
          <span className="disp" style={{ fontWeight: 600, fontSize: 17 }}>
            {t('bureau.plafond-semaine')}
          </span>
          <span style={{ fontSize: 13, color: 'var(--mu)' }}>{libelleLigue(iso)}</span>
        </div>
        <ChampNombre
          label={t('train.eco')}
          valeur={reglage.eco}
          placeholder={t('train.aucun-plafond')}
          disabled={!admin}
          surValeur={(v) => fixeEco(alliance, ligue, iso, v)}
        />
        <p style={{ margin: 0, fontSize: 13, color: 'var(--mu)', lineHeight: 1.5 }}>
          <b style={{ color: 'var(--tx)', fontWeight: 600 }}>
            {reglage.eco === null ? t('train.sans-plafond') : t('train.plafond', { n: nombre(reglage.eco) })}
          </b>{' '}
          {t('train.explication', { eco: nombre(PLAFOND_ECO_JOUR) })}
        </p>
      </div>
      <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span className="disp" style={{ fontWeight: 600, fontSize: 17 }}>
          {t('train.objectif-titre')}
        </span>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--mu)', lineHeight: 1.5 }}>{t('train.objectif-quoi')}</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 10 }}>
          {Array.from({ length: JOURS_OBJECTIF }, (_, i) => (
            <label key={i} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--mu)' }}>{majuscule(nomDuJour(i))}</span>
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

function Semaine({ alliance, ligue, semaine, actif }: { alliance: string; ligue: number; semaine: SemaineVs; actif: boolean }) {
  const ctx = useCtx()
  const { admin } = useAcces()
  const iso = semaine.semaineIso
  const reglage = useReglageSemaine(alliance, ligue, iso)
  const objectifs = useDossier(alliance, ligue).objectifs
  const lignes = useMemo(() => lignesTrainVs(semaine, reglage, objectifs), [semaine, reglage, objectifs])
  const [jour, setJour] = useState(0)
  const [q, setQ] = useState('')

  if (!semaine.allianceId || lignes.length === 0)
    return (
      <div className="card m-vide" style={{ padding: '40px 20px' }}>
        <div className="m-vide-texte">
          {!semaine.allianceId ? t('train.sans-alliance-id', { doc: `vs/${semaine.id}` }) : t('train.aucun-joueur-alliance')}
        </div>
      </div>
    )

  const obj = objectifDuJour(objectifs, jour)
  const sansObjectif = obj === null
  const cases = lignes.map((l) => l.jours[jour])
  const ok = cases.filter((c) => c.atteint).length
  const juges = cases.filter((c) => c.atteint !== null).length
  const releve = cases.some((c) => c.retenu !== null)
  const f = plie(q.trim())
  const vues = f ? lignes.filter((l) => plie(l.nom).includes(f)) : lignes

  return (
    <>
      <div className="scr chips chips-jours" role="group" aria-label={t('train.personnalisation')}>
        {Array.from({ length: VS_JOURS }, (_, i) => (
          <button key={i} type="button" className={`chipd${i === jour ? ' on' : ''}`} aria-pressed={i === jour} onClick={() => setJour(i)}>
            {majuscule(nomDuJour(i, 'court'))}
          </button>
        ))}
      </div>
      <div className="card" style={{ padding: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, fontWeight: 600 }}>
          {t('train.mode-du', { jour: nomDuJour(jour) })}
          <select
            className="sel"
            disabled={!admin}
            value={reglage.modes[jour] ?? 'normal'}
            onChange={(e) => fixeMode(alliance, ligue, iso, jour, e.target.value as ModeJour)}
          >
            {MODES_JOUR.map((m) => (
              <option key={m.cle} value={m.cle}>
                {t(`mode.${m.cle}` as Cle)}
              </option>
            ))}
          </select>
        </label>
        <span style={{ fontSize: 13, color: 'var(--mu)' }}>
          {sansObjectif ? t('train.sans-objectif') : t('train.obj', { n: puissance(obj) })}
          {juges > 0 && ` · ${t('train.a-l-objectif', { ok, n: juges })}`}
        </span>
      </div>
      <Recherche valeur={q} surSaisie={setQ} libelle={t('vs.rechercher')} />
      <div className="pile" style={{ gap: 8 }}>
        {vues.map((l, k) => {
          const c = l.jours[jour]
          const sansReleve = c.brut === null
          return (
            <div
              key={`${l.uid}|${ctx.ep}|${jour}`}
              className="row"
              style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 10px 10px 14px', ...entree(actif, ctx.ep, Math.min(k, 12) * 35) }}
            >
              <span style={{ flex: 1, minWidth: 0 }}>
                <span dir="auto" style={{ display: 'block', fontWeight: 600, fontSize: 16, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {l.nom}
                </span>
                {c.brut !== null && c.brut !== c.retenu && (
                  <span style={{ fontSize: 12, color: 'var(--mu)' }}>{t('train.score-brut', { n: nombre(c.brut) })}</span>
                )}
              </span>
              {admin && !sansObjectif && !sansReleve ? (
                <button
                  type="button"
                  className={`mono sc sc-btn ${c.atteint === null ? '' : c.atteint ? 'ok' : 'ko'}${c.derogation ? ' sc-derog' : ''}`}
                  aria-pressed={c.derogation}
                  aria-label={t('train.derog-label', { nom: l.nom, jour: nomDuJour(jour) })}
                  onClick={() => basculeDerogation(alliance, ligue, iso, l.uid, jour)}
                >
                  {c.derogation && <Coche />}
                  {c.retenu === null ? '—' : nombre(c.retenu)}
                </button>
              ) : (
                <span className={`mono sc ${c.atteint === null ? '' : c.atteint ? 'ok' : 'ko'}${c.derogation ? ' sc-derog' : ''}`} style={c.atteint === null ? { color: 'var(--mu)' } : undefined}>
                  {c.derogation && <Coche />}
                  {c.retenu === null ? '—' : nombre(c.retenu)}
                </span>
              )}
            </div>
          )
        })}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 6px', fontSize: 14, color: 'var(--mu)' }}>
        <span>{t('commun.total')}</span>
        <b className="mono" style={{ color: 'var(--tx)' }}>
          {releve ? nombre(cases.reduce((x, c) => x + (c.retenu ?? 0), 0)) : '—'}
        </b>
      </div>
      <div className="pied" style={{ fontSize: 13 }}>
        {t('train.derog')}
      </div>
    </>
  )
}

/** Le crayon vert d'une dérogation, à gauche du score. */
function Coche() {
  return (
    <svg className="sc-crayon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  )
}
