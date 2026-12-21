/**
 * LA BARRE DU HAUT, SUR TÉLÉPHONE (demande d'Anthony, 2026-12-20).
 *
 *   [ LWSCOUT ]  [ S40 | Semaine 1 | Normale  ✎ ]  [ drapeau ]  [ roue dentée ]
 *
 * • La marque ramène à l'accueil (`#accueil`).
 * • Au milieu, un champ qui prend la place libre et s'ouvre en entier au toucher : un
 *   sélecteur plein écran, roue des ligues à gauche, roue des semaines à droite (et les
 *   alliances au-dessus quand il y en a plusieurs). Rien ne change avant la coche.
 * • Le drapeau ouvre le même habit, avec une roue des langues.
 * • La roue dentée mène aux Réglages : c'est là qu'on change son UID.
 *
 * ── LE TYPE DE SEMAINE ──────────────────────────────────────────────────────────────
 *
 * « Normale / Éco / Push » se lit dans le réglage de la semaine (page Train) : une économie
 * posée = Éco ; sinon un jour en Push = Push ; sinon Normale. Même règle que
 * `typeSemaine` du fil Duel Vs.
 */

import { useCallback, useMemo, useState } from 'react'
import { datesDe, datesLigue, isoDeLigue, ligueDe, SEMAINES_PAR_LIGUE } from '../data/ligue'
import { type AllianceSuivie } from '../data/membres'
import { typeSemaine, type TypeSemaine } from '../data/train'
import { LANGUES, estLangue, infoLangue, t, type Cle, type Langue } from '../i18n'
import { Drapeau, useLangueAuto } from '../i18n/Drapeau'
import { useAcces } from '../acces/Acces'
import { useLangue } from '../i18n/Langue'
import { useDossierLu } from '../reglages/train'
import { choisisSemaine } from '../reglages/semaineLigue'
import { fixeApercu } from '../reglages/apercuLigue'
import { PleinEcran, Roue, type OptionRoue } from './Roue'
import type { PageConsole } from './selection'

/** La règle vit dans `data/train.ts` (`typeSemaine`), partagée avec VS et l'accueil. */
export const typeDeReglage = typeSemaine

const CLE_TYPE: Record<TypeSemaine, Cle> = {
  normale: 'nav.type-normale',
  eco: 'nav.type-eco',
  push: 'nav.type-push',
}

export function NavHaut({
  page,
  alliances,
  alliance,
  ligues,
  ligue,
  semaine,
  totalLigue,
  semainesDe,
  surTotal,
  memorise,
  apercu,
}: {
  page: PageConsole
  alliances: AllianceSuivie[]
  alliance: AllianceSuivie | null
  ligues: number[]
  ligue: number
  semaine: number
  totalLigue: boolean
  semainesDe: (cle: string) => string[]
  surTotal: (oui: boolean) => void
  memorise: (cle: string) => void
  /** Train, R4/R5 : la ligue de prévisualisation proposée en tête des ligues. */
  apercu?: number
}) {
  const [choix, setChoix] = useState(false)
  const [langues, setLangues] = useState(false)
  const { langue } = useLangue()
  const { admin } = useAcces()
  const cle = alliance?.cle ?? ''
  const total = totalLigue && page === 'vs'

  return (
    <header className="tete">
      <a className="m-marque disp marque-nom" href="#accueil" aria-label={t('nav.accueil')}>
        LW<span>SCOUT</span>
        <span className="marque-live" title="LIVE" aria-hidden="true" />
      </a>

      <button
        type="button"
        className="champ-semaine"
        aria-haspopup="dialog"
        aria-label={t('nav.choisir')}
        onClick={() => setChoix(true)}
        disabled={!ligue}
      >
        <span className="champ-semaine-texte">
          {ligue ? (
            <>
              <b>{(alliance?.tag || alliance?.nom || '—').slice(0, 4)}</b>
              <i aria-hidden="true">|</i>
              <span>S{ligue}</span>
              <i aria-hidden="true">|</i>
              {total ? t('commun.total') : t('contexte.sem', { n: semaine })}
            </>
          ) : (
            '—'
          )}
        </span>
        <svg className="champ-crayon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 20h4L19 9l-4-4L4 16z" />
        </svg>
      </button>

      <button
        type="button"
        className="nav-rond"
        aria-label={`${t('langue.titre')} : ${infoLangue(langue).nom}`}
        onClick={() => setLangues(true)}
      >
        <Drapeau langue={langue} hauteur={20} />
      </button>
      {admin && (
        <a className="nav-rond" href="#notes" aria-label={t('notes.icone')}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
            <path d="M14 3v6h6M8 13h8M8 17h5" />
          </svg>
        </a>
      )}
      <a className="nav-rond" href="#reglages" aria-label={t('page.reglages')}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
        </svg>
      </a>

      {choix && (
        <ChoixSemaine
          page={page}
          alliances={alliances}
          alliance={alliance}
          ligues={apercu ? [apercu, ...ligues] : ligues}
          ligue={ligue}
          semaine={total ? 0 : semaine}
          semainesDe={semainesDe}
          surFermer={() => setChoix(false)}
          surValider={(c, l, s) => {
            if (c && c !== cle) memorise(c)
            if (apercu && l === apercu) {
              fixeApercu(s === 0 ? 1 : s)
              setChoix(false)
              return
            }
            fixeApercu(null)
            surTotal(s === 0)
            choisisSemaine(isoDeLigue(l, s === 0 ? 1 : s))
            setChoix(false)
          }}
        />
      )}
      {langues && <ChoixLangueMobile surFermer={() => setLangues(false)} />}
    </header>
  )
}

