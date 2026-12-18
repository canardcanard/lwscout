/**
 * VS — la semaine du duel, jour par jour, lue dans la collection `vs`.
 *
 * ── CE QUE CET ÉCRAN EST DEVENU EN CANA-76 ──────────────────────────────────────────
 *
 * Il lisait un contrat MOTEUR du daemon (`scores_vs`) qui n'avait aucun chemin jusqu'au
 * navigateur : l'écran s'ouvrait sur un blanc expliqué, en Live, depuis sa première
 * version. Le publieur de CANA-75 a tranché — les semaines sont dans Firestore, un
 * document par alliance et par semaine — et c'est maintenant le SEUL écran de données du
 * site (décision produit de Canard du 2026-12-13, voir `pages.ts`).
 *
 * ── LES RÈGLES REPRISES DE L'ÉCRAN VS DE L'APK (0.6.37) ─────────────────────────────
 *
 * 1. **On identifie par `alliance_id`, JAMAIS par le tag.** Les tags se répètent d'un
 *    royaume à l'autre, et deux alliances homonymes dans un duel feraient basculer la
 *    moitié des lignes dans le mauvais camp, sans la moindre erreur visible. Les deux tags
 *    du filtre se LISENT dans les données — rien n'est codé en dur.
 * 2. **Ne pas savoir n'est pas « non ».** Sans `allianceId` dans l'en-tête du document, on
 *    ne marque aucune ligne en vert et le filtre reste sur « Tous » : marquer dans le
 *    doute ferait passer une incertitude pour un constat.
 * 3. **Le filtre agit sur les LIGNES, et nulle part ailleurs.** Ni sur le total du jour, ni
 *    sur le face-à-face : ce sont les chiffres du DUEL, et les amputer de moitié parce
 *    qu'on regarde un camp donnerait un total faux sous un intitulé juste.
 * 4. **Un jour sans relevé s'affiche, et s'explique.** Son sous-onglet se grise mais reste
 *    ouvrable — c'est en l'ouvrant qu'on lit pourquoi il est vide ; un onglet qui refuse de
 *    s'ouvrir ne peut rien expliquer. Jamais une colonne muette à zéro.
 * 5. **Lecture seule.** Le site n'écrit jamais dans `vs`, et aucun score ne part dans le
 *    chat du jeu : ni bouton d'envoi global, ni geste en bout de ligne.
 *
 * ── LE TOTAL A DEUX ORIGINES, ET L'ÉCRAN DIT LAQUELLE ───────────────────────────────
 *
 * Le jeu publie son PROPRE classement de semaine (`jours.total`) : c'est le chiffre
 * officiel du duel, celui que l'APK affiche, et il compte des jours qu'on n'a pas captés.
 * Quand le document ne le porte pas encore — semaine en cours — l'écran additionne les
 * jours relevés et **l'écrit**. Un total dont on ignore l'origine ne se vérifie pas.
 *
 * ── L'ALLIANCE SE CHOISIT AVANT LA SEMAINE (CANA-79) ────────────────────────────────
 *
 * Plusieurs bots publient dans `vs`, donc plusieurs alliances. Sans choix explicite,
 * l'écran ouvrirait la semaine la plus récente de la COLLECTION — qui peut appartenir à
 * l'alliance d'en face, sans que rien ne le signale : même forme, même numéro de semaine,
 * et les mêmes joueurs à l'intérieur, répartis dans l'autre sens.
 *
 * L'en-tête porte donc « Ton alliance : <sélecteur> », et ce choix FILTRE TOUT — la liste
 * des semaines d'abord, l'affichage ensuite. Il est mémorisé par navigateur
 * (`reglages/allianceVs.ts`), sur la clé `allianceId` et jamais sur le tag.
 *
 * Une seule alliance publie ⇒ le sélecteur affiche son nom et reste INACTIF : un menu à
 * une entrée promet un choix qui n'existe pas.
 */

