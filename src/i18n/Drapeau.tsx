/**
 * LE DRAPEAU DE LA LANGUE, EN IMAGE — et le bouton qui le porte dans les en-têtes.
 *
 * Demande d'Anthony (2026-12-20) : « Rend le drapeau beaucoup plus visible (image de
 * drapeau), agrandis le drapeau ». Les émojis 🇫🇷 ne s'affichent pas en drapeau sous
 * Windows (on y lit deux lettres « FR ») et un `<select>` natif ne sait pas montrer une
 * image. Les douze drapeaux sont donc dessinés ici en SVG, simplifiés mais reconnaissables,
 * sans fichier ni requête : ils s'affichent pareil partout.
 *
 * `BoutonDrapeau` remplace l'ancien menu natif de l'ordinateur : un bouton qui montre le
 * drapeau de la langue en cours, et une liste déroulante drapeau + nom. Sur téléphone, le
 * choix se fait dans le sélecteur plein écran (`mobile/NavHaut.tsx`).
 */

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { LANGUES, choisisLangue, estLangue, infoLangue, t, type Langue } from '.'
import { useLangue } from './Langue'
import './drapeau.css'

/** Le pays dont on montre le drapeau, pour chaque langue (celui de `LANGUES`). */
export const PAYS_DU_DRAPEAU: Record<Langue, string> = {
  fr: 'FR',
  en: 'GB',
  es: 'ES',
  pt: 'BR',
  de: 'DE',
  it: 'IT',
  ru: 'RU',
  tr: 'TR',
  ja: 'JP',
  ko: 'KR',
  zh: 'TW',
  vi: 'VN',
}

