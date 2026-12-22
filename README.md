# LWScout Web

Console web de LWScout — **VS**, **Dons** et **Puissance** de l'alliance, lus dans Firestore.

## Train : image à copier et forçage des R4 (2026-12-21)

- **Copier l'image** (Attribution, téléphone et ordinateur, pour tous) : un PNG de la semaine
  affichée, redessiné dans un canevas (`ui/captureTrains.ts`) et recadré sur les jours qui
  portent une case. Il part dans le presse-papier ; sinon la feuille de partage ; sinon un
  téléchargement. **Télécharger** (2026-12-22) l'enregistre directement, pour l'importer dans
  le chat du jeu qui ne sait pas coller : `Trains_Wrgs-WarRogues_S40_Semaine1.png`.
- **Forçage** (R4/R5) : toucher une case de l'Attribution ouvre le sélecteur de joueur avec
  recherche. Le joueur choisi passe devant le rang (`uid`/`nom` sur la case, étiquette
  « choisi ») ; « Revenir au classement » le retire. Brouillon jusqu'à « Enregistrer ».
  Retoucher le rang en Personnalisation garde le forçage. Aucune règle Firestore à changer :
  le bloc `train` ne fige pas le contenu des cases.

## Accueil : la page d'arrivée (2026-12-20)

Le site s'ouvre sur `#accueil` (`src/accueil/`), sur la **semaine en cours** :
- **VS** : le type de la semaine (Normale / Économique / Push, carte partagée
  `ui/AlerteSemaine.tsx`), notre total face à l'adversaire, les points du joueur (plafonnés
  s'il le faut, l'exact en dessous) et son rang, l'objectif du jour ; « Détails → » ouvre le VS.
- **Train** : le prochain train du joueur (même lecture que la page Train : flotte paramétrée
  dans le dossier de la ligue précédente), un bouton **Rappel** (événement d'agenda `.ics`
  avec alerte 10 min avant, par la feuille de partage du téléphone) et, sur Android, un
  bouton **Réveil** pour un train dans les 24 h ; puis les trains programmés du jour.
- **Événements du jour** : en construction, un aperçu seulement.

Le joueur est l'UID déclaré dans ce navigateur. Retour à l'accueil : la marque LWScout, la
maison (pilule du bas sur téléphone, en-tête sur ordinateur). Vers les détails : les liens
« Détails → » et le chevron en bas de page. Calculs testés dans `accueil.test.ts`.

## v8 : le site parle douze langues

Français, anglais, espagnol, portugais (Brésil), allemand, italien, russe, turc, japonais,
coréen, chinois traditionnel et vietnamien. Pas de bibliothèque : `src/i18n/`, un
dictionnaire par langue, et `t('cle', { var })`.

**Le choix de la langue, dans cet ordre :**
1. le choix **manuel** (menu en haut à droite, ou Réglages > Langue), gardé dans ce navigateur ;
2. le **drapeau du joueur** : le pays de `players/{uid}.country`, lu une fois par UID et gardé
   en cache ; table pays → langue dans `src/i18n/langues.ts` ;
3. la langue du **navigateur** ;
4. l'**anglais**.

⚠️ `players/{uid}` n'existe que pour un joueur vu par un balayage de carte : les documents
`vs`, `dons` et `puissance` ne portent pas le pays. Pour les autres, c'est le navigateur qui
décide. Suite possible : faire publier le drapeau par l'APK (`get.new.user.info` le porte).

