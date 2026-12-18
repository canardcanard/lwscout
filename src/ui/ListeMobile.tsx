/**
 * LA LISTE DE CARTES, SUR TÉLÉPHONE — ce que devient un tableau large sous 760 px.
 *
 * Un tableau de six ou sept colonnes chiffrées ne tient pas dans 360 px : il défilait en
 * largeur, et on perdait le nom du joueur en cherchant son chiffre. Les conventions
 * mobiles (Material 3 « lists », Apple HIG « lists and tables ») disent la même chose :
 * une ligne = un élément, le nom à gauche, LE
 * chiffre qui compte à droite, une barre qui situe la ligne parmi les autres, et le
 * détail à un appui. Le tri se choisit par pastilles.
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
import { contient } from './tableau'

export interface LigneMobile {
  cle: string
  rang?: ReactNode
  titre: string
  sous?: ReactNode
  valeur: ReactNode
  /** Une petite ligne sous la valeur (évolution, objectif…). */
  valeurSous?: ReactNode
  /** 0..1 : la longueur de la barre de comparaison sous la ligne. */
  barre?: number
  notre?: boolean
  /** Le détail montré à l'appui : libellé → valeur. */
  details?: [string, ReactNode][]
}

export function ListeMobile<C extends string>({
  lignes,
  tri,
  options,
  total,
  recherche,
}: {
  lignes: LigneMobile[]
  tri?: Tri<C>
  /** Les colonnes proposées au tri : clé → libellé. */
  options?: [C, string][]
  total?: { libelle: string; valeur: ReactNode }
  /** Un champ de recherche sur le titre, avec ce texte d'invite. */
  recherche?: string
}) {
  const [ouverte, setOuverte] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const visibles = q ? lignes.filter((l) => contient(l.titre, q)) : lignes
  return (
    <div className="liste-mobile">
      {recherche && (
        <input
          type="search"
          className="liste-mobile-recherche"
          placeholder={recherche}
          aria-label={recherche}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      )}
      {tri && options && (
        <div className="liste-mobile-tri" role="group" aria-label={t('commun.trier-par')}>
          {options.map(([c, l]) => {
            const actif = tri.colonne === c
            return (
              <button
                key={c}
                type="button"
                className="puce"
                aria-pressed={actif}
                onClick={() => tri.bascule(c)}
                aria-label={
                  actif
                    ? `${l} · ${tri.sens === 'asc' ? t('commun.tri-croissant') : t('commun.tri-decroissant')}`
                    : l
                }
              >
                {l}
                {actif && <span className="puce-sens">{tri.sens === 'asc' ? '▲' : '▼'}</span>}
              </button>
            )
          })}
        </div>
      )}
      {visibles.length === 0 ? (
        <p className="liste-mobile-vide">{t('vs.aucun-resultat', { q })}</p>
      ) : (
        <ul>
          {visibles.map((l) => {
            const ouvert = ouverte === l.cle
            const avecDetail = Boolean(l.details && l.details.length)
            const contenu = (
              <>
                {l.rang !== undefined && <span className="lm-rang">{l.rang}</span>}
                <span className="lm-corps">
                  <span className="lm-titre">{l.titre}</span>
                  {l.sous && <span className="lm-sous">{l.sous}</span>}
                  {l.barre !== undefined && (
                    <span className="lm-barre" aria-hidden="true">
                      <i style={{ width: `${Math.max(2, Math.round(l.barre * 100))}%` }} />
                    </span>
                  )}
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
      )}
      {total && (
        <div className="lm-total">
          <span>{total.libelle}</span>
          <span>{total.valeur}</span>
        </div>
      )}
    </div>
  )
}