/** Les points d'une étoile à `n` branches (rayons extérieur R, intérieur r). */
function etoile(cx: number, cy: number, R: number, r: number, n = 5, rotation = -90): string {
  const pts: string[] = []
  for (let k = 0; k < n * 2; k++) {
    const a = ((rotation + (k * 180) / n) * Math.PI) / 180
    const rr = k % 2 ? r : R
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`)
  }
  return pts.join(' ')
}

const bandesV = (a: string, b: string, c: string) => (
  <>
    <rect width="10" height="20" fill={a} />
    <rect x="10" width="10" height="20" fill={b} />
    <rect x="20" width="10" height="20" fill={c} />
  </>
)
const bandesH = (a: string, b: string, c: string) => (
  <>
    <rect width="30" height="6.67" fill={a} />
    <rect y="6.67" width="30" height="6.67" fill={b} />
    <rect y="13.33" width="30" height="6.67" fill={c} />
  </>
)

/** Un trigramme coréen simplifié : trois barres pleines. */
const trigramme = (x: number, y: number, angle: number) => (
  <g transform={`translate(${x} ${y}) rotate(${angle})`} fill="#000">
    <rect x="-2.6" y="-2" width="5.2" height="0.9" />
    <rect x="-2.6" y="-0.45" width="5.2" height="0.9" />
    <rect x="-2.6" y="1.1" width="5.2" height="0.9" />
  </g>
)

const DESSINS: Record<string, ReactNode> = {
  FR: bandesV('#0055A4', '#FFFFFF', '#EF4135'),
  IT: bandesV('#009246', '#FFFFFF', '#CE2B37'),
  DE: bandesH('#000000', '#DD0000', '#FFCE00'),
  RU: bandesH('#FFFFFF', '#0039A6', '#D52B1E'),
  ES: (
    <>
      <rect width="30" height="20" fill="#AA151B" />
      <rect y="5" width="30" height="10" fill="#F1BF00" />
    </>
  ),
  GB: (
    <>
      <rect width="30" height="20" fill="#012169" />
      <path d="M0 0 30 20M30 0 0 20" stroke="#FFFFFF" strokeWidth="4" />
      <path d="M0 0 30 20M30 0 0 20" stroke="#C8102E" strokeWidth="1.4" />
      <path d="M15 0v20M0 10h30" stroke="#FFFFFF" strokeWidth="6" />
      <path d="M15 0v20M0 10h30" stroke="#C8102E" strokeWidth="3.4" />
    </>
  ),
  BR: (
    <>
      <rect width="30" height="20" fill="#009C3B" />
      <path d="M15 2.2 27.6 10 15 17.8 2.4 10z" fill="#FFDF00" />
      <circle cx="15" cy="10" r="4.6" fill="#002776" />
      <path d="M10.6 9.1c3-.7 6.4-.2 8.9 1.5" stroke="#FFFFFF" strokeWidth="0.9" fill="none" />
    </>
  ),
  TR: (
    <>
      <rect width="30" height="20" fill="#E30A17" />
      <circle cx="11.5" cy="10" r="5" fill="#FFFFFF" />
      <circle cx="12.75" cy="10" r="4" fill="#E30A17" />
      <polygon points={etoile(18.2, 10, 2.5, 1, 5, 180)} fill="#FFFFFF" />
    </>
  ),
  JP: (
    <>
      <rect width="30" height="20" fill="#FFFFFF" />
      <circle cx="15" cy="10" r="6" fill="#BC002D" />
    </>
  ),
  KR: (
    <>
      <rect width="30" height="20" fill="#FFFFFF" />
      <g transform="rotate(33.7 15 10)">
        <path d="M10 10a5 5 0 0 1 10 0z" fill="#CD2E3A" />
        <path d="M10 10a5 5 0 0 0 10 0z" fill="#0047A0" />
        <circle cx="12.5" cy="10" r="2.5" fill="#CD2E3A" />
        <circle cx="17.5" cy="10" r="2.5" fill="#0047A0" />
      </g>
      {trigramme(5.6, 4.4, -56.3)}
      {trigramme(24.4, 15.6, -56.3)}
      {trigramme(24.4, 4.4, 56.3)}
      {trigramme(5.6, 15.6, 56.3)}
    </>
  ),
  TW: (
    <>
      <rect width="30" height="20" fill="#FE0000" />
      <rect width="15" height="10" fill="#000095" />
      <polygon points={etoile(7.5, 5, 3.6, 2, 12)} fill="#FFFFFF" />
      <circle cx="7.5" cy="5" r="2" fill="#000095" />
      <circle cx="7.5" cy="5" r="1.6" fill="#FFFFFF" />
    </>
  ),
  VN: (
    <>
      <rect width="30" height="20" fill="#DA251D" />
      <polygon points={etoile(15, 10.4, 6, 2.4)} fill="#FFCD00" />
    </>
  ),
}

/** Le drapeau d'une langue, en image. `hauteur` en pixels ; le rapport est 3:2. */
export function Drapeau({ langue, hauteur = 20, titre }: { langue: Langue; hauteur?: number; titre?: string }) {
  const pays = PAYS_DU_DRAPEAU[langue]
  return (
    <svg
      className="drapeau"
      width={Math.round(hauteur * 1.5)}
      height={hauteur}
      viewBox="0 0 30 20"
      role={titre ? 'img' : undefined}
      aria-label={titre}
      aria-hidden={titre ? undefined : true}
    >
      <defs>
        <clipPath id={`drp-${pays}`}>
          <rect width="30" height="20" rx="2.6" />
        </clipPath>
      </defs>
      <g clipPath={`url(#drp-${pays})`}>{DESSINS[pays]}</g>
      <rect x=".25" y=".25" width="29.5" height="19.5" rx="2.5" fill="none" stroke="rgba(255,255,255,.22)" strokeWidth=".5" />
    </svg>
  )
}

/** La langue que choisirait « Automatique », pour en montrer le drapeau. */
export function useLangueAuto(): Langue {
  const { pays } = useLangue()
  return choisisLangue({
    manuel: null,
    pays,
    navigateur: typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : null,
  }).langue
}

/**
 * LE BOUTON DRAPEAU DE L'EN-TÊTE (ordinateur, et pages Bot / Réglages). Un appui ouvre la
 * liste ; un appui ailleurs ou Échap la ferme.
 */
export function BoutonDrapeau({ className = '' }: { className?: string }) {
  const { langue, manuel, choisis } = useLangue()
  const auto = useLangueAuto()
  const [ouvert, setOuvert] = useState(false)
  const racine = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!ouvert) return
    const dehors = (e: PointerEvent) => {
      if (!racine.current?.contains(e.target as Node)) setOuvert(false)
    }
    const touche = (e: KeyboardEvent) => e.key === 'Escape' && setOuvert(false)
    document.addEventListener('pointerdown', dehors)
    document.addEventListener('keydown', touche)
    return () => {
      document.removeEventListener('pointerdown', dehors)
      document.removeEventListener('keydown', touche)
    }
  }, [ouvert])

  const choix = (l: Langue | null) => {
    choisis(l)
    setOuvert(false)
  }

  return (
    <div className={`drp ${className}`} ref={racine}>
      <button
        type="button"
        className="drp-bouton"
        aria-haspopup="listbox"
        aria-expanded={ouvert}
        aria-label={`${t('langue.titre')} : ${infoLangue(langue).nom}`}
        title={`${t('langue.titre')} : ${infoLangue(langue).nom}`}
        onClick={() => setOuvert((o) => !o)}
      >
        <Drapeau langue={langue} hauteur={22} />
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </button>
      {ouvert && (
        <ul className="drp-liste" role="listbox" aria-label={t('langue.titre')}>
          <li>
            <button type="button" role="option" aria-selected={manuel === null} onClick={() => choix(null)}>
              <Drapeau langue={auto} hauteur={18} />
              <span>{t('langue.auto-court')}</span>
            </button>
          </li>
          {LANGUES.map((l) => (
            <li key={l.code}>
              <button
                type="button"
                role="option"
                aria-selected={manuel === l.code}
                onClick={() => choix(estLangue(l.code) ? l.code : null)}
              >
                <Drapeau langue={l.code} hauteur={18} />
                <span>{l.nom}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