/** Le sélecteur plein écran : alliance (s'il y en a plusieurs), ligue | semaine. */
function ChoixSemaine({
  page,
  alliances,
  alliance,
  ligues,
  ligue,
  semaine,
  semainesDe,
  surFermer,
  surValider,
}: {
  page: PageConsole
  alliances: AllianceSuivie[]
  alliance: AllianceSuivie | null
  ligues: number[]
  ligue: number
  semaine: number
  semainesDe: (cle: string) => string[]
  surFermer: () => void
  surValider: (cle: string, ligue: number, semaine: number) => void
}) {
  const [cle, setCle] = useState(alliance?.cle ?? '')
  const [l, setL] = useState(ligue)
  const [s, setS] = useState(semaine)
  const publiees = useMemo(() => semainesDe(cle), [semainesDe, cle])
  const dossier = useDossierLu(cle, l)

  // Changer de ligue pose la roue des semaines sur la dernière semaine publiée de cette
  // ligue, sinon sur la semaine 1 — comme les menus d'ordinateur.
  const choisisLigue = useCallback(
    (n: number) => {
      setL(n)
      if (s === 0) return
      const dedans = publiees.filter((i) => ligueDe(i)?.ligue === n).sort()
      setS(ligueDe(dedans.pop() ?? '')?.semaine ?? 1)
    },
    [publiees, s],
  )

  const optLigues: OptionRoue<number>[] = ligues.map((n) => ({
    valeur: n,
    libelle: `S${n}`,
    note: datesLigue(n),
  }))
  const optSemaines: OptionRoue<number>[] = [
    ...Array.from({ length: SEMAINES_PAR_LIGUE }, (_, k): OptionRoue<number> => {
      const iso = isoDeLigue(l, k + 1)
      const type = typeDeReglage(dossier.semaines[iso])
      return {
        valeur: k + 1,
        libelle: t('ligue.semaine-n', { n: k + 1 }),
        note: type === 'normale' ? undefined : <span className={`champ-type ${type}`}>{t(CLE_TYPE[type])}</span>,
        pale: !publiees.includes(iso),
      }
    }),
    ...(page === 'vs' ? [{ valeur: 0, libelle: t('commun.total') }] : []),
  ]
  const sv = optSemaines.some((o) => o.valeur === s) ? s : 1
  const typeChoisi = sv === 0 ? null : typeDeReglage(dossier.semaines[isoDeLigue(l, sv)])

  return (
    <PleinEcran titre={t('nav.ligue-semaine')} surFermer={surFermer} surValider={() => surValider(cle, l, sv)}>
      {/* La roue des alliances, au-dessus du résumé : tag en gros, nom complet dessous. */}
      <div className="roue-col roue-alliance">
        <div className="rubrique">{t('commun.alliance')}</div>
        <Roue<string>
          label={t('commun.alliance')}
          compacte
          options={alliances.map((a) => ({
            valeur: a.cle,
            libelle: (
              <span className="roue-alliance-ligne">
                <b>{a.tag || a.nom || '—'}</b>
                {a.nom && a.tag ? <small>{a.nom}</small> : null}
              </span>
            ),
          }))}
          valeur={cle}
          surChoix={setCle}
        />
      </div>
      {/* Le résumé de ce qui est choisi : ligue, semaine, et son type (Normale / Éco / Push). */}
      <div className="plein-resume" aria-live="polite">
        <b>S{l}</b>
        <i aria-hidden="true">|</i>
        {sv === 0 ? t('commun.total') : t('ligue.semaine-n', { n: sv })}
        {typeChoisi && (
          <>
            <i aria-hidden="true">|</i>
            <span className={`champ-type ${typeChoisi}`}>{t(CLE_TYPE[typeChoisi])}</span>
          </>
        )}
      </div>
      <div className="roues">
        <div className="roue-col">
          <div className="rubrique">{t('ligue.ligue')}</div>
          <Roue<number> label={t('ligue.ligue')} options={optLigues} valeur={l} surChoix={choisisLigue} />
        </div>
        <div className="roues-sep" aria-hidden="true" />
        <div className="roue-col">
          <div className="rubrique">{t('ligue.semaine-de-la-ligue')}</div>
          <Roue<number> label={t('ligue.semaine-de-la-ligue')} options={optSemaines} valeur={sv} surChoix={setS} />
        </div>
      </div>
      <p className="plein-dates">{sv === 0 ? datesLigue(l) : datesDe(isoDeLigue(l, sv))}</p>
    </PleinEcran>
  )
}

/** Le choix de la langue, au même format : une roue, drapeau et nom. */
function ChoixLangueMobile({ surFermer }: { surFermer: () => void }) {
  const { manuel, choisis } = useLangue()
  const auto = useLangueAuto()
  const [v, setV] = useState<string>(manuel ?? '')
  const options: OptionRoue<string>[] = [
    {
      valeur: '',
      libelle: (
        <span className="roue-langue">
          <Drapeau langue={auto} hauteur={20} />
          {t('langue.auto-court')}
        </span>
      ),
    },
    ...LANGUES.map((l) => ({
      valeur: l.code as string,
      libelle: (
        <span className="roue-langue">
          <Drapeau langue={l.code as Langue} hauteur={20} />
          {l.nom}
        </span>
      ),
    })),
  ]
  return (
    <PleinEcran
      titre={t('langue.titre')}
      surFermer={surFermer}
      surValider={() => {
        choisis(estLangue(v) ? v : null)
        surFermer()
      }}
    >
      <div className="roues une">
        <div className="roue-col">
          <Roue<string> label={t('langue.titre')} options={options} valeur={v} surChoix={setV} />
        </div>
      </div>
      <p className="plein-dates">{t('langue.auto')}</p>
    </PleinEcran>
  )
}
