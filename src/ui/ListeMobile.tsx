/**
 * LA LISTE DE CARTES, SUR TÉLÉPHONE — ce que devient un tableau large sous 760 px.
 *
 * Un tableau de six ou sept colonnes chiffrées ne tient pas dans 360 px : il défilait en
 * largeur, et on perdait le nom du joueur en cherchant son chiffre. Les conventions
 * mobiles (Material 3 « lists », Apple HIG « lists and tables ») disent la même chose :
 * une ligne = un élément, le nom à gauche, LE chiffre qui compte à droite, et le détail à
 * un appui. C'est ce que fait ce composant.
 *
 * Il est TOUJOURS rendu à côté du tableau, et c'est la CSS qui choisit (`.liste-mobile`
 * est masquée sur ordinateur, `.cadre-tableau.remplace-mobile` l'est sur téléphone) :
 * le rendu ordinateur ne change pas d'un pixel, et rien n'écoute la largeur en JavaScript.
 *
 * Le tri reste celui du tableau (même `Tri`, même état) : trier sur téléphone puis
 * agrandir la fenêtre ne remet rien à zéro.
 */

import { useState, type ReactNode } from 'react'
import { t } from '../i18n'
import type { Tri } from './tableau'

export interface LigneMobile {
  cle: string
  rang?: ReactNode
  titre: ReactNode
  sous?: ReactNode
  valeur: ReactNode
  /** Une petite ligne sous la valeur (évolution, objectif…). */
  valeurSous?: ReactNode
  notre?: boolean
  /** Le détail montré à l'appui : libellé → valeur. */
  details?: [string, ReactNode][]
}

export function ListeMobile<C extends string>({
  lignes,
  tri,
  options,
  total,
}: {
  lignes: LigneMobile[]
  tri?: Tri<C>
  /** Les colonnes proposées au tri : clé → libellé. */
  options?: [C, string][]
  total?: { libelle: string; valeur: ReactNode }
}) {
  const [ouverte, setOuverte] = useState<string | null>(null)
  return (
    <div className="liste-mobile">
      {tri && options && (
        <div className="liste-mobile-tri">
          <label>
            <span>{t('commun.trier-par')}</span>
            <select
              value={tri.colonne}
              onChange={(e) => tri.bascule(e.target.value as C)}
            >
              {options.map(([c, l]) => (
                <option key={c} value={c}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="liste-mobile-sens"
            onClick={() => tri.bascule(tri.colonne)}
            aria-label={tri.sens === 'asc' ? t('commun.tri-croissant') : t('commun.tri-decroissant')}
          >
            {tri.sens === 'asc' ? '▲' : '▼'}
          </button>
        </div>
      )}
      <ul>
        {lignes.map((l) => {
          const ouvert = ouverte === l.cle
          const avecDetail = Boolean(l.details && l.details.length)
          const contenu = (
            <>
              {l.rang !== undefined && <span className="lm-rang">{l.rang}</span>}
              <span className="lm-corps">
                <span className="lm-titre">{l.titre}</span>
                {l.sous && <span className="lm-sous">{l.sous}</span>}
              </span>
              <span className="lm-valeur">
                {l.valeur}
                {l.valeurSous && <span className="lm-valeur-sous">{l.valeurSous}</span>}
              </span>
              {avecDetail && (
                <span className="lm-chevron" aria-hidden="true">
                  ›
                </span>
              )}
            </>
          )
          return (
            <li key={l.cle} className={`${l.notre ? 'notre' : ''}${ouvert ? ' ouvert' : ''}`}>
              {avecDetail ? (
                <button
                  type="button"
                  className="lm-ligne"
                  aria-expanded={ouvert}
                  onClick={() => setOuverte(ouvert ? null : l.cle)}
                >
                  {contenu}
                </button>
              ) : (
                <div className="lm-ligne">{contenu}</div>
              )}
              {ouvert && l.details && (
                <dl className="lm-details">
                  {l.details.map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </li>
          )
        })}
      </ul>
      {total && (
        <div className="lm-total">
          <span>{total.libelle}</span>
          <span>{total.valeur}</span>
        </div>
      )}
    </div>
  )
}
