/**
 * LA PASTILLE DE CONTEXTE ET SON PANNEAU — sur téléphone seulement.
 *
 * Refonte mobile (2026-12-18) : l'alliance, la ligue et la semaine ne
 * sont plus trois rangées de menus en tête de chaque page (≈ 250 px avant le premier
 * chiffre) mais UNE pastille dans l'en-tête, « Wrgs · S40 · Sem. 1 ». Un appui ouvre un
 * panneau qui monte du bas (Material 3 « bottom sheet ») pour changer les trois.
 *
 * Elle écrit dans les MÊMES magasins que les menus des pages (`useAllianceVs`,
 * `choisisSemaine`) : changer ici, c'est changer partout, et les menus d'ordinateur
 * restent la vérité. Sur ordinateur, la pastille est masquée par la CSS.
 */

import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAllianceAutorisee } from '../acces/Acces'
import { useHorloge, usePuissances, useSemainesDons, useSemainesVs } from '../data/hooks'
import { datesDe, isoDeLigue, ligueDe, liguesProposees, semaineOuverte, SEMAINES_PAR_LIGUE } from '../data/ligue'
import {
  allianceSuivieRetenue,
  alliancesDesDocs,
  cleAllianceDoc,
  jourDeJeu,
  libelleAllianceSuivie,
} from '../data/membres'
import { t } from '../i18n'
import { MenuLangue } from '../i18n/Langue'
import { useAllianceVs } from '../reglages/allianceVs'
import { choisisSemaine, useSemaineChoisie } from '../reglages/semaineLigue'

export function ContexteMobile({ page }: { page: string }) {
  const maintenant = useHorloge(60_000)
  const vs = useSemainesVs()
  const dons = useSemainesDons()
  const puiss = usePuissances()
  const { choisie: memorisee, memorise } = useAllianceVs()
  const choisie = useSemaineChoisie()
  const autorisee = useAllianceAutorisee()
  const [ouvert, setOuvert] = useState(false)

  const tous = useMemo(
    () => [...vs.donnees, ...dons.donnees, ...puiss.donnees],
    [vs.donnees, dons.donnees, puiss.donnees],
  )
  const alliances = useMemo(
    () => alliancesDesDocs(tous).filter((a) => autorisee(a.cle)),
    [tous, autorisee],
  )
  const alliance = allianceSuivieRetenue(alliances, memorisee)

  // Les semaines publiées de la page affichée (ce que la page ouvrira par défaut).
  const docsPage = page === 'dons' ? dons.donnees : page === 'puissance' ? puiss.donnees : vs.donnees
  const publiees = alliance
    ? (docsPage as { semaineIso: string; allianceId: string; alliance: string; tag: string; publieAt: number | null }[])
        .filter((d) => cleAllianceDoc(d) === alliance.cle)
        .map((d) => d.semaineIso)
    : []
  const courante = jourDeJeu(maintenant).semaineIso
  const ouverte = semaineOuverte(choisie, publiees, courante)
  const ici = ligueDe(ouverte)
  const toutesSemaines = tous.map((d) => d.semaineIso)
  const ligues = liguesProposees([...toutesSemaines, courante, ouverte])

  // Échap ferme ; le défilement de la page est bloqué tant que le panneau est ouvert.
  useEffect(() => {
    if (!ouvert) return
    const surTouche = (e: KeyboardEvent) => e.key === 'Escape' && setOuvert(false)
    document.addEventListener('keydown', surTouche)
    document.body.classList.add('panneau-ouvert')
    return () => {
      document.removeEventListener('keydown', surTouche)
      document.body.classList.remove('panneau-ouvert')
    }
  }, [ouvert])

  if (!['vs', 'dons', 'puissance', 'train'].includes(page) || !ici) return null

  const etiquette = [
    alliance?.tag || alliance?.nom || '—',
    `S${ici.ligue}`,
    t('contexte.sem', { n: ici.semaine }),
  ].join(' · ')

  const ouvreLigue = (l: number) => {
    const dedans = toutesSemaines.filter((i) => ligueDe(i)?.ligue === l).sort()
    choisisSemaine(dedans.pop() ?? isoDeLigue(l, 1))
  }

  return (
    <>
      <button
        type="button"
        className="contexte-pastille"
        aria-haspopup="dialog"
        aria-expanded={ouvert}
        onClick={() => setOuvert(true)}
      >
        <span>{etiquette}</span>
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </button>
      {ouvert &&
        createPortal(
        <div className="panneau-fond" onClick={() => setOuvert(false)}>
          <div
            className="panneau-bas"
            role="dialog"
            aria-modal="true"
            aria-label={t('contexte.titre')}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="panneau-poignee" aria-hidden="true" />
            <h2>{t('contexte.titre')}</h2>

            {alliances.length > 0 && (
              <>
                <div className="panneau-rubrique">{t('commun.alliance')}</div>
                <div className="panneau-choix">
                  {alliances.map((a) => (
                    <button
                      key={a.cle}
                      type="button"
                      className="panneau-alliance"
                      aria-pressed={a.cle === alliance?.cle}
                      onClick={() => memorise(a.cle)}
                    >
                      <span>{libelleAllianceSuivie(a)}</span>
                      {a.cle === alliance?.cle && <span className="panneau-coche">✓</span>}
                    </button>
                  ))}
                </div>
              </>
            )}

            <div className="panneau-rubrique">{t('ligue.ligue')}</div>
            <div className="panneau-puces">
              {ligues.map((l) => (
                <button
                  key={l}
                  type="button"
                  className="puce"
                  aria-pressed={l === ici.ligue}
                  onClick={() => ouvreLigue(l)}
                >
                  S{l}
                </button>
              ))}
            </div>

            <div className="panneau-rubrique">
              {t('ligue.semaine-de-la-ligue')} · {datesDe(ouverte)}
            </div>
            <div className="panneau-puces">
              {Array.from({ length: SEMAINES_PAR_LIGUE }, (_, i) => {
                const iso = isoDeLigue(ici.ligue, i + 1)
                return (
                  <button
                    key={iso}
                    type="button"
                    className={`puce${publiees.includes(iso) ? '' : ' puce-vide'}`}
                    aria-pressed={iso === ouverte}
                    onClick={() => choisisSemaine(iso)}
                  >
                    {t('ligue.semaine-n', { n: i + 1 })}
                  </button>
                )
              })}
            </div>

            <div className="panneau-rubrique">{t('langue.titre')}</div>
            <MenuLangue />

            <button type="button" className="bouton primaire panneau-fini" onClick={() => setOuvert(false)}>
              {t('contexte.termine')}
            </button>
          </div>
        </div>,
          document.body,
        )}
    </>
  )
}