**Toutes les pages sont traduites** (Bots, Réglages, Train, Puissance, Événements, accueil,
messages d'erreur) : leurs textes vivent dans `src/i18n/dictionnaires/pages/`.
**Ce qui reste en français** : les outils super-utilisateur hérités (lanceur de tâches,
file, journal) et le texte du planning copié pour le chat du jeu.

**Ajouter une clé** : l'écrire dans `fr.ts` ; TypeScript refuse alors de compiler tant que
les onze autres dictionnaires ne l'ont pas, et `i18n.test.ts` vérifie que les variables
`{x}` sont les mêmes partout.

## v7 : la page Train (lot 1)

Une page **Train** (`#train`), sur le modèle du classeur Google d'Anthony : l'alliance et
la **ligue** en tête, puis quatre sous-onglets.

- **Vs › Personnalisation** : la semaine de la ligue, une **économie** facultative qui
  **plafonne le total de la semaine** de chaque joueur (vide = pas de plafond), le **mode de
  chaque jour** sous son en-tête (Normal, Éco = score du jour bloqué à 7 200 000, Push =
  +10 %), et une case de **dérogation** à côté de chaque score : cochée, un score compté
  **sous** l'objectif du jour (onglet Objectif) est remonté à l'objectif, un score au-dessus
  est gardé. L'attribution des trains lit ce tableau tel quel. ✔ / ✘ = objectif atteint ou non ; en
  Push, c'est le score brut qui doit l'atteindre.
- **Vs › Objectif** : l'objectif minimal du lundi au samedi (7 200 000 par défaut).
- **Dons** : la page Dons, telle quelle.
- **Puissance › T1** : le **report** du T1 enregistré pour la ligue. Il s'importe depuis la
  page **Puissance**, onglet T1 (voir plus bas).
- **Puissance › THP** : la page Puissance, telle quelle.
- **Train** : la flotte de la ligue **suivante**.
  - **Paramétrage** : quatre semaines × sept jours × deux horaires (libellés à saisir),
    chacun avec un Conducteur et un VIP. On choisit un classement (Vs bleu, Dons rouge,
    T1 jaune, THP vert, Jeu rose), puis on clique les
    cases : elles prennent la couleur du classement et un rang à saisir (« Vs #1 »).
  - **Attribution des trains** : la même grille, avec le joueur désigné par chaque case
    dans les classements de la ligue affichée (Vs = total retenu de la page Train sur la
    ligue ; Dons = somme des weekly ; T1 = valeur importée ; THP = puissance héros du
    dernier relevé ; Jeu = désigné en jeu), et un récapitulatif par joueur. Égalité
    départagée par le nom ; un rang au-delà du classement est signalé, jamais comblé.
  - « Appliquer un modèle » › « Défaut TsWs » remplit les 112 cases (tout en Vs ; Horaire 1 :
    Conducteur #1…#24, VIP #49…#72 ; Horaire 2 : Conducteur #25…#48, VIP #1…#24 ; dimanche
    en Jeu).
    « Défaut Wrgs » est le paramétrage S40 de WarRogues : le même du lundi au samedi, et le
    dimanche aux Dons (Horaire 1 : Conducteur #1, #3, #5, #7, VIP #9, #11, #13, #15 ;
    Horaire 2 : Conducteur #2, #4, #6, #8, VIP #10, #12, #14, #16, semaine par semaine).
  - **Hors des trains** : un joueur sous l'objectif minimal un seul jour de la ligue sort de
    tous les classements de la flotte (les rangs se resserrent) ; une dérogation l'y remet.
  - Chaque semaine de l'attribution se copie en texte (icône de copie), en 500 caractères au
    plus : les noms sont raccourcis s'il le faut, jamais retirés.
  - Le paramétrage rejoint le brouillon et part avec « Enregistrer » (champ `trains`).

### Le bouton « Enregistrer »

Les saisies (objectifs, économies, modes, dérogations) sont un **brouillon** gardé dans
le `localStorage` (`reglages/train.ts`) : rien ne part à chaque clic. « Enregistrer » écrit
le dossier de la ligue — saisies et résultats calculés de ses semaines — en **une seule
écriture** dans `train/<alliance>_S<ligue>` (`data/trainFirestore.ts`). À l'ouverture d'une
ligue, ce document est lu une fois (`getDoc`) ; « Annuler les modifications » y revient.

⚠️ Il faut un bloc de règles `train` déployé côté `lwscout-api/firebase` : sans lui,
l'enregistrement est refusé (`permission-denied`) et l'écran le dit, le brouillon restant
intact.

### Le T1, sur la page Puissance

La page **Puissance** a deux onglets : **THP** (les relevés) et **T1**. « Exporter le
gabarit » télécharge un CSV `Pseudo;Puissance T1` prérempli (un ancien `Joueur;T1` se réimporte toujours) ; « Importer » relit ce fichier rempli et
l'**enregistre tout de suite** dans `t1/<alliance>_S<ligue>` (`data/t1Firestore.ts`,
`reglages/t1.ts`) : une écriture par fichier, fusionnée avec ce qui était enregistré (un
joueur laissé vide garde sa valeur ; un nom inconnu est signalé, jamais deviné). Les T1
importés avant ce déplacement, restés dans le brouillon du navigateur, sont proposés à
l'enregistrement. Il faut le bloc de règles `t1` déployé.

## v6 : le suivi par ligue

Les trois pages partagent un sélecteur **ligue + semaine**. Une ligue dure 4 semaines ; la semaine
du lundi 14/12/2026 (2026-W51) est la **S40 – Semaine 1**, la précédente la S39 – Semaine 4.
Tout le calcul est dans `src/data/ligue.ts`, testé dans `ligue.test.ts`.

- **VS** (ex « Suivi VS ») : inchangé, hors sélecteur.
- **Dons** : une colonne par jour, lundi à dimanche, et le total de la semaine.
- **Puissance** : un relevé par semaine. L'évolution de la puissance héros se compare à la
  **semaine 4 de la ligue précédente** ; sans relevé cette semaine-là, « — ».

## v4.1 : l'alliance se choisit, et le battement s'interprète (CANA-79)

Deux corrections, et toutes les deux portent sur la même faute : **un écran qui conclut à la
place de celui qui le lit.**

### 1. « Ton alliance : … », en tête de la page VS

Plusieurs bots publient dans `vs`, donc plusieurs alliances. Sans choix explicite, l'écran
ouvrait la semaine la plus récente de la **collection** — qui peut appartenir à l'alliance d'en
face. Rien ne l'aurait signalé : même forme, même libellé « semaine 50 », les mêmes joueurs à
l'intérieur, répartis dans l'autre sens.

- Le sélecteur est en **tête d'écran** parce qu'il **commande** le reste : il filtre d'abord la
  liste des semaines, puis tout l'affichage.
- Les choix sont les alliances **distinctes présentes dans `vs`**, dédupliquées sur
  `allianceId` — **jamais sur le tag**, qui se répète d'un royaume à l'autre.
- **Une seule alliance publie ⇒ le sélecteur affiche son nom et reste inactif.** Un menu à une
  entrée promet un choix qui n'existe pas.
- Le choix est **mémorisé par navigateur** (`localStorage`, `src/reglages/allianceVs.ts`). Une
  alliance mémorisée qui ne publie plus retombe sur le défaut **sans effacer la mémoire** : elle
  peut republier demain.
- Le défaut va à l'alliance dont la **semaine est la plus récente**, puis dont la **publication
  est la plus fraîche** (`publieAt`) — pas au docId le mieux classé alphabétiquement, qui ferait
  tomber une fois sur deux sur le camp d'en face.

### 2. L'état d'un bot se lit sur son battement, et ne le dépasse pas

Le constat de Canard : « Guevariño a son tunnel monté, mais ne ressort pas comme actif dans la
liste des bots. » Deux choses étaient fausses, et aucune n'était dans la donnée.

- **Le seuil.** Il valait 60 s, dérivé d'un écrivain qui battait toutes les 15 s. L'écrivain est
  maintenant l'APK, qui bat toutes les **5 mn** hors du flux du jeu (contrat CANA-77/78) : un bot
  sain passait « hors-ligne » 90 % du temps. Le seuil suit la période — `SEUIL_MUET_MS =
  2 × PERIODE_BATTEMENT_MS`, dans `src/data/format.ts`, un seul endroit.
- **Le mot.** « Hors-ligne » est un verdict ; une absence de battement est une absence de
  nouvelles. Un battement est de la **télémétrie** : l'écran écrit « vu il y a X mn », jamais un
  faux hors-ligne affirmatif. La pilule dit **Muet**, et le bandeau est ambre, pas rouge.

Cinq états, et l'ordre de décision est le sujet :

| état | ce qu'il affirme |
|---|---|
| `jamais-vu` | aucun `lastHeartbeat` n'a **jamais** été écrit. Pas une panne. |
| `muet` | plus de 10 mn sans nouvelles. **On ne sait pas** s'il tourne. |
| `degrade` | il bat ET rapporte `tunnel.ok: false` — le **seul** état où une panne est constatée. |
| `actif` / `disponible` | il bat, et rien ne contredit son travail. |

⚠️ **Un `tunnel` absent ne vaut pas `tunnel.ok: false`** : c'est une version d'APK qui ne publie
pas encore le bloc. L'écran l'écrit (« non publié par cette version d'APK ») et ne dégrade rien.
L'âge du battement et la **version d'APK** sont affichés sur chaque carte.

#### Le daemon se lit à côté de la pastille, il ne la colore pas (CANA-81)

Il y avait un sixième état, `daemon-ko`, et il mentait. Le daemon PC est **volontairement à
l'arrêt** sur le poste de Canard : un bot qui bat avec son tunnel monté y sortait pourtant en
ambre, comme une panne. Un daemon arrêté est un **état normal** tant que personne n'a dit qu'il
devait tourner.

- La pastille suit le **battement** et le **tunnel**, et rien d'autre. Battement frais +
  `tunnel.ok` ⇒ **vert**, `daemonOk: false` ou pas.
- Les deux faits sont écrits **séparément** sous la pastille : **« Tunnel ok · Daemon à l'arrêt »**
  (`resumeBot()` dans `src/data/format.ts`). Les fondre en un seul mot d'état était l'erreur.
- La seule conséquence réelle d'un daemon arrêté reste écrite sur la carte : **la file de commandes
  passe par lui**, donc ce bot n'est pas proposé pour prendre une tâche (`botsCapables`,
  `choisisExpediteur` continuent de filtrer sur `daemonOk` — et c'est juste).
- Un test vérifie que couper le daemon laisse **les cinq états identiques**.

> **Dépendance :** le contrat des champs (`tunnel{ok, phase, at}`, `lastHeartbeat`, `apkVersion`,
> `source`) vient de **CANA-77**, et ses **règles ne sont pas encore déployées**. Le site ne fait
> que LIRE ces champs — il n'écrit rien — donc il est sans effet tant qu'aucune APK ne les écrit :
> les documents actuels tombent proprement sur « jamais vu » ou « tunnel non publié ».

## v4 : le site ne garde que le Suivi VS (CANA-76)

**Décision produit de Canard (2026-12-13).** Les quatre écrans de scan — Joueurs, Boucliers,
Chasse, Tâches secrètes — sont **désactivés, pas supprimés**. Leur chemin de données passe par un
scan en jeu, et le contrôle de débit serveur (CANA-73/74) rend ce chemin coûteux à exposer. Le
Suivi VS, lui, se lit dans une collection Firestore alimentée en amont : **deux requêtes ciblées
dans le jeu, zéro scan.**

Ce que « désactivée » veut dire, exactement :

- l'onglet disparaît de la barre ;
- la route n'est plus servie : `#joueurs` renvoie sur le Suivi VS **et l'adresse est réécrite**
  (`replaceState`), pour qu'une URL ne promette pas un écran qu'elle n'affiche pas ;
- le site s'ouvre directement sur le Suivi VS.

**Le code reste.** Un seul endroit décide : `src/pages.ts`, `PAGES_ACTIVES`. Rallumer une page,
c'est passer son `false` à `true` — rien d'autre. Effacer `VueJoueurs.tsx` aurait fait perdre,
avec le fichier, tous les arbitrages écrits dedans.

« État du bot » et « Réglages » restent allumés : ce ne sont pas des pages de données, et les
éteindre enfermerait la console dans le mode mémorisé par le navigateur, sans moyen d'en sortir.

### Le Suivi VS lit la collection `vs`

Un document par alliance et par semaine, docId `<alliance normalisée>_<année>_<semaine>`
(ex. `ehpad-wrgs_2026_50`), publié par le publieur PC de CANA-75. Contrat : `SCHEMA.md` §4 quater.

- **Abonnement `onSnapshot`**, plafonné à **12 semaines** — ce n'est pas un choix de confort :
  `firestore.rules` écrit `allow list: … request.query.limit <= 12` sur `vs`, et au-delà la
  requête n'est pas tronquée, elle est **refusée**.
- **Lecture seule.** Le site n'écrit jamais dans `vs` ; la publication est un geste du publieur,
  qui n'envoie aucun octet au jeu.
- Tri sur `semaineIso` — un champ simple, donc **aucun index composite** n'est requis.
- Sélecteur d'**alliance** en tête (CANA-79, ci-dessus), puis sélecteur de **ligue et semaine**
  (la semaine en cours par défaut), onglets **Lun…Sam + Total**, filtres **Tous / notre tag / tag adverse** —
  les deux tags sont **lus dans les données**, jamais codés en dur.
- **Le Total a deux origines, et l'écran dit laquelle.** Le jeu publie son propre classement de
  semaine (`jours.total`, `type: 1`), qui compte des jours qu'on n'a pas captés : c'est lui qu'on
  sert, comme l'APK. Quand le document ne le porte pas encore, l'écran additionne les jours
  relevés **et l'écrit**.
- **Les blancs sont nommés** : collection vide → « aucune semaine publiée » ; semaine partielle →
  les jours manquants sont listés ; jour non joué → le relevé existe, 197 joueurs, tous les scores
  à zéro, et c'est dit. Jamais une colonne muette.

**État : deux sources, au choix, dans les Réglages.** La console lit Firestore pour de vrai
(`onSnapshot`), mais elle **s'ouvre toujours sur la démonstration** : une base branchée mais vide
donne un écran blanc, ce qui montre moins qu'un jeu de fixtures. La bascule **Démo / Live** est
dans les Réglages, l'en-tête porte un badge **DÉMO** ou **LIVE**, et le journal du bas note chaque
abonnement.

Les fixtures restent MOULÉES sur le contrat Firestore du projet principal
(`lwscout-api/firebase/SCHEMA.md`, source unique) : les deux sources rendent exactement les mêmes
types, et c'est vérifié par le même jeu de tests.

**La console est en LECTURE SEULE dans les deux modes.** Avec les écrans de scan en sommeil, plus
aucun geste du site ne crée de tâche : rien ne part vers le jeu, et rien ne s'écrit dans `vs`.

### Ce que les écrans en sommeil savaient faire (v3, CANA-67)

> Gardé ici parce que leur code l'est aussi : ces écrans redeviennent ceux-là le jour où
> `PAGES_ACTIVES` les rallume.

- **La barre a maigri** : plus de soulignés, plus de compteurs dans les onglets. « État du bot »
  et « Réglages » sont passés à droite en icônes — une **tête de robot** dont la couleur porte
  l'état (vert tous battent, ambre dès qu'il en manque un — voir CANA-79 plus haut) et une
  **roue dentée**.
- **Un patron commun aux quatre écrans de recherche** : champ **Serveur à tags** (un numéro,
  Entrée, un tag ; plusieurs royaumes ; joker `X` sur les seules tâches secrètes), **loupe** qui
  lance et tourne pendant l'attente, case **« Forcer la recherche »** (`params.force: true`),
  **Copier** en icône au-dessus du tableau, et des gestes **par ligne**.
- **« Joueurs » ne charge plus rien tout seul** : il s'ouvre sur un blanc qui dit quoi faire, et
  ne peint que ce qu'une recherche a rapporté. La chasse troque la loupe contre **Lecture /
  Stop**, chacun grisé selon l'état.
- **« Partager » est inerte et étiqueté « Beta · non branché »** : le chemin d'écriture attend son
  chantier. Le bouton **UID** d'une ligne de joueur copie l'uid de jeu au presse-papier.

Ce qui change avec la v2 : **chaque geste montre ce qu'il déclencherait.** Les filtres forgent la
requête du contrat moteur réel (`/search`, `/tasks`, `/hunt`), le **journal de bas de page**
l'écrit avec son coût en requêtes de jeu,
et les réglages portent l'UID du joueur avec son indicateur d'alliance. Une requête forgée porte
l'étiquette `[SIMULATION]` — rien ne part, dans les deux modes. Une lecture Firestore réelle porte
`[LIVE]`, parce qu'elle, elle coûte.

Direction artistique : skill `lwscout-design-system` (partagée APK + web React).

Dépôt frère : https://github.com/afraigna/lwscout-api (privé).

---

## Lancer le site en local

Prérequis : Node 18 ou plus récent (vérifié sur Node 22). PowerShell côté PC.

```powershell
npm install
npm run dev
```

Puis ouvrir **http://localhost:5173** — le port par défaut de Vite, fixé dans `vite.config.ts`.

Les autres commandes :

| commande | ce qu'elle fait |
|---|---|
| `npm run dev` | serveur de développement, rechargement à chaud |
| `npm run build` | vérification TypeScript puis build de production dans `dist/` |
| `npm run preview` | sert le `dist/` déjà construit, pour vérifier le build |
| `npm test` | le contrat `SourceDonnees`, joué sur les DEUX implémentations (Firestore mocké, aucun réseau) |

### Activer le mode Live en local

La configuration Firebase **n'est pas dans le dépôt** — consigne du projet : aucune clé Firebase
ni identifiant de projet réel n'est commité. Elle n'est pourtant pas un secret (elle part dans le
bundle de tout site Firebase, elle identifie le projet et n'autorise rien : ce sont les règles qui
autorisent), mais elle reste dehors.

```powershell
Copy-Item .env.example .env.local   # puis renseigner les six valeurs du projet
npm run dev
```

Sans `.env.local`, le build réussit et le sélecteur « Firestore (live) » est désactivé — l'écran
des Réglages dit pourquoi. Ce n'est pas une panne silencieuse.

Pour vérifier les états qu'on ne peut pas provoquer sur le projet réel (base vide, règles
données), `VITE_FIREBASE_EMULATEUR=127.0.0.1:8080` détourne les lectures vers l'émulateur local ;
le bandeau de l'en-tête l'annonce alors en toutes lettres.

### Sous Multica

Le dépôt déclare son serveur de dev dans `.multica/environments.toml` :

```powershell
multica env start dev
```

Le daemon le supervise, garde son journal, l'arrête au bout de 24 h et l'affiche dans la barre
latérale de l'issue. Il lui attribue son propre port (`$MULTICA_PORT`) — l'URL exacte est celle
que la commande renvoie, pas forcément 5173.

---

## Structure

```
src/
  data/           ← LA COUCHE SOURCE. C'est elle, et elle seule, que le chantier Firebase remplace.
    types.ts        les types, moulés sur SCHEMA.md (dont `vs`, §4 quater — le Suivi VS)
    source.ts       l'interface `SourceDonnees` — des abonnements, pas des promesses
    fixtures.ts     le jeu de données v1, conforme au contrat (seul fichier à valeurs en dur)
    sourceFixtures.ts  l'implémentation Démo
    firebase.ts     la config (hors dépôt) et l'init paresseuse du SDK
    sourceFirestore.ts  l'implémentation Live : `onSnapshot`, un seul par flux, N abonnés
    source.test.ts  le MÊME contrat joué sur les deux implémentations
    ligue.ts        semaine ISO ↔ ligue (« S40 – Semaine 1 »), semaine de référence
    membres.ts      les calculs des pages Dons et Puissance
    vs.ts           TOUS les calculs de la page VS : alliances, cumul, filtre, libellés
    vs.test.ts      éprouvés sur la forme RÉELLE de l archive APK (royaume 8193, semaine 50)
    choixSource.ts  LA BASCULE Démo/Live — `MODE_DEFAUT` tient en une ligne
    index.ts        le baril d'exports de la couche
    hooks.ts        `useJoueurs`, `useBots`, `useTaches`, `useSemainesVs`, `useHorloge`
    format.ts       les formats d'affichage et les états sémantiques
  moteur/         LA FORGE. Ce qu'un geste d'écran déclencherait sur le daemon — rien n'est envoyé.
    requetes.ts     `/search`, `/tasks`, `/hunt` et le partage, paramètre pour paramètre,
                    avec le COÛT en requêtes de jeu et ce que le moteur ne porte PAS
    journal.ts      le magasin des lignes de journal (`[SIMULATION]`)
    file.ts         le suivi d'un lot de tâches réelles, et le marqueur de geste simulé
    royaumes.ts     les tags de royaume : validation, joker `X`, dépliage et son plafond
    royaumes.test.ts  ce qu'un tag vaut et ce qu'il refuse — hors ligne
    useForgeFiltres.ts  dépose une ligne quand les filtres d'une vue changent
  reglages/
    uid.ts          l'UID du joueur : validation 16 chiffres, mémoire locale, indicateur d'alliance
  ui/             briques partagées : pilules, états vides expliqués, tri, copie TSV, journal
    Icones.tsx      les pictogrammes, en SVG inline — ni police ni paquet
    ChampServeurs.tsx  le champ Serveur à tags, partagé par les quatre écrans de recherche
    LanceurTache.tsx   la loupe / le triangle, la case « Forcer », le carré Stop, le récapitulatif
    BoutonsLigne.tsx   les gestes d'une ligne : UID, et le partage non branché
    Toast.tsx       les accusés de réception — ils se superposent, ils ne poussent rien
    DialoguePartage.tsx  ⚠️ PARQUÉ : plus aucun écran ne l'ouvre, il garde la table CANA-40
  pages.ts        LE DRAPEAU `PAGES_ACTIVES` — quelles vues le site sert, et le défaut
  pages.test.ts   la mise en sommeil, vérifiée : barre, routes, et le code encore là
  vues/           les sept écrans — quatre en sommeil, leur code intact
  theme.css       la charte — palette reprise telle quelle de l'APK
```

### Le journal des requêtes

Panneau persistant en bas de page, repliable. Chaque changement de filtre et chaque action y
dépose la requête telle qu'elle partirait, son coût chiffré, et **ce que l'écran fait que le
moteur ne porte pas** (un filtre sans paramètre, un partage ciblé sans `only=`). Les refus
s'y écrivent aussi — le garde-fou CANA-33, un UID invalide, un privé sans destinataire.

Les coûts sont MESURÉS dans `lwscout-api/interceptor/daemon.py`, pas estimés : `_scan_once()`
= une injection `world.get.block` par royaume, `inject_alrank()` = une `al.rank` par alliance,
`/hunt` n'en charge aucune.

C'est la **spécification vivante du futur branchement** : ce qui s'écrit dans ce panneau est ce
qu'il faudra envoyer.

### Le branchement Firestore

`sourceFirestore.ts` implémente `SourceDonnees` en abonnements `onSnapshot`. Ce qui est traduit au
passage, et rien d'autre : les `Timestamp` deviennent des **millisecondes**, `shield` reste en
**secondes** (c'est une heure de chute absolue, pas une durée), et une clé absente du document
reste absente de l'objet — `sideEffectStartedAt` dit « un message est peut-être parti » par sa
seule présence.

Un `onSnapshot` par flux, quel que soit le nombre d'abonnés : le dernier abonné qui part ferme
l'écoute, et le journal le note. La mutualisation avait été écrite quand sept onglets lisaient
`players` et `bots` en même temps ; elle reste vraie et utile avec un seul écran.

Aucun fichier de `src/vues/` ni de `src/ui/` ne connaît la source : la bascule n'a changé aucun
écran.

> ⚠️ **Dépendances avant toute exposition.**
> 1. **Les règles de `vs` doivent être DÉPLOYÉES, pas seulement écrites.** Elles existent dans
>    `lwscout-api/firebase/firestore.rules` (CANA-75) et le site est vérifié contre elles sur
>    l'émulateur ; leur déploiement sur le projet réel appartient à CANA-75. D'ici là, le mode
>    Live répond `permission-denied`, et l'écran le dit tel quel, avec le code. On ne contourne
>    pas la question en ouvrant largement les permissions pour débloquer le développement.
> 2. **La lecture exige un jeton.** Les règles demandent `request.auth != null` sur TOUTES les
>    lectures ; la connexion anonyme de `data/auth.ts` est une CONDITION de chaque abonnement,
>    pas une étape parallèle. Fournisseur anonyme désactivé = l'écran le nomme.
> 3. **Toute mise en ligne passe par une validation explicite d'Anthony.**

---

## Ce que le site ne fait pas, et pourquoi

- **Il n'écrit plus rien du tout.** Depuis CANA-76, les écrans qui créaient des tâches sont en
  sommeil : le seul écran servi lit `vs`, et `sourceFirestore.ts` n'importe ni `setDoc`, ni
  `addDoc`, ni `updateDoc` — sa liste d'imports est la preuve, et elle se relit en trois secondes.
  La création de tâches de lecture reste écrite dans `data/fileAttente.ts`, prête pour le jour
  où une page de scan se rallume (`construisTache` y refuse tout ce qui n'est pas
  `effect: "read"`, avec un motif lisible).
- **« Partager » ne part pas, et le bouton le dit.** Depuis la v3 il est INERTE et porte
  l'étiquette « Beta · non branché » : poster dans le chat du jeu est à effet de bord, et ce
  chemin attend son chantier. Le parcours en deux temps écrit pour CANA-40 reste au chaud dans
  `ui/DialoguePartage.tsx`.
- **Le flux en deux temps est déjà là** — *destination, récapitulatif, envoi* — parce qu'il est
  plus facile de le tenir dès le début que de l'ajouter après coup.
- **Un refus ne se replie jamais.** Privé sans UID valide = refus affiché, pas un basculement
  silencieux vers l'alliance : un message d'alliance est lu par des tiers et ne se rattrape pas.
- **L'UID des réglages identifie et cible ; il ne signe pas.** L'expéditeur d'un message reste le
  compte de la connexion du bot. Il est mémorisé dans `localStorage`, pas dans Firestore.
- **Aucune authentification à ce jour** : elle viendra avec les règles de sécurité, pas avant —
  et elle est la condition pour que le mode Live lise quoi que ce soit.
- **Le mode Live ne promet pas des données, il promet une lecture directe.** Base vide, lecture
  refusée, hors-ligne : les trois sont dits à l'écran, avec le code d'erreur quand il y en a un.