import { useMemo, useRef, useState } from 'react'
import { duree, nombre } from '../data/format'
import { formatDate, t } from '../i18n'
import { useHorloge, useSemainesVs } from '../data/hooks'
import { libelleLigue, semaineOuverte } from '../data/ligue'
import { jourDeJeu } from '../data/membres'
import type { AllianceVs, ReleveVs, SemaineVs } from '../data'
import {
  CLES_JOURS,
  VS_JOURS,
  VS_TOTAL,
  adverseDe,
  alliancesDuReleve,
  alliancesPubliantes,
  allianceRetenue,
  classement,
  libelleAlliancePubliante,
  libelleJour,
  nomJour,
  parSemaineDecroissante,
  releveDe,
  releveVide,
  semainesDe,
  type AlliancePubliante,
  type CleJour,
  type OrigineReleve,
} from '../data/vs'
import { useAllianceVs } from '../reglages/allianceVs'
import { useAllianceAutorisee } from '../acces/Acces'
import { useSemaineChoisie } from '../reglages/semaineLigue'
import { ListeMobile } from '../ui/ListeMobile'
import { BoutonCopier } from '../ui/BoutonCopier'
import { ChiffreAnime } from '../ui/ChiffreAnime'
import { Avertissement, EnteteVue, Flux, Vide } from '../ui/Briques'
import { SelecteurLigue, SemaineSansReleve } from '../ui/SelecteurLigue'

/**
 * Le code du filtre. `AUCUN` n'est pas une quatrième position : c'est « le défaut n'a pas
 * encore été remplacé par un choix ». Les codes sont STABLES — figer « adverse » à 2
 * empêche qu'il se fasse lire « notre » le jour où un segment disparaît.
 */
const F_AUCUN = -1
const F_TOUS = 0
const F_NOTRE = 1
const F_ADVERSE = 2

/** Le TAG, court et fait pour ça ; le nom complet seulement en secours. */
const libelleAlliance = (a: AllianceVs | null): string => (a ? a.tag || a.nom : '')

