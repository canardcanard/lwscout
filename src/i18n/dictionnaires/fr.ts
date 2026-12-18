/**
 * LE DICTIONNAIRE SOURCE — le français, langue d'origine du site.
 *
 * Ses clés sont LA liste : chaque autre dictionnaire est typé `Record<Cle, string>`, donc
 * une clé ajoutée ici et oubliée ailleurs casse la compilation. Les variables s'écrivent
 * `{nom}` et se passent à `t()`.
 *
 * Les blocs réservés à l'administration (paramétrage de la flotte, import T1, Réglages
 * complets, état des bots) restent en français pour l'instant : seuls les R4/R5 y vont.
 */
export const fr = {
  // ── pages
  'page.bot': 'État du bot',
  'page.joueurs': 'Joueurs',
  'page.boucliers': 'Boucliers',
  'page.chasse': 'Chasse',
  'page.taches': 'Tâches secrètes',
  'page.vs': 'VS',
  'page.dons': 'Dons',
  'page.puissance': 'Puissance',
  'page.train': 'Train',
  'page.reglages': 'Réglages',

  // ── en-tête
  'app.reglages-titre': 'Réglages — source des données, UID, identification.',
  'app.live-titre': 'Données réelles, lues en direct dans Firestore.',
  'app.pages': 'Pages',
  'bot.lecture': 'État du bot — lecture en cours.',
  'bot.aucun': 'État du bot — aucun bot déclaré : personne ne peut prendre une tâche.',
  'bot.muets':
    'État du bot — aucun des {n} bot(s) n’a battu depuis {min} mn. On n’a plus de nouvelles ; ce n’est pas la preuve qu’ils sont arrêtés.',
  'bot.tous': 'État du bot — {v} bot(s) sur {n} battent. Tout va bien.',
  'bot.certains': 'État du bot — {v} bot(s) sur {n} battent seulement.',

  // ── langue
  'langue.titre': 'Langue',
  'langue.auto': 'Automatique (drapeau du joueur)',
  'langue.auto-court': 'Auto',
  'langue.origine-drapeau': 'Langue choisie d’après le drapeau de ton joueur ({drapeau}).',
  'langue.origine-navigateur':
    'Langue de ton navigateur : le drapeau de ton joueur n’est pas connu, ou sa langue n’est pas proposée.',
  'langue.origine-manuel': 'Langue choisie à la main. « Automatique » revient au drapeau du joueur.',
  'langue.origine-defaut': 'Anglais par défaut : ni le drapeau ni le navigateur ne donnent une langue proposée.',

  // ── accès
  'acces.titre': 'Accès à ton alliance',
  'acces.quoi':
    'Le site montre les données d’une seule alliance : la tienne, retrouvée à partir de ton UID de joueur.',
  'acces.ton-uid': 'Ton UID de joueur',
  'acces.ton-uid-court': 'Ton UID',
  'acces.n-chiffres': '{n} chiffres',
  'acces.compte-chiffres': '{n}/{max} chiffres',
  'acces.valider': 'Valider',
  'acces.oublier': 'Oublier mon UID',
  'acces.recherche': 'Recherche de ton alliance…',
  'acces.sans-uid':
    'Ajoute ton UID de joueur pour accéder aux données de ton alliance. Par défaut, le site n’ouvre aucune alliance.',
  'acces.invalide': 'L’UID mémorisé (« {uid} ») n’a pas {n} chiffres : corrige-le.',
  'acces.introuvable':
    'L’UID {uid} ne figure dans aucun relevé publié (dons ou VS). Vérifie-le — ou, s’il est juste, ton alliance n’a pas encore de bot qui publie.',
  'acces.ou-lire-uid':
    'Ton UID se lit en jeu sur ton profil (icône de copie à côté de l’ID). Il est mémorisé dans ce navigateur seulement.',
  'acces.langue-auto':
    'La langue du site suit le drapeau de ton joueur ; le menu de langue, en haut, permet d’en choisir une autre.',
  'acces.carte-quoi': 'Ton UID de joueur : c’est lui qui ouvre ton alliance sur le site.',
  'acces.alliance-ouverte': 'Alliance ouverte : {alliance} · {rang}.',
  'acces.memorise-ici': 'Mémorisé dans ce navigateur seulement.',
  'acces.mdp-label': 'Mot de passe d’administration',
  'acces.mdp': 'Mot de passe',
  'acces.verification': 'Vérification…',
  'acces.deverrouiller': 'Déverrouiller',
  'acces.ton-rang': 'Ton rang dans {alliance} : {rang}.',
  'acces.ton-alliance': 'ton alliance',
  'acces.aucun-uid': 'Aucun UID de joueur n’est mémorisé.',
  'acces.admin-titre': 'Administration',
  'acces.admin-quoi': 'Cette page est réservée aux R4 et R5 de l’alliance.',
  'acces.reserve-titre': '🔒 Réservé à l’administration',
  'acces.reserve': 'Réservé aux R4 et R5 de l’alliance : {quoi}.',
  'acces.rang-inconnu':
    'Le rang se lit dans les dons publiés par l’application : il apparaîtra à la prochaine synchro.',
  'acces.rang-inconnu-court': 'rang inconnu',
  'acces.derogation-possible': 'Un R4 ou R5 peut t’ouvrir l’accès depuis les Réglages (dérogation).',
  'acces.ou-mdp': 'Ou, avec le mot de passe d’administration :',
  'acces.super': 'super-utilisateur · toutes les alliances',
  'acces.aucune-alliance': 'aucune alliance',
  'acces.badge-mdp': 'Administration déverrouillée par mot de passe ({email}).',
  'acces.badge-admin': 'Administration ouverte : R4/R5 de l’alliance.',
  'acces.badge-lecture': 'Lecture seule : l’administration est réservée aux R4 et R5.',
  'acces.derogation': 'dérogation',
  'acces.verrouiller': 'verrouiller',
  'acces.verrouiller-titre': 'Repasser en lecture seule (le mot de passe sera redemandé).',
  'acces.derog-refus':
    'Refusé par les règles Firestore : seuls les R4/R5 de l’alliance (ou le mot de passe) tiennent cette liste. Si tu es R4/R5, les règles ne sont peut-être pas encore déployées.',
  'acces.echec-enregistrement': 'Échec de l’enregistrement ({code}).',
  'admin.quoi-reglages': 'les réglages',
  'admin.quoi-eligibilite': 'l’éligibilité des membres',
  'admin.quoi-parametrage': 'le paramétrage des trains',

  // ── commun
  'commun.total': 'Total',
  'commun.trier-par': 'Trier par',
  'commun.tri-croissant': 'Ordre croissant',
  'commun.tri-decroissant': 'Ordre décroissant',
  'commun.en-savoir-plus': 'En savoir plus',
  'contexte.sem': "Sem. {n}",
  'contexte.titre': "Votre sélection",
  'contexte.termine': "Terminé",
  'vs.part-alliance': "Part de l’alliance",
  'vs.ecart-premier': "Écart avec le n°1",
  'vs.avance-de': "Avance de {nom}",
  'vs.total-du-jour': "Total du jour",
  'vs.pouls': "Pouls de la semaine",
  'vs.rechercher': "Rechercher un joueur",
  'vs.aucun-resultat': "Aucun joueur ne correspond à « {q} ».",
  'vs.glisser': "Glisse la carte pour changer de jour",
  'commun.alliance': 'Alliance',
  'commun.jour-n': 'jour {n}',
  'commun.onglet': 'Onglet',
  'commun.sous-onglet': 'Sous-onglet',
  'commun.n-membres': '{n} membre(s)',
  'commun.aucun-membre': 'Aucun membre dans ce document',
  'commun.aucun-membre-quoi': 'Le document existe mais ne porte aucun membre.',
  'commun.heure-absente': 'heure du relevé absente',
  'commun.publie-par': 'publié par {qui}',
  'commun.le': 'le {date}',
  'commun.rien-publie': 'Pas encore de données publiées',
  'commun.collection-vide':
    'La collection `{collection}` répond, et elle est vide : rien n’y a encore été publié.\nDans l’application, tire la liste vers le bas pour mettre à jour. Rien n’est cassé côté site.',
  'commun.collection-refusee':
    'La lecture de `{collection}` est refusée par les règles Firestore (permission-denied) : les règles de cette collection ne sont pas encore déployées, donc rien n’a pu y être publié.\nRien n’est cassé côté site.',
  'col.rang': 'Rang',
  'col.joueur': 'Joueur',
  'col.nom': 'Nom',
  'col.royaume': 'Royaume',
  'col.score': 'Score',

  // ── formats
  'unite.mille': 'k',
  'unite.million': 'M',
  'unite.milliard': 'Md',
  'duree.secondes': '{n} s',
  'duree.minutes': '{n} min',
  'duree.heures': '{h} h',
  'duree.heures-minutes': '{h} h {m}',
  'duree.jours-heures': '{j} j {h} h',
  'age.jamais': 'jamais',
  'age.instant': 'à l’instant',
  'age.il-y-a': 'il y a {duree}',

  // ── chargement
  'flux.lecture-impossible': 'Lecture impossible',
  'flux.echec-inattendu': 'Échec inattendu de la source de données.',
  'flux.vide-titre': 'La base est branchée, aucune donnée',
  'flux.vide-quoi':
    'Le projet Firestore répond — il n’a simplement rien à montrer sur ce flux : le worker bot n’a pas encore écrit.\nRien n’est cassé côté console. Repasse en Démo dans les Réglages pour revoir les écrans remplis.',

  // ── copier
  'copier.lignes': 'ligne(s)',
  'copier.label': 'Copier le tableau affiché',
  'copier.rien': 'Rien à copier : le tableau est vide.',
  'copier.titre':
    'Copier {n} {nom} au presse-papier, en TSV — exactement ce qui est à l’écran, filtre et tri compris.',
  'copier.ok': '{n} {nom} copié(s) dans le presse-papier.',
  'copier.refus': 'Le navigateur a refusé l’accès au presse-papier — rien n’a été copié.',

  // ── ligues
  'ligue.ligue': 'Ligue',
  'ligue.libelle': 'S{l} – Semaine {s}',
  'ligue.inconnue': '(semaine inconnue)',
  'ligue.dates': '{du} au {au}',
  'ligue.semaine-n': 'Semaine {n}',
  'ligue.semaine-de-la-ligue': 'Semaine de la ligue',
  'ligue.en-cours': 'semaine en cours',
  'ligue.aucun-releve': 'Aucun relevé pour {semaine}',
  'ligue.pas-commencee': 'Cette semaine n’a pas encore commencé.',
  'ligue.rien-publie':
    'Rien n’a été publié pour cette semaine. Les semaines grisées sont vides, les autres ont un relevé.',

  // ── alliance
  'alliance.ton-alliance': 'Ton alliance :',
  'alliance.seule': 'seule alliance publiée dans `{collection}`, rien d’autre à choisir',
  'alliance.publiee-dans': 'Alliance publiée dans {collection}',
  'alliance.n-semaines': '{n} semaine(s)',
  'alliance.plusieurs-vs':
    '{n} alliances publient dans `vs` — ce choix filtre les semaines proposées et tout l’affichage. Il est mémorisé par ce navigateur.',
  'alliance.plusieurs-suivie':
    '{n} alliances publient dans `{collection}` — ce choix est mémorisé par ce navigateur, et vaut pour les trois pages.',

  // ── VS
  'vs.quoi':
    'La semaine du duel : chaque jour, le face-à-face des deux alliances et le classement des joueurs. Lecture seule — le site n’écrit rien, et aucun score ne part dans le chat du jeu.',
  'vs.chargement': 'Chargement des semaines publiées...',
  'vs.aucune-semaine': 'Aucune semaine publiée',
  'vs.collection-vide':
    'La collection `vs` répond, et elle est vide : aucune semaine de duel n’y a encore été publiée.\nDans l’application, tire la liste vers le bas pour mettre à jour. Rien n’est cassé côté site.',
  'vs.total-semaine': 'total de la semaine',
  'vs.horodatage-absent': 'horodatage absent du relevé',
  'vs.releve-instant': 'relevé {heure}, à l’instant',
  'vs.releve-il-y-a': 'relevé {heure}, il y a {duree}',
  'vs.tous': 'Tous',
  'vs.royaume': 'royaume {n}',
  'vs.publie-le': 'publié {date}',
  'vs.date-absente': 'date de publication absente',
  'vs.lignes-vertes': 'Les lignes de {nom} [{tag}] sont marquées en vert.',
  'vs.sans-nom': '(sans nom)',
  'vs.sans-alliance-id':
    'Le document ne porte pas d’allianceId : impossible de savoir laquelle des deux alliances est la tienne. Aucune ligne n’est marquée en vert, et le filtre reste sur « Tous ».',
  'vs.jour-du-duel': 'Jour du duel',
  'vs.aucun-score': 'aucun score relevé',
  'vs.n-joueurs': '{n} joueur(s)',
  'vs.aucun-score-pour': 'Aucun score pour {jour}',
  'vs.scores-zero':
    'Le relevé existe et porte {n} joueur(s), mais tous les scores valent zéro : c’est ainsi que le jeu répond pour un jour qui n’a pas été joué.\nCe n’est pas un échec de lecture.',
  'vs.aucun-joueur-de': 'Aucun joueur de {nom} dans ce relevé',
  'vs.bascule-tous': 'Le relevé compte {n} joueur(s) — bascule sur « Tous » pour les voir.',
  'vs.filtre': 'Filtre {nom} · {n} joueur(s) sur {total}',
  'vs.total-du-jeu':
    'classement de semaine publié par le jeu — il compte aussi les jours qui n’ont pas été relevés',
  'vs.total-calcule':
    'cumul calculé sur place : somme des {n} jour(s) relevé(s). Le classement de semaine du jeu n’est pas encore dans ce document.',
  'vs.cumul-vide': 'Cumul vide',
  'vs.cumul-vide-quoi':
    'Aucun jour de cette semaine n’a été relevé, et le document ne porte pas de classement de semaine : il n’y a rien à cumuler.\nCe n’est pas un échec de chargement.',
  'vs.aucun-releve-pour': 'Aucun relevé pour {jour}',
  'vs.jour-absent':
    'Ce jour n’est pas dans le document de la semaine : il n’a jamais été capté par l’APK, ou il l’a été après la publication.\nLes autres jours restent affichés — rien n’a été effacé, et republier la semaine le fera apparaître.',
  'vs.jours-releves': '{n} jour(s) relevé(s) sur {max}',
  'vs.classement-publie': 'classement de semaine publié',
  'vs.pas-de-classement': 'pas de classement de semaine',
  'vs.lecture-seule': 'lecture seule : la semaine est publiée par l’application',

  // ── dons
  'dons.quoi': 'Les dons de chaque membre, du lundi au dimanche, et le total de la semaine.',
  'dons.chargement': 'Chargement des semaines de dons...',
  'dons.total-semaine': 'Total de la semaine',
  'dons.ont-donne': '{n} membre(s) sur {total} ont donné',
  'dons.jours-manquants': 'Pas de relevé pour {jours} : le total de la semaine, lui, compte ces jours.',

  // ── puissance
  'puissance.quoi':
    'La puissance des membres, semaine par semaine, et l’évolution de la puissance héros depuis la fin de la ligue précédente.',
  'puissance.chargement': 'Chargement de la puissance des membres...',
  'puissance.pas-de-ligue': 'Pas de ligue',
  'puissance.choisis-ligue': 'Choisis une semaine d’une ligue.',
  'puissance.heros': 'Puissance héros',
  'puissance.armee': 'Armée',
  'puissance.totale': 'Totale',
  'puissance.totale-titre': 'Champ `power` — SUPPOSÉ puissance totale (≠ héros + armée)',
  'puissance.niveau': 'Niveau',
  'puissance.evolution': 'Évolution puissance héros',
  'puissance.evolution-depuis':
    'Évolution depuis {semaine}, la dernière semaine de la ligue précédente.',
  'puissance.evolution-sans':
    'Évolution : aucun relevé en {semaine}, la dernière semaine de la ligue précédente. La colonne reste vide.',
  'puissance.pas-de-reference': 'pas de relevé de référence',

  // ── train
  'train.quoi':
    'La gestion de l’alliance ligue par ligue : objectifs VS, dons et puissance. Les saisies restent un brouillon de ce navigateur jusqu’au bouton « Enregistrer », qui les écrit dans Firestore.',
  'train.collections': 'vs, dons et puissance',
  'train.aucune-alliance': 'Aucune alliance publiée',
  'train.aucune-alliance-quoi':
    'Ni `vs`, ni `dons`, ni `puissance` ne portent encore de document. Dans l’application, tire la liste vers le bas pour mettre à jour.',
  'train.verrou': '🔒 Réservé aux R4/R5 de l’alliance (ou à une dérogation).',
  'train.ligue-enregistree': 'Ligue S{l} enregistrée.',
  'train.lecture-version': 'Lecture de la version enregistrée…',
  'train.enregistrement': 'Enregistrement…',
  'train.non-enregistre': 'Modifications non enregistrées (gardées dans ce navigateur).',
  'train.enregistre-il-y-a': 'Enregistré il y a {duree}.',
  'train.rien-enregistre': 'Rien d’enregistré pour cette ligue.',
  'train.enregistrer': 'Enregistrer',
  'train.enregistrer-titre': 'Écrit le dossier de la ligue dans Firestore, en une seule écriture.',
  'train.annuler': 'Annuler les modifications',
  'train.personnalisation': 'Personnalisation',
  'train.objectif': 'Objectif',
  'train.pas-un-nombre': '« {texte} » n’est pas un nombre.',
  'train.eco-facultatif': 'Économie de la semaine (facultatif)',
  'train.eco': 'Économie de la semaine',
  'train.aucun-plafond': 'aucun plafond',
  'train.sans-plafond': 'Aucun plafond : le total de la semaine n’est pas bloqué.',
  'train.plafond': 'Le total de chaque joueur est bloqué à {n}.',
  'train.explication':
    'Un jour en Éco bloque chaque score du jour à {eco}, un jour en Push ajoute 10 %. La case à côté d’un score est la dérogation : cochée, un score sous l’objectif du jour (onglet Objectif) est remonté à l’objectif ; un score au-dessus est gardé. Ce tableau est celui que lit l’attribution des trains.',
  'train.sans-alliance-id':
    'Le document {doc} ne porte pas d’allianceId : impossible de savoir quels joueurs sont les tiens.',
  'train.aucun-membre-semaine': 'Aucun membre dans cette semaine',
  'train.aucun-joueur-alliance': 'Le document ne porte aucun joueur de l’alliance.',
  'train.mode-du': 'Mode du {jour}',
  'train.sans-objectif': 'sans objectif',
  'train.obj': 'obj. {n}',
  'train.jour-non-releve': 'jour non relevé',
  'train.score-brut': 'score brut {n}',
  'train.atteint': 'objectif atteint',
  'train.manque': 'objectif manqué',
  'train.derog-sans-releve': 'Jour non relevé : rien à déroger pour l’instant.',
  'train.derog-sans-objectif': 'Pas d’objectif ce jour-là : rien à déroger.',
  'train.derog': 'Dérogation : compter au moins l’objectif minimal du jour',
  'train.derog-label': 'Dérogation {nom} {jour}',
  'train.avant-plafond': '{n} avant le plafond de la semaine',
  'train.plafonne': 'plafonné',
  'train.a-l-objectif': '{ok} sur {n} à l’objectif',
  'train.objectif-titre': 'Objectif minimal par jour',
  'train.objectif-quoi':
    'Le score qu’un joueur doit atteindre chaque jour. Il vaut pour toutes les semaines de l’alliance, du lundi au samedi. Un joueur sous l’objectif un seul jour de la ligue sort des trains (sauf dérogation). Une case vide = pas d’objectif ce jour-là.',
  'train.objectif-du': 'Objectif du {jour}',
  'train.aucun': 'aucun',
  'mode.normal': 'Normal',
  'mode.eco': 'Éco',
  'mode.push': 'Push (+10 %)',

  // ── flotte
  'flotte.attribution': 'Attribution des trains',
  'flotte.membres': 'Membres',
  'flotte.parametrage': 'Paramétrage',
  'flotte.entete': 'Flotte de la ligue S{suivante}, rangs lus dans les classements de la ligue S{ligue}.',
  'flotte.jour': 'Jour',
  'flotte.horaire-n': 'Horaire {n}',
  'flotte.designe-jeu': 'désigné en jeu',
  'flotte.rang-a-saisir': 'rang à saisir',
  'flotte.personne': 'personne ({n} classé(s))',
  'flotte.planning-copie': 'Planning copié : {n} caractère(s) sur {max}.',
  'flotte.aucune-case': 'Aucune case paramétrée',
  'flotte.aucune-case-quoi':
    'Ouvre « Paramétrage » pour choisir, jour par jour, quel classement de la ligue S{ligue} désigne le Conducteur et le VIP de chaque train.',
  'flotte.classements':
    'Classements de la ligue S{ligue} : {liste} joueur(s). Égalité départagée par le nom.',
  'flotte.copier-planning-label': 'Copier le planning de la semaine {n} en texte',
  'flotte.copier-planning': 'Copier le planning de la semaine en texte ({max} caractères au plus)',
  'flotte.n-joueurs': '{n} joueur(s) dans la flotte',
  'role.c': 'Conducteur',
  'role.v': 'VIP',
  'type.dons': 'Dons',
  'type.jeu': 'Jeu',

  // ── T1
  't1.report': 'Report du T1 enregistré pour la ligue S{ligue}. Il s’importe depuis la page',
  't1.onglet': ', onglet T1.',
  't1.dernier-import': 'Dernier import il y a {duree}.',
  't1.aucun-membre': 'Aucun membre connu',
  't1.aucun-membre-quoi':
    'Aucun relevé de puissance ni de VS ne nomme les membres de l’alliance : le gabarit serait vide.',
  't1.lecture': 'Lecture du T1 enregistré…',
  't1.renseignes': '{n} T1 renseigné(s) sur {total}',
  'mobile.fermer': "Fermer",
  'mobile.n-semaines': "{n} semaine(s)",
  'mobile.semaine-dates': "Semaine · {dates}",
  'mobile.vs-titre': "Duel de la semaine",
  'mobile.vs-sous': "Les deux alliances face à face, jour par jour. Glissez les cartes pour changer de jour.",
  'mobile.total-calcule': "Somme des jours enregistrés · le classement du jeu n'est pas encore publié",
  'mobile.total-publie': "Classement publié par le jeu · inclut les jours non enregistrés",
  'mobile.enregistre': "Enregistré {quand} · il y a {duree}",
  'mobile.pas-encore': "Pas encore enregistré",
  'mobile.jour-pas-enregistre': "Ce jour n'est pas encore enregistré.",
  'mobile.scores-arrivent': "Les scores arrivent après la fin de la journée de jeu.",
  'mobile.non-enregistre': "non enregistré",
  'mobile.top': "Top {n} · {total} joueurs",
  'mobile.touchez-detail': "Touchez une ligne pour le détail",
  'mobile.serveur': "serveur {n}",
  'mobile.publie': "Publié le {date} à {heure} · lecture seule",
  'mobile.chargement': "Chargement…",
  'mobile.chargement-texte': "Lecture des relevés publiés.",
  'mobile.pas-commence': "Cette semaine n'a pas encore commencé",
  'mobile.pas-commence-texte': "Les premiers chiffres arrivent après la première journée de jeu, le {date}.",
  'mobile.rien': "Rien à afficher ici pour l'instant",
  'mobile.rien-texte': "Aucun relevé n'est publié pour cette alliance cette semaine. Ouvrez la sélection en haut pour en choisir une autre.",
  'mobile.dons-sous': "Les dons de chaque membre cette semaine.",
  'mobile.total-semaine': "Total de la semaine",
  'mobile.donateurs': "{n} donateurs sur {total} membres",
  'mobile.dons-manquants': "Aucun enregistrement le {jours} : le total en tient compte",
  'mobile.par-total': "Par total",
  'mobile.par-nom': "Par nom",
  'mobile.puissance-sous': "La puissance héros des membres.",
  'mobile.puissance-heros': "Puissance héros · {n} membres",
  'mobile.progression-depuis': "Progression depuis {ref}",
  'mobile.progression-sans': "Progression : pas d'enregistrement en {ref}",
  'mobile.aucun-t1': "Aucun joueur T1 dans cette ligue.",
  'mobile.heros': "Héros",
  'mobile.armee': "Armée",
  'mobile.niveau': "Niveau",
  'mobile.train-sous': "Qui conduit, qui est VIP, jour par jour.",
  'mobile.attribution': "Attribution",
  'mobile.personnalisation': "Personnalisation",
  'mobile.aujourdhui': "Aujourd'hui",
  'mobile.non-attribue': "Non attribué",
} as const

export type Cle = keyof typeof fr
