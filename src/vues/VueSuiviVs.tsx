/**
 * SUIVI VS — la semaine du duel, jour par jour, lue dans la collection `vs`.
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

import { useEffect, useMemo, useState } from 'react'
import { duree, nombre } from '../data/format'
import { useHorloge, useSemainesVs } from '../data/hooks'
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
  joursManquants,
  libelleAlliancePubliante,
  libelleJour,
  libelleSemaine,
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
import { BoutonCopier } from '../ui/BoutonCopier'
import { Avertissement, EnteteVue, Flux, Vide } from '../ui/Briques'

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
  if (quandS === null) return 'horodatage absent du relevé'
  const d = maintenant - quandS * 1000
  const heure = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(quandS * 1000))
  return d < 90_000 ? `relevé ${heure}, à l’instant` : `relevé ${heure}, il y a ${duree(d)}`
}

export function VueSuiviVs() {
  // L'âge des relevés vieillit à l'écran, sans agiter les chiffres eux-mêmes.
  const maintenant = useHorloge(30_000)
  const flux = useSemainesVs()
  const { choisie: allianceMemorisee, memorise: memoriseAlliance } = useAllianceVs()

  const toutes = useMemo(
    () => [...flux.donnees].sort(parSemaineDecroissante),
    [flux.donnees],
  )

  // LES ALLIANCES D'ABORD, LES SEMAINES ENSUITE. L'ordre compte : filtrer les semaines sur
  // l'alliance retenue évite qu'un document d'en face se présente comme « la semaine 50 ».
  const alliances = useMemo(() => alliancesPubliantes(toutes), [toutes])
  const alliance = allianceRetenue(alliances, allianceMemorisee)
  const semaines = useMemo(
    () => (alliance ? semainesDe(toutes, alliance.cle) : []),
    [toutes, alliance],
  )

  // LA SEMAINE CHOISIE EST UN docId, PAS UN RANG. Un instantané qui ajoute la semaine
  // suivante décalerait tous les rangs : celui qui lit la semaine 49 se retrouverait
  // devant la 50 sans avoir rien touché.
  const [choisie, setChoisie] = useState<string | null>(null)
  const semaine = semaines.find((s) => s.id === choisie) ?? semaines[0]

  // Une semaine qui disparaît de la liste — purge, renommage, ou simple changement
  // d'alliance — ne doit pas figer l'écran sur un identifiant mort : on retombe sur la
  // plus récente, qui est déjà ce qui s'affiche.
  useEffect(() => {
    if (choisie && !semaines.some((s) => s.id === choisie)) setChoisie(null)
  }, [choisie, semaines])

  return (
    <>
      <EnteteVue
        titre="Suivi VS"
        quoi="La semaine du duel : chaque jour, le face-à-face des deux alliances et le classement des joueurs. Lecture seule — le site n’écrit rien, et aucun score ne part dans le chat du jeu."
      />

      <Flux
        etat={flux}
        quoi="Chargement des semaines publiées..."
        titreVide="Aucune semaine publiée"
        quoiVide={
          'La collection `vs` répond, et elle est vide : aucune semaine de duel n’y a encore ' +
          'été publiée.\n' +
          'La publication est un geste du publieur PC (CANA-75) — il lit l’archive de ' +
          'l’APK et écrit le document de la semaine. Rien n’est cassé côté site.\n' +
          'En attendant, repasse en Démo dans les Réglages pour voir l’écran rempli.'
        }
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

            {semaine ? (
              // `key` SUR LE docId : changer de semaine — ou d'alliance — remonte le bloc,
              // donc remet le sous-onglet et le filtre à leur défaut. Sans ça, on resterait
              // ancré sur « jeudi » en passant sur une semaine qui n'a que lundi : un
              // onglet grisé ouvert d'office, et personne pour comprendre pourquoi.
              <Semaine
                key={semaine.id}
                semaine={semaine}
                semaines={semaines}
                choisie={semaine.id}
                surChoix={setChoisie}
                maintenant={maintenant}
              />
            ) : (
              // Démo : la liste n'est jamais vide, donc `Flux` ne peint pas son blanc Live.
              // Ce repli existe pour que l'écran ne puisse pas se rendre sur `undefined`.
              <Vide
                titre="Aucune semaine publiée"
                quoi={'Aucun document de duel n’est disponible pour le moment.'}
              />
            )}
          </>
        )}
      </Flux>
    </>
  )
}

/**
 * « TON ALLIANCE : … » — l'en-tête du Suivi VS (CANA-79).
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
        Ton alliance : <strong>{libelleAlliancePubliante(retenue)}</strong>
        <span className="tertiaire">
          {' '}
          · seule alliance publiée dans `vs`, rien d’autre à choisir
        </span>
      </p>
    )
  }

  return (
    <div className="entete-alliance rangee">
      <label className="champ" style={{ margin: 0 }}>
        <span style={{ color: 'var(--acc)', marginRight: 8 }}>Ton alliance :</span>
        <select
          value={retenue.cle}
          onChange={(e) => surChoix(e.target.value)}
          aria-label="Alliance publiée dans vs"
        >
          {alliances.map((a) => (
            <option key={a.cle} value={a.cle}>
              {libelleAlliancePubliante(a)} · {a.semaines} semaine(s)
            </option>
          ))}
        </select>
      </label>
      <span className="tertiaire" style={{ fontSize: 11.5 }}>
        {alliances.length} alliances publient dans `vs` — ce choix filtre les semaines
        proposées et tout l’affichage. Il est mémorisé par ce navigateur.
      </span>
    </div>
  )
}

/** Une semaine ouverte : le sélecteur, les sous-onglets, la carte de tête et le tableau. */
function Semaine({
  semaine,
  semaines,
  choisie,
  surChoix,
  maintenant,
}: {
  semaine: SemaineVs
  semaines: SemaineVs[]
  choisie: string
  surChoix: (id: string) => void
  maintenant: number
}) {
  const [filtre, setFiltre] = useState(F_AUCUN)
  const [ancre, setAncre] = useState<CleJour | null>(null)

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
  const segments: [number, string][] = [[F_TOUS, 'Tous']]
  if (libelleAlliance(camps.notre)) segments.push([F_NOTRE, libelleAlliance(camps.notre)])
  if (libelleAlliance(camps.adverse)) segments.push([F_ADVERSE, libelleAlliance(camps.adverse)])

  const manquants = joursManquants(semaine)

  return (
    <>
      <div className="rangee" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <SelecteurSemaine semaines={semaines} choisie={choisie} surChoix={surChoix} />
        <span className="tertiaire" style={{ fontSize: 11.5 }}>
          royaume {semaine.royaume || '—'}
          {semaine.publieAt
            ? ` · publié ${new Intl.DateTimeFormat('fr-FR', {
                day: '2-digit',
                month: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
              }).format(new Date(semaine.publieAt))}`
            : ' · date de publication absente'}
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
        <p style={{ color: 'var(--acc)', fontSize: 12, margin: '0 0 12px' }}>
          Les lignes de {camps.notre.nom || '(sans nom)'} [{camps.notre.tag || '—'}] sont marquées
          en vert.
        </p>
      ) : (
        <Avertissement ton="ambre">
          Le document ne porte pas d’<code>allianceId</code> : impossible de savoir laquelle des
          deux alliances est la tienne. Aucune ligne n’est marquée en vert, et le filtre reste
          sur « Tous ».
        </Avertissement>
      )}

      {/* LA SEMAINE PARTIELLE SE DIT, ET ELLE SE NOMME. « Il manque des jours » ferait
          chercher lesquels ; la liste répond avant qu'on la cherche. */}
      {manquants.length > 0 && (
        <Avertissement ton="ambre">
          Semaine partielle : aucun score pour {manquants.map(nomJour).join(', ')}. Les totaux
          de cette semaine ne comptent donc que les jours relevés.
        </Avertissement>
      )}

      <div className="rangee">
        {/* Les sous-onglets. Un jour sans relevé se GRISE mais reste ouvrable. */}
        <div className="segments" role="group" aria-label="Jour du duel">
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
          <div className="segments" role="group" aria-label="Alliance">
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
      <div className="carte" style={{ marginBottom: 12 }}>
        <div className="entete-releve">
          <h2>{ouvert === VS_TOTAL ? 'Total' : nomJour(ouvert)}</h2>
          <span className={`somme-jour${vide ? ' somme-vide' : ''}`}>
            {nombre(releve?.somme ?? 0)}
          </span>
        </div>
        <div className="secondaire" style={{ fontSize: 11.5, color: vide ? 'var(--warn)' : undefined }}>
          {vide ? 'aucun score relevé' : quandDit(releve?.quand ?? null, maintenant)}
          {!vide && ` · ${nombre(tous.length)} joueur(s)`}
        </div>
        <OrigineDuTotal cle={ouvert} origine={origine} semaine={semaine} />
        <FaceAFace releve={releve} notreAid={camps.notreAid} />
      </div>

      {tous.length === 0 ? (
        <BlocVide cle={ouvert} />
      ) : vide ? (
        // Le classement est là, tous les scores sont à zéro : c'est l'étalon du jour NON
        // JOUÉ relevé en vol le 2026-12-07. Le dire évite de chercher une panne.
        <Vide
          ton="ambre"
          titre={`Aucun score pour ${nomJour(ouvert)}`}
          quoi={
            `Le relevé existe et porte ${nombre(tous.length)} joueur(s), mais tous les scores ` +
            'valent zéro : c’est ainsi que le jeu répond pour un jour qui n’a pas été joué.\n' +
            'Ce n’est pas un échec de lecture.'
          }
        />
      ) : retenus.length === 0 ? (
        // Le filtre a tout écarté : situation différente d'un jour sans relevé. Les scores
        // sont là, c'est le camp choisi qui n'a personne ce jour-là.
        <Vide
          ton="ambre"
          titre={`Aucun joueur de ${camps.nom} dans ce relevé`}
          quoi={`Le relevé compte ${nombre(tous.length)} joueur(s) — bascule sur « Tous » pour les voir.`}
        />
      ) : (
        <>
          <div className="rangee" style={{ justifyContent: 'space-between' }}>
            <span className={camps.aid ? 'filtre-actif' : 'tertiaire'} style={{ fontSize: 11.5 }}>
              {camps.aid
                ? `Filtre ${camps.nom} · ${nombre(retenus.length)} joueur(s) sur ${nombre(tous.length)}`
                : `${nombre(retenus.length)} joueur(s)`}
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
          <div className="cadre-tableau">
            <table className="donnees">
              <thead>
                <tr>
                  <th className="num">Rang</th>
                  <th>Joueur</th>
                  <th>Alliance</th>
                  <th className="num">Royaume</th>
                  <th className="num">Score</th>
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
 * LE SÉLECTEUR DE SEMAINE — un `select`, et pas une rangée de segments.
 *
 * Les semaines s'accumulent : à la dixième, une rangée de boutons déborderait ou se
 * mettrait à défiler horizontalement, ce qui est le pire des deux mondes. Le `select` reste
 * de taille constante et il est utilisable au clavier sans rien écrire.
 *
 * ⚠️ IL NE PORTE PLUS LE TAG DE L'ALLIANCE, et ce n'est pas un oubli : depuis CANA-79 les
 * semaines qui lui arrivent appartiennent TOUTES à l'alliance retenue en tête d'écran. Un
 * rappel du tag sur chaque ligne laisserait croire qu'on peut encore en changer ici.
 */
function SelecteurSemaine({
  semaines,
  choisie,
  surChoix,
}: {
  semaines: SemaineVs[]
  choisie: string
  surChoix: (id: string) => void
}) {
  if (semaines.length <= 1) {
    return <span style={{ fontWeight: 600 }}>{libelleSemaine(semaines[0]?.semaineIso ?? '')}</span>
  }
  return (
    <label className="champ" style={{ margin: 0 }}>
      <span className="tertiaire" style={{ fontSize: 11.5, marginRight: 8 }}>
        Semaine
      </span>
      <select value={choisie} onChange={(e) => surChoix(e.target.value)} aria-label="Semaine du duel">
        {semaines.map((s) => (
          <option key={s.id} value={s.id}>
            {libelleSemaine(s.semaineIso)}
          </option>
        ))}
      </select>
    </label>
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
      {origine === 'document'
        ? 'classement de semaine publié par le jeu — il compte aussi les jours qui n’ont pas été relevés'
        : `cumul calculé sur place : somme des ${releves} jour(s) relevé(s). Le classement de ` +
          'semaine du jeu n’est pas encore dans ce document.'}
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
            <span className="duel-nom" title={`${a.nom} [${a.tag}] — ${a.effectif} joueur(s)`}>
              {a.nom} [{a.tag}]
            </span>
            <span className="duel-jauge">
              <i style={{ width: `${Math.round((a.total / max) * 100)}%` }} />
            </span>
            <span className="duel-score num">{nombre(a.total)}</span>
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
        titre="Cumul vide"
        quoi={
          'Aucun jour de cette semaine n’a été relevé, et le document ne porte pas de ' +
          'classement de semaine : il n’y a rien à cumuler.\nCe n’est pas un échec de chargement.'
        }
      />
    )
  }
  return (
    <Vide
      ton="ambre"
      titre={`Aucun relevé pour ${nomJour(cle)}`}
      quoi={
        'Ce jour n’est pas dans le document de la semaine : il n’a jamais été capté par ' +
        'l’APK, ou il l’a été après la publication.\n' +
        'Les autres jours restent affichés — rien n’a été effacé, et republier la semaine ' +
        'le fera apparaître.'
      }
    />
  )
}

/** Le pied : ce que le document EST, et d'où il vient. Pas de coût — aucune requête de jeu. */
function Pied({ semaine }: { semaine: SemaineVs }) {
  const releves = CLES_JOURS.slice(0, VS_JOURS).filter((c) => !releveVide(semaine.jours[c]))
  return (
    <div className="journal">
      {`vs/${semaine.id}`} · {libelleSemaine(semaine.semaineIso)}
      {semaine.royaume > 0 && ` · royaume ${semaine.royaume}`}
      {'\n'}
      {releves.length} jour(s) relevé(s) sur {VS_JOURS}
      {semaine.publiePar && ` · publié par ${semaine.publiePar}`}
      {semaine.jours[VS_TOTAL] ? ' · classement de semaine publié' : ' · pas de classement de semaine'}
      {'\n'}
      {'· lecture seule : le site ne publie rien ici — la semaine est écrite par le publieur PC, ' +
        'qui n’envoie aucun octet au jeu'}
    </div>
  )
}