/** Une heure de relevé, en clair, avec son âge. Un chiffre sans sa fraîcheur ne se vérifie pas. */
function quandDit(quandS: number | null, maintenant: number): string {
  if (quandS === null) return t('vs.horodatage-absent')
  const d = maintenant - quandS * 1000
  const heure = formatDate(new Date(quandS * 1000), {
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
  return d < 90_000
    ? t('vs.releve-instant', { heure })
    : t('vs.releve-il-y-a', { heure, duree: duree(d) })
}

export function VueSuiviVs() {
  // L'âge des relevés vieillit à l'écran, sans agiter les chiffres eux-mêmes.
  const maintenant = useHorloge(30_000)
  const flux = useSemainesVs()
  const { choisie: allianceMemorisee, memorise: memoriseAlliance } = useAllianceVs()
  const semaineChoisie = useSemaineChoisie()

  const toutes = useMemo(
    () => [...flux.donnees].sort(parSemaineDecroissante),
    [flux.donnees],
  )

  // LES ALLIANCES D'ABORD, LES SEMAINES ENSUITE. L'ordre compte : filtrer les semaines sur
  // l'alliance retenue évite qu'un document d'en face se présente comme « la semaine 50 ».
  const autorisee = useAllianceAutorisee()
  const alliances = useMemo(
    () => alliancesPubliantes(toutes).filter((a) => autorisee(a.cle)),
    [toutes, autorisee],
  )
  const alliance = allianceRetenue(alliances, allianceMemorisee)
  const semaines = useMemo(
    () => (alliance ? semainesDe(toutes, alliance.cle) : []),
    [toutes, alliance],
  )

  // LA LIGUE ET LA SEMAINE : un choix commun aux trois pages.
  const courante = jourDeJeu(maintenant).semaineIso
  const publiees = semaines.map((s) => s.semaineIso)
  const ouverte = semaineOuverte(semaineChoisie, publiees, courante)
  const semaine = semaines.find((s) => s.semaineIso === ouverte)

  return (
    <>
      <EnteteVue
        titre={t('page.vs')}
        quoi={t('vs.quoi')}
      />

      <Flux
        etat={flux}
        quoi={t('vs.chargement')}
        titreVide={t('vs.aucune-semaine')}
        quoiVide={t('vs.collection-vide')}
      >
        {() => (
          <>
            {/* L'EN-TÊTE DE L'ÉCRAN : l'alliance qu'on regarde, avant tout le reste. Elle
                est au-dessus du sélecteur de semaine parce qu'elle le COMMANDE. */}
            <SelecteurAlliance
              alliances={alliances}
              retenue={alliance}
              surChoix={memoriseAlliance}
            />

            <SelecteurLigue ouverte={ouverte} publiees={publiees} courante={courante} />

            {semaine ? (
              // `key` SUR LE docId : changer de semaine — ou d'alliance — remonte le bloc,
              // donc remet le sous-onglet et le filtre à leur défaut. Sans ça, on resterait
              // ancré sur « jeudi » en passant sur une semaine qui n'a que lundi.
              <Semaine key={semaine.id} semaine={semaine} maintenant={maintenant} />
            ) : (
              <SemaineSansReleve iso={ouverte} courante={courante} />
            )}
          </>
        )}
      </Flux>
    </>
  )
}

/**
 * « TON ALLIANCE : … » — l'en-tête de la page VS (CANA-79).
 *
 * ── TROIS FORMES, POUR TROIS SITUATIONS QUI NE SE RESSEMBLENT PAS ───────────────────
 *
 *   • **Plusieurs alliances publient** → un `select`. Le nombre de semaines de chacune
 *     est écrit à côté : choisir une alliance qui n'a qu'une semaine publiée ne doit pas
 *     se découvrir APRÈS avoir choisi.
 *   • **Une seule** → son nom, et le sélecteur reste INACTIF. Un menu à une entrée promet
 *     un choix qui n'existe pas, et fait chercher les autres.
 *   • **Aucune** → rien. Le blanc de `Flux` dit déjà que la collection est vide ; un
 *     sélecteur désert par-dessus ferait croire à un filtre mal réglé.
 *
 * Le `select` est un vrai `select` : utilisable au clavier sans rien écrire, de taille
 * constante quel que soit le nombre d'alliances. Même raison que pour les semaines.
 */
function SelecteurAlliance({
  alliances,
  retenue,
  surChoix,
}: {
  alliances: AlliancePubliante[]
  retenue: AlliancePubliante | null
  surChoix: (cle: string) => void
}) {
  if (!retenue) return null

  if (alliances.length === 1) {
    return (
      <p className="entete-alliance" style={{ color: 'var(--acc)' }}>
        {t('alliance.ton-alliance')} <strong>{libelleAlliancePubliante(retenue)}</strong>
        <span className="tertiaire"> · {t('alliance.seule', { collection: 'vs' })}</span>
      </p>
    )
  }

  return (
    <div className="entete-alliance rangee">
      <label className="champ" style={{ margin: 0 }}>
        <span style={{ color: 'var(--acc)', marginRight: 8 }}>{t('alliance.ton-alliance')}</span>
        <select
          value={retenue.cle}
          onChange={(e) => surChoix(e.target.value)}
          aria-label={t('alliance.publiee-dans', { collection: 'vs' })}
        >
          {alliances.map((a) => (
            <option key={a.cle} value={a.cle}>
              {libelleAlliancePubliante(a)} · {t('alliance.n-semaines', { n: a.semaines })}
            </option>
          ))}
        </select>
      </label>
      <span className="tertiaire" style={{ fontSize: 11.5 }}>
        {t('alliance.plusieurs-vs', { n: alliances.length })}
      </span>
    </div>
  )
}

/** Une semaine ouverte : les sous-onglets, la carte de tête et le tableau. */
function Semaine({
  semaine,
  maintenant,
}: {
  semaine: SemaineVs
  maintenant: number
}) {
  const [filtre, setFiltre] = useState(F_AUCUN)
  const [ancre, setAncre] = useState<CleJour | null>(null)
  const glisse = useRef<number | null>(null)

  // LE SOUS-ONGLET S'OUVRE SUR LE DERNIER JOUR RELEVÉ, pas sur lundi et pas sur l'horloge
  // du navigateur. Le document ne dit pas où en est le duel — il dit ce qui a été capté,
  // et c'est la seule chose dont on soit sûr. À défaut : le Total.
  const dernierReleve =
    CLES_JOURS.slice(0, VS_JOURS)
      .filter((c) => !releveVide(semaine.jours[c]))
      .pop() ?? VS_TOTAL
  const ouvert = ancre ?? dernierReleve

  const camps = useMemo(() => {
    const notreAid = semaine.allianceId
    const adverse = adverseDe(semaine, notreAid)
    const notre: AllianceVs | null = notreAid
      ? {
          alliance_id: notreAid,
          tag: semaine.tag,
          nom: semaine.alliance,
          effectif: 0,
          total: 0,
        }
      : null
    // LE FILTRE EFFECTIF, confronté à ce que le document sait nommer. Trois replis, et
    // aucun n'est silencieux : le segment correspondant disparaît de la rangée, donc la
    // position affichée reste vraie.
    const actif = !notreAid
      ? F_TOUS
      : filtre === F_AUCUN
        ? F_NOTRE
        : filtre === F_ADVERSE && !adverse?.alliance_id
          ? F_TOUS
          : filtre
    const aid = actif === F_NOTRE ? notreAid : actif === F_ADVERSE ? (adverse?.alliance_id ?? '') : ''
    const nom = actif === F_NOTRE ? libelleAlliance(notre) : actif === F_ADVERSE ? libelleAlliance(adverse) : ''
    return { notre, notreAid, adverse, actif, aid, nom }
  }, [semaine, filtre])

  const { releve, origine } = releveDe(semaine, ouvert)
  const vide = releveVide(releve)
  const tous = releve?.joueurs ?? []
  const retenus = classement(releve, camps.aid)

  // Les segments se construisent sur ce que le document sait NOMMER : un segment au
  // libellé vide promettrait un filtre impossible à relire une fois choisi.
  const segments: [number, string][] = [[F_TOUS, t('vs.tous')]]
  if (libelleAlliance(camps.notre)) segments.push([F_NOTRE, libelleAlliance(camps.notre)])
  if (libelleAlliance(camps.adverse)) segments.push([F_ADVERSE, libelleAlliance(camps.adverse)])


  return (
    <>
      <div className="rangee ordi-seulement" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <span className="tertiaire" style={{ fontSize: 11.5 }}>
          {t('vs.royaume', { n: semaine.royaume || '—' })}
          {semaine.publieAt
            ? ` · ${t('vs.publie-le', {
                date: formatDate(new Date(semaine.publieAt), {
                  day: '2-digit',
                  month: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                }),
              })}`
            : ` · ${t('vs.date-absente')}`}
          {semaine.source && ` · ${semaine.source}`}
        </span>
      </div>

      {/* CE QUE LE LISERET VERT MARQUE. L'alliance elle-même est nommée dans l'en-tête de
          l'écran (`SelecteurAlliance`) ; la répéter ici ferait deux sources pour la même
          information. Ce qui manque à l'en-tête, en revanche, c'est ce que la COULEUR
          veut dire dans le tableau — et c'est ce qui s'écrit ici.

          Absent = le document ne dit pas laquelle des deux est la nôtre, et on ne marque
          alors AUCUNE ligne plutôt qu'un camp au hasard. */}
      {camps.notre ? (
        <p className="ordi-seulement" style={{ color: 'var(--acc)', fontSize: 12, margin: '0 0 12px' }}>
          {t('vs.lignes-vertes', {
            nom: camps.notre.nom || t('vs.sans-nom'),
            tag: camps.notre.tag || '—',
          })}
        </p>
      ) : (
        <Avertissement ton="ambre">
          {t('vs.sans-alliance-id')}
        </Avertissement>
      )}

      <div className="rangee">
        {/* Les sous-onglets. Un jour sans relevé se GRISE mais reste ouvrable. */}
        <div className="segments" role="group" aria-label={t('vs.jour-du-duel')}>
          {CLES_JOURS.map((cle) => {
            const { releve: r } = releveDe(semaine, cle)
            return (
              <button
                key={cle}
                type="button"
                className={`segment${releveVide(r) ? ' segment-sans-releve' : ''}`}
                aria-pressed={cle === ouvert}
                onClick={() => setAncre(cle)}
              >
                {libelleJour(cle)}
              </button>
            )
          })}
        </div>
        {/* UN SEUL SEGMENT N'EST PAS UN CHOIX : la rangée disparaît plutôt que d'afficher
            un « Tous » solitaire qui ferait croire à un filtre. */}
        {segments.length >= 2 && (
          <div className="segments" role="group" aria-label={t('commun.alliance')}>
            {segments.map(([code, lib]) => (
              <button
                key={code}
                type="button"
                className="segment"
                aria-pressed={code === camps.actif}
                onClick={() => setFiltre(code)}
              >
                {lib}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* LA CARTE DE TÊTE : le total du duel, le face-à-face, et l'horodatage du relevé.
          Le filtre ne la touche PAS — ce sont les chiffres du DUEL. */}
      <div
        className="carte carte-duel"
        style={{ marginBottom: 12 }}
        onTouchStart={(e) => (glisse.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const x0 = glisse.current
          glisse.current = null
          if (x0 === null) return
          const dx = e.changedTouches[0].clientX - x0
          if (Math.abs(dx) < 50) return
          const i = CLES_JOURS.indexOf(ouvert) + (dx < 0 ? 1 : -1)
          if (i >= 0 && i < CLES_JOURS.length) setAncre(CLES_JOURS[i])
        }}
      >
        <DuelMobile
          titre={ouvert === VS_TOTAL ? t('commun.total') : nomJour(ouvert)}
          quand={vide ? t('vs.aucun-score') : quandDit(releve?.quand ?? null, maintenant)}
          releve={releve}
          camps={camps}
        />
        <div className="entete-releve">
          <h2>{ouvert === VS_TOTAL ? t('commun.total') : nomJour(ouvert)}</h2>
          <span className={`somme-jour${vide ? ' somme-vide' : ''}`}>
            <ChiffreAnime valeur={releve?.somme ?? 0} format={nombre} />
          </span>
        </div>
        <div className="secondaire" style={{ fontSize: 11.5, color: vide ? 'var(--warn)' : undefined }}>
          {vide ? t('vs.aucun-score') : quandDit(releve?.quand ?? null, maintenant)}
          {!vide && ` · ${t('vs.n-joueurs', { n: nombre(tous.length) })}`}
        </div>
        <OrigineDuTotal cle={ouvert} origine={origine} semaine={semaine} />
        <FaceAFace releve={releve} notreAid={camps.notreAid} />
      </div>

      <PoulsSemaine semaine={semaine} camps={camps} ouvert={ouvert} surJour={setAncre} />

      {tous.length === 0 ? (
        <BlocVide cle={ouvert} />
      ) : vide ? (
        // Le classement est là, tous les scores sont à zéro : c'est l'étalon du jour NON
        // JOUÉ relevé en vol le 2026-12-07. Le dire évite de chercher une panne.
        <Vide
          ton="ambre"
          titre={t('vs.aucun-score-pour', { jour: nomJour(ouvert) })}
          quoi={t('vs.scores-zero', { n: nombre(tous.length) })}
        />
      ) : retenus.length === 0 ? (
        // Le filtre a tout écarté : situation différente d'un jour sans relevé. Les scores
        // sont là, c'est le camp choisi qui n'a personne ce jour-là.
        <Vide
          ton="ambre"
          titre={t('vs.aucun-joueur-de', { nom: camps.nom })}
          quoi={t('vs.bascule-tous', { n: nombre(tous.length) })}
        />
      ) : (
        <>
          <div className="rangee" style={{ justifyContent: 'space-between' }}>
            <span className={camps.aid ? 'filtre-actif' : 'tertiaire'} style={{ fontSize: 11.5 }}>
              {camps.aid
                ? t('vs.filtre', {
                    nom: camps.nom,
                    n: nombre(retenus.length),
                    total: nombre(tous.length),
                  })
                : t('vs.n-joueurs', { n: nombre(retenus.length) })}
            </span>
            <BoutonCopier
              quoi="score"
              entetes={['rang', 'uid', 'joueur', 'alliance', 'tag', 'royaume', 'score']}
              lignes={retenus.map((j) => [
                j.rang,
                j.uid,
                j.nom,
                j.alliance,
                j.tag,
                j.serveur,
                j.score, // brut : un tableur doit pouvoir sommer
              ])}
            />
          </div>
          <ListeMobile
            recherche={t('vs.rechercher')}
            lignes={(() => {
              const max = Math.max(1, ...retenus.map((j) => j.score))
              const premier = tous.reduce((m, j) => Math.max(m, j.score), 0)
              const parAlliance = new Map(alliancesDuReleve(releve).map((a) => [a.alliance_id, a.total]))
              return retenus.map((j, i) => {
                const totalAlliance = parAlliance.get(j.alliance_id || '') ?? 0
                return {
                  cle: `${j.uid}-${i}`,
                  rang: j.rang,
                  titre: j.nom,
                  sous: [j.tag, j.serveur].filter(Boolean).join(' · '),
                  valeur: nombre(j.score),
                  barre: j.score / max,
                  notre: Boolean(camps.notreAid && j.alliance_id === camps.notreAid),
                  details: [
                    [t('vs.part-alliance'), totalAlliance ? pourcent(j.score / totalAlliance) : '—'],
                    [t('vs.ecart-premier'), j.score >= premier ? '—' : `−${nombre(premier - j.score)}`],
                  ] as [string, string][],
                }
              })
            })()}
          />
          <div className="cadre-tableau remplace-mobile">
            <table className="donnees">
              <thead>
                <tr>
                  <th className="num">{t('col.rang')}</th>
                  <th>{t('col.joueur')}</th>
                  <th>{t('commun.alliance')}</th>
                  <th className="num">{t('col.royaume')}</th>
                  <th className="num">{t('col.score')}</th>
                </tr>
              </thead>
              <tbody>
                {retenus.map((j, i) => (
                  // On ne marque que ce qu'on SAIT : sans `allianceId` dans l'en-tête,
                  // aucune ligne n'est verte — « on ne sait pas » n'est pas « pas nous ».
                  <tr
                    key={`${j.uid}-${i}`}
                    className={camps.notreAid && j.alliance_id === camps.notreAid ? 'notre' : undefined}
                  >
                    {/* Le rang du tableau est celui du CLASSEMENT COMPLET, pas celui de la
                        liste filtrée : « 7e » répond à « 7e du duel », et un filtre ne
                        doit pas renuméroter les gens. */}
                    <td className="num tertiaire">{j.rang}</td>
                    <td>
                      <span className="nom">{j.nom}</span>
                    </td>
                    <td className="secondaire">{j.tag}</td>
                    <td className="num">{j.serveur || '—'}</td>
                    <td className="num">{nombre(j.score)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Pied semaine={semaine} />
    </>
  )
}

/**
 * D'OÙ VIENT LE TOTAL AFFICHÉ — et ça ne se dit que sur le sous-onglet Total.
 *
 * Deux chiffres différents peuvent être justes en même temps, et c'est exactement le cas
 * ici : le classement de semaine du jeu compte des jours qu'on n'a pas captés. Taire
 * laquelle des deux additions on montre, c'est transformer un écart normal en suspicion de
 * bug — ou pire, le faire passer inaperçu.
 */
function OrigineDuTotal({
  cle,
  origine,
  semaine,
}: {
  cle: CleJour
  origine: OrigineReleve
  semaine: SemaineVs
}) {
  if (cle !== VS_TOTAL || origine === 'absent') return null
  const releves = CLES_JOURS.slice(0, VS_JOURS).filter((c) => !releveVide(semaine.jours[c])).length
  return (
    <div className="tertiaire" style={{ fontSize: 11.5, marginTop: 4 }}>
      {origine === 'document' ? t('vs.total-du-jeu') : t('vs.total-calcule', { n: releves })}
    </div>
  )
}

/**
 * LE FACE-À-FACE DES DEUX ALLIANCES. C'est un DUEL, et le total d'en face est la première
 * chose qu'on vient vérifier. Groupé par `alliance_id`, jamais par tag.
 */
function FaceAFace({ releve, notreAid }: { releve: ReleveVs | undefined; notreAid: string }) {
  const alliances = alliancesDuReleve(releve).filter((a) => a.total > 0)
  if (alliances.length === 0) return null
  const max = Math.max(1, ...alliances.map((a) => a.total))
  return (
    <div className="duel">
      {alliances.map((a) => {
        const notre = Boolean(notreAid) && a.alliance_id === notreAid
        return (
          <div key={a.alliance_id} className={`duel-ligne${notre ? ' notre' : ''}`}>
            <span
              className="duel-nom"
              title={`${a.nom} [${a.tag}] — ${t('vs.n-joueurs', { n: a.effectif })}`}
            >
              {a.nom} [{a.tag}]
            </span>
            <span className="duel-jauge">
              <i style={{ width: `${Math.round((a.total / max) * 100)}%` }} />
            </span>
            <span className="duel-score num">
              <ChiffreAnime valeur={a.total} format={nombre} />
            </span>
          </div>
        )
      })}
    </div>
  )
}

/**
 * LE BLANC D'UN SOUS-ONGLET, EXPLIQUÉ — et les trois raisons ne se confondent pas.
 *
 * Un jour jamais relevé, un cumul sans aucun jour à additionner, et un document qui ne
 * porte pas encore ce jour n'appellent pas le même geste. Les ranger sous un « aucune
 * donnée » unique ferait chercher une panne là où il n'y en a pas (décision de Canard du
 * 2026-12-07, reprise telle quelle).
 */
function BlocVide({ cle }: { cle: CleJour }) {
  if (cle === VS_TOTAL) {
    return (
      <Vide
        titre={t('vs.cumul-vide')}
        quoi={t('vs.cumul-vide-quoi')}
      />
    )
  }
  return (
    <Vide
      ton="ambre"
      titre={t('vs.aucun-releve-pour', { jour: nomJour(cle) })}
      quoi={t('vs.jour-absent')}
    />
  )
}

/** Le pied : ce que le document EST, et d'où il vient. Pas de coût — aucune requête de jeu. */
function Pied({ semaine }: { semaine: SemaineVs }) {
  const releves = CLES_JOURS.slice(0, VS_JOURS).filter((c) => !releveVide(semaine.jours[c]))
  return (
    <div className="journal">
      {`vs/${semaine.id}`} · {libelleLigue(semaine.semaineIso)}
      {semaine.royaume > 0 && ` · ${t('vs.royaume', { n: semaine.royaume })}`}
      {'\n'}
      {t('vs.jours-releves', { n: releves.length, max: VS_JOURS })}
      {semaine.publiePar && ` · ${t('commun.publie-par', { qui: semaine.publiePar })}`}
      {' · '}
      {semaine.jours[VS_TOTAL] ? t('vs.classement-publie') : t('vs.pas-de-classement')}
      {'\n'}
      {`· ${t('vs.lecture-seule')}`}
    </div>
  )
}

const pourcent = (x: number) =>
  `${(x * 100).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}\u00a0%`

type Camps = { notreAid: string; adverse: AllianceVs | null; notre: AllianceVs | null }

/** Les deux totaux du jour, le nôtre d'abord, dans un relevé. */
function deuxCamps(releve: ReleveVs | undefined, camps: Camps) {
  const parAid = alliancesDuReleve(releve)
  const notre = parAid.find((a) => a.alliance_id === camps.notreAid) ?? null
  const adverse =
    parAid.find((a) => a.alliance_id === camps.adverse?.alliance_id) ??
    parAid.filter((a) => a.alliance_id !== camps.notreAid).sort((a, b) => b.total - a.total)[0] ??
    null
  return { notre, adverse }
}

/**
 * LA CARTE DU DUEL, SUR TÉLÉPHONE : les deux alliances
 * face à face, leur part du total en %, l'avance de celle qui mène et le total du jour.
 * On change de jour en glissant la carte (le geste est posé sur la carte, dans `Semaine`).
 */
function DuelMobile({
  titre,
  quand,
  releve,
  camps,
}: {
  titre: string
  quand: string
  releve: ReleveVs | undefined
  camps: Camps
}) {
  const { notre, adverse } = deuxCamps(releve, camps)
  const a = notre?.total ?? 0
  const b = adverse?.total ?? 0
  const somme = releve?.somme ?? a + b
  const total = a + b || 1
  const meneur = a >= b ? notre : adverse
  const nomDe = (x: AllianceVs | null, repli: AllianceVs | null) => x?.tag || x?.nom || repli?.tag || repli?.nom || '—'
  return (
    <div className="duel-mobile seulement-mobile">
      <div className="dm-tete">
        <span className="dm-jour">{titre}</span>
        <span className="dm-quand">{quand}</span>
      </div>
      <div className="dm-camps">
        <div className="dm-camp notre">
          <span className="dm-nom">{nomDe(notre, camps.notre)}</span>
          <span className="dm-part">{a + b ? pourcent(a / total) : '—'}</span>
          <span className="dm-score">
            <ChiffreAnime valeur={a} format={nombre} />
          </span>
        </div>
        <div className="dm-camp adverse">
          <span className="dm-nom">{nomDe(adverse, camps.adverse)}</span>
          <span className="dm-part">{a + b ? pourcent(b / total) : '—'}</span>
          <span className="dm-score">
            <ChiffreAnime valeur={b} format={nombre} />
          </span>
        </div>
      </div>
      <div className="dm-jauge" aria-hidden="true">
        <i className="notre" style={{ width: `${(a / total) * 100}%` }} />
        <i className="adverse" style={{ width: `${(b / total) * 100}%` }} />
      </div>
      {a + b > 0 && (
        <div className="dm-avance">
          {t('vs.avance-de', { nom: nomDe(meneur, null) })}{' '}
          <strong className={a >= b ? 'notre' : 'adverse'}>+{nombre(Math.abs(a - b))}</strong>
        </div>
      )}
      <div className="dm-total">
        <span>{t('vs.total-du-jour')}</span>
        <strong>
          <ChiffreAnime valeur={somme} format={nombre} />
        </strong>
      </div>
      <div className="dm-aide">{t('vs.glisser')}</div>
    </div>
  )
}

/** Les six jours en mini-barres (nous / en face) : un appui ouvre le jour. */
function PoulsSemaine({
  semaine,
  camps,
  ouvert,
  surJour,
}: {
  semaine: SemaineVs
  camps: Camps
  ouvert: CleJour
  surJour: (c: CleJour) => void
}) {
  const jours = CLES_JOURS.slice(0, VS_JOURS).map((cle) => {
    const { releve } = releveDe(semaine, cle)
    const { notre, adverse } = deuxCamps(releve, camps)
    return { cle, a: notre?.total ?? 0, b: adverse?.total ?? 0, vide: releveVide(releve) }
  })
  const max = Math.max(1, ...jours.map((j) => Math.max(j.a, j.b)))
  return (
    <div className="pouls seulement-mobile">
      <div className="pouls-titre">{t('vs.pouls')}</div>
      <div className="pouls-jours">
        {jours.map((j) => (
          <button
            key={j.cle}
            type="button"
            className="pouls-jour"
            aria-pressed={j.cle === ouvert}
            aria-label={`${nomJour(j.cle)} : ${nombre(j.a)} / ${nombre(j.b)}`}
            onClick={() => surJour(j.cle)}
          >
            <span className="pouls-barres">
              <i className="notre" style={{ height: j.vide ? 3 : Math.max(3, (j.a / max) * 56) }} />
              <i className="adverse" style={{ height: j.vide ? 3 : Math.max(3, (j.b / max) * 56) }} />
            </span>
            <span className="pouls-lib">{libelleJour(j.cle)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
