import type { Cle } from './fr'

export const es: Record<Cle, string> = {
  'page.bot': 'Estado del bot',
  'page.joueurs': 'Jugadores',
  'page.boucliers': 'Escudos',
  'page.chasse': 'Caza',
  'page.taches': 'Tareas secretas',
  'page.vs': 'VS',
  'page.dons': 'Donaciones',
  'page.puissance': 'Poder',
  'page.train': 'Tren',
  'page.reglages': 'Ajustes',

  'app.reglages-titre': 'Ajustes — fuente de datos, UID, identificación.',
  'app.live-titre': 'Datos reales, leídos en directo en Firestore.',
  'app.pages': 'Páginas',
  'bot.lecture': 'Estado del bot — cargando.',
  'bot.aucun': 'Estado del bot — ningún bot declarado: nadie puede tomar una tarea.',
  'bot.muets':
    'Estado del bot — ninguno de los {n} bot(s) ha dado señal desde hace {min} min. Sin noticias; eso no prueba que estén parados.',
  'bot.tous': 'Estado del bot — {v} de {n} bot(s) activos. Todo bien.',
  'bot.certains': 'Estado del bot — solo {v} de {n} bot(s) activos.',

  'langue.titre': 'Idioma',
  'langue.auto': 'Automático (bandera del jugador)',
  'langue.auto-court': 'Auto',
  'langue.origine-drapeau': 'Idioma elegido según la bandera de tu jugador ({drapeau}).',
  'langue.origine-navigateur':
    'Idioma de tu navegador: la bandera de tu jugador no se conoce, o su idioma no está disponible.',
  'langue.origine-manuel': 'Idioma elegido a mano. «Automático» vuelve a la bandera del jugador.',
  'langue.origine-defaut': 'Inglés por defecto: ni la bandera ni el navegador dan un idioma disponible.',

  'acces.titre': 'Acceso a tu alianza',
  'acces.quoi': 'El sitio muestra los datos de una sola alianza: la tuya, encontrada a partir de tu UID de jugador.',
  'acces.ton-uid': 'Tu UID de jugador',
  'acces.ton-uid-court': 'Tu UID',
  'acces.n-chiffres': '{n} cifras',
  'acces.compte-chiffres': '{n}/{max} cifras',
  'acces.valider': 'Validar',
  'acces.oublier': 'Olvidar mi UID',
  'acces.recherche': 'Buscando tu alianza…',
  'acces.sans-uid':
    'Añade tu UID de jugador para ver los datos de tu alianza. Por defecto, el sitio no abre ninguna alianza.',
  'acces.invalide': 'El UID guardado («{uid}») no tiene {n} cifras: corrígelo.',
  'acces.introuvable':
    'El UID {uid} no aparece en ningún registro publicado (donaciones o VS). Compruébalo — o, si es correcto, tu alianza aún no tiene un bot que publique.',
  'acces.ou-lire-uid':
    'Tu UID se ve en el juego en tu perfil (icono de copiar junto al ID). Se guarda solo en este navegador.',
  'acces.langue-auto':
    'El idioma del sitio sigue la bandera de tu jugador; el menú de idioma, arriba, permite elegir otro.',
  'acces.carte-quoi': 'Tu UID de jugador: es lo que abre tu alianza en el sitio.',
  'acces.alliance-ouverte': 'Alianza abierta: {alliance} · {rang}.',
  'acces.memorise-ici': 'Guardado solo en este navegador.',
  'acces.mdp-label': 'Contraseña de administración',
  'acces.mdp': 'Contraseña',
  'acces.verification': 'Comprobando…',
  'acces.deverrouiller': 'Desbloquear',
  'acces.ton-rang': 'Tu rango en {alliance}: {rang}.',
  'acces.ton-alliance': 'tu alianza',
  'acces.aucun-uid': 'No hay ningún UID de jugador guardado.',
  'acces.admin-titre': 'Administración',
  'acces.admin-quoi': 'Esta página está reservada a los R4 y R5 de la alianza.',
  'acces.reserve-titre': '🔒 Solo administración',
  'acces.reserve': 'Reservado a los R4 y R5 de la alianza: {quoi}.',
  'acces.rang-inconnu':
    'El rango se lee en las donaciones publicadas por la aplicación: aparecerá en la próxima sincronización.',
  'acces.rang-inconnu-court': 'rango desconocido',
  'acces.derogation-possible': 'Un R4 o R5 puede darte acceso desde los Ajustes (excepción).',
  'acces.ou-mdp': 'O, con la contraseña de administración:',
  'acces.super': 'superusuario · todas las alianzas',
  'acces.aucune-alliance': 'ninguna alianza',
  'acces.badge-mdp': 'Administración desbloqueada por contraseña ({email}).',
  'acces.badge-admin': 'Administración abierta: R4/R5 de la alianza.',
  'acces.badge-lecture': 'Solo lectura: la administración está reservada a R4 y R5.',
  'acces.derogation': 'excepción',
  'acces.verrouiller': 'bloquear',
  'acces.verrouiller-titre': 'Volver a solo lectura (se pedirá de nuevo la contraseña).',
  'acces.derog-refus':
    'Rechazado por las reglas de Firestore: solo los R4/R5 de la alianza (o la contraseña) gestionan esta lista. Si eres R4/R5, puede que las reglas aún no estén desplegadas.',
  'acces.echec-enregistrement': 'Error al guardar ({code}).',
  'admin.quoi-reglages': 'los ajustes',
  'admin.quoi-eligibilite': 'la elegibilidad de los miembros',
  'admin.quoi-parametrage': 'la configuración de los trenes',

  'commun.total': 'Total',

  'commun.trier-par': 'Ordenar por',

  'commun.tri-croissant': 'Ascendente',

  'commun.tri-decroissant': 'Descendente',

  'commun.en-savoir-plus': 'Más información',

  'contexte.sem': "Sem. {n}",

  'contexte.titre': "Tu selección",

  'contexte.termine': "Listo",

  'vs.part-alliance': "Parte de la alianza",

  'vs.ecart-premier': "Diferencia con el n.º 1",

  'vs.avance-de': "Ventaja de {nom}",

  'vs.total-du-jour': "Total del día",

  'vs.pouls': "Pulso de la semana",

  'vs.rechercher': "Buscar un jugador",

  'vs.aucun-resultat': "Ningún jugador coincide con «{q}».",

  'vs.glisser': "Desliza la tarjeta para cambiar de día",
  'commun.alliance': 'Alianza',
  'commun.jour-n': 'día {n}',
  'commun.onglet': 'Pestaña',
  'commun.sous-onglet': 'Subpestaña',
  'commun.n-membres': '{n} miembro(s)',
  'commun.aucun-membre': 'Ningún miembro en este documento',
  'commun.aucun-membre-quoi': 'El documento existe pero no tiene ningún miembro.',
  'commun.heure-absente': 'hora del registro ausente',
  'commun.publie-par': 'publicado por {qui}',
  'commun.le': 'el {date}',
  'commun.rien-publie': 'Aún no hay datos publicados',
  'commun.collection-vide':
    'La colección `{collection}` responde y está vacía: aún no se ha publicado nada.\nEn la aplicación, desliza la lista hacia abajo para actualizar. Nada está roto en el sitio.',
  'commun.collection-refusee':
    'Las reglas de Firestore rechazan la lectura de `{collection}` (permission-denied): las reglas de esta colección aún no están desplegadas, así que no se ha podido publicar nada.\nNada está roto en el sitio.',
  'col.rang': 'Rango',
  'col.joueur': 'Jugador',
  'col.nom': 'Nombre',
  'col.royaume': 'Servidor',
  'col.score': 'Puntos',

  'unite.mille': 'K',
  'unite.million': 'M',
  'unite.milliard': 'MM',
  'duree.secondes': '{n} s',
  'duree.minutes': '{n} min',
  'duree.heures': '{h} h',
  'duree.heures-minutes': '{h} h {m}',
  'duree.jours-heures': '{j} d {h} h',
  'age.jamais': 'nunca',
  'age.instant': 'ahora mismo',
  'age.il-y-a': 'hace {duree}',

  'flux.lecture-impossible': 'Lectura imposible',
  'flux.echec-inattendu': 'Fallo inesperado de la fuente de datos.',
  'flux.vide-titre': 'Base conectada, sin datos',
  'flux.vide-quoi':
    'El proyecto Firestore responde — simplemente no tiene nada que mostrar aquí: el bot aún no ha escrito.\nNada está roto en el sitio.',

  'copier.lignes': 'fila(s)',
  'copier.label': 'Copiar la tabla mostrada',
  'copier.rien': 'Nada que copiar: la tabla está vacía.',
  'copier.titre':
    'Copiar {n} {nom} al portapapeles, en TSV — exactamente lo que está en pantalla, con filtro y orden.',
  'copier.ok': '{n} {nom} copiada(s) al portapapeles.',
  'copier.refus': 'El navegador ha rechazado el acceso al portapapeles — no se ha copiado nada.',

  'ligue.ligue': 'Liga',
  'ligue.libelle': 'S{l} – Semana {s}',
  'ligue.inconnue': '(semana desconocida)',
  'ligue.dates': '{du} al {au}',
  'ligue.semaine-n': 'Semana {n}',
  'ligue.semaine-de-la-ligue': 'Semana de la liga',
  'ligue.en-cours': 'semana en curso',
  'ligue.aucun-releve': 'Ningún registro para {semaine}',
  'ligue.pas-commencee': 'Esta semana aún no ha empezado.',
  'ligue.rien-publie':
    'No se ha publicado nada para esta semana. Las semanas en gris están vacías, las demás tienen un registro.',

  'alliance.ton-alliance': 'Tu alianza:',
  'alliance.seule': 'única alianza publicada en `{collection}`, nada más que elegir',
  'alliance.publiee-dans': 'Alianza publicada en {collection}',
  'alliance.n-semaines': '{n} semana(s)',
  'alliance.plusieurs-vs':
    '{n} alianzas publican en `vs` — esta elección filtra las semanas propuestas y toda la vista. Se guarda en este navegador.',
  'alliance.plusieurs-suivie':
    '{n} alianzas publican en `{collection}` — esta elección se guarda en este navegador y vale para las tres páginas.',

  'vs.quoi':
    'La semana del duelo: cada día, el cara a cara de las dos alianzas y la clasificación de los jugadores. Solo lectura — el sitio no escribe nada y ninguna puntuación se envía al chat del juego.',
  'vs.chargement': 'Cargando las semanas publicadas...',
  'vs.aucune-semaine': 'Ninguna semana publicada',
  'vs.collection-vide':
    'La colección `vs` responde y está vacía: aún no se ha publicado ninguna semana de duelo.\nEn la aplicación, desliza la lista hacia abajo para actualizar. Nada está roto en el sitio.',
  'vs.total-semaine': 'total de la semana',
  'vs.horodatage-absent': 'hora del registro ausente',
  'vs.releve-instant': 'registrado {heure}, ahora mismo',
  'vs.releve-il-y-a': 'registrado {heure}, hace {duree}',
  'vs.tous': 'Todos',
  'vs.royaume': 'servidor {n}',
  'vs.publie-le': 'publicado {date}',
  'vs.date-absente': 'fecha de publicación ausente',
  'vs.lignes-vertes': 'Las filas de {nom} [{tag}] están marcadas en verde.',
  'vs.sans-nom': '(sin nombre)',
  'vs.sans-alliance-id':
    'El documento no tiene allianceId: imposible saber cuál de las dos alianzas es la tuya. Ninguna fila está marcada en verde y el filtro se queda en «Todos».',
  'vs.jour-du-duel': 'Día del duelo',
  'vs.aucun-score': 'ninguna puntuación registrada',
  'vs.n-joueurs': '{n} jugador(es)',
  'vs.aucun-score-pour': 'Ninguna puntuación para el {jour}',
  'vs.scores-zero':
    'El registro existe y tiene {n} jugador(es), pero todas las puntuaciones valen cero: así responde el juego para un día que no se ha jugado.\nNo es un error de lectura.',
  'vs.aucun-joueur-de': 'Ningún jugador de {nom} en este registro',
  'vs.bascule-tous': 'El registro tiene {n} jugador(es) — cambia a «Todos» para verlos.',
  'vs.filtre': 'Filtro {nom} · {n} jugador(es) de {total}',
  'vs.total-du-jeu':
    'clasificación semanal publicada por el juego — también cuenta los días que no se han registrado',
  'vs.total-calcule':
    'total calculado aquí: suma de los {n} día(s) registrado(s). La clasificación semanal del juego aún no está en este documento.',
  'vs.cumul-vide': 'Total vacío',
  'vs.cumul-vide-quoi':
    'No se ha registrado ningún día de esta semana y el documento no tiene clasificación semanal: no hay nada que sumar.\nNo es un error de carga.',
  'vs.aucun-releve-pour': 'Ningún registro para el {jour}',
  'vs.jour-absent':
    'Este día no está en el documento de la semana: la aplicación nunca lo captó, o lo captó después de publicar.\nLos demás días siguen visibles — no se ha borrado nada, y volver a publicar la semana lo hará aparecer.',
  'vs.jours-releves': '{n} de {max} día(s) registrado(s)',
  'vs.classement-publie': 'clasificación semanal publicada',
  'vs.pas-de-classement': 'sin clasificación semanal',
  'vs.lecture-seule': 'solo lectura: la semana la publica la aplicación',

  'dons.quoi': 'Las donaciones de cada miembro, de lunes a domingo, y el total de la semana.',
  'dons.chargement': 'Cargando las semanas de donaciones...',
  'dons.total-semaine': 'Total de la semana',
  'dons.ont-donne': '{n} de {total} miembro(s) han donado',
  'dons.jours-manquants': 'Ningún registro para {jours}: el total de la semana sí cuenta esos días.',

  'puissance.quoi':
    'El poder de los miembros, semana a semana, y la evolución del poder de héroes desde el final de la liga anterior.',
  'puissance.chargement': 'Cargando el poder de los miembros...',
  'puissance.pas-de-ligue': 'Sin liga',
  'puissance.choisis-ligue': 'Elige una semana de una liga.',
  'puissance.heros': 'Poder de héroes',
  'puissance.armee': 'Ejército',
  'puissance.totale': 'Total',
  'puissance.totale-titre': 'Campo `power` — SUPUESTO poder total (≠ héroes + ejército)',
  'puissance.niveau': 'Nivel',
  'puissance.evolution': 'Evolución del poder de héroes',
  'puissance.evolution-depuis': 'Evolución desde {semaine}, la última semana de la liga anterior.',
  'puissance.evolution-sans':
    'Evolución: ningún registro en {semaine}, la última semana de la liga anterior. La columna queda vacía.',
  'puissance.pas-de-reference': 'sin registro de referencia',

  'train.quoi':
    'La gestión de la alianza liga a liga: objetivos VS, donaciones y poder. Los datos introducidos quedan como borrador en este navegador hasta el botón «Guardar», que los escribe en Firestore.',
  'train.collections': 'vs, donaciones y poder',
  'train.aucune-alliance': 'Ninguna alianza publicada',
  'train.aucune-alliance-quoi':
    'Ni `vs`, ni `dons`, ni `puissance` tienen aún un documento. En la aplicación, desliza la lista hacia abajo para actualizar.',
  'train.verrou': '🔒 Reservado a los R4/R5 de la alianza (o a una excepción).',
  'train.ligue-enregistree': 'Liga S{l} guardada.',
  'train.lecture-version': 'Leyendo la versión guardada…',
  'train.enregistrement': 'Guardando…',
  'train.non-enregistre': 'Cambios sin guardar (conservados en este navegador).',
  'train.enregistre-il-y-a': 'Guardado hace {duree}.',
  'train.rien-enregistre': 'Nada guardado para esta liga.',
  'train.enregistrer': 'Guardar',
  'train.enregistrer-titre': 'Escribe el expediente de la liga en Firestore, en una sola escritura.',
  'train.annuler': 'Descartar los cambios',
  'train.personnalisation': 'Personalización',
  'train.objectif': 'Objetivo',
  'train.pas-un-nombre': '«{texte}» no es un número.',
  'train.eco-facultatif': 'Economía de la semana (opcional)',
  'train.eco': 'Economía de la semana',
  'train.aucun-plafond': 'sin tope',
  'train.sans-plafond': 'Sin tope: el total de la semana no está limitado.',
  'train.plafond': 'El total de cada jugador está limitado a {n}.',
  'train.explication':
    'Un día en Eco limita cada puntuación del día a {eco}, un día en Push añade un 10 %. La casilla junto a una puntuación es la excepción: marcada, una puntuación por debajo del objetivo del día (pestaña Objetivo) sube al objetivo; una puntuación por encima se mantiene. Esta tabla es la que lee la asignación de trenes.',
  'train.sans-alliance-id':
    'El documento {doc} no tiene allianceId: imposible saber qué jugadores son los tuyos.',
  'train.aucun-membre-semaine': 'Ningún miembro esta semana',
  'train.aucun-joueur-alliance': 'El documento no tiene ningún jugador de la alianza.',
  'train.mode-du': 'Modo del {jour}',
  'train.sans-objectif': 'sin objetivo',
  'train.obj': 'obj. {n}',
  'train.jour-non-releve': 'día no registrado',
  'train.score-brut': 'puntuación bruta {n}',
  'train.atteint': 'objetivo alcanzado',
  'train.manque': 'objetivo no alcanzado',
  'train.derog-sans-releve': 'Día no registrado: nada que exceptuar por ahora.',
  'train.derog-sans-objectif': 'Sin objetivo ese día: nada que exceptuar.',
  'train.derog': 'Excepción: contar al menos el objetivo mínimo del día',
  'train.derog-label': 'Excepción {nom} {jour}',
  'train.avant-plafond': '{n} antes del tope de la semana',
  'train.plafonne': 'limitado',
  'train.a-l-objectif': '{ok} de {n} en el objetivo',
  'train.objectif-titre': 'Objetivo mínimo por día',
  'train.objectif-quoi':
    'La puntuación que un jugador debe alcanzar cada día. Vale para todas las semanas de la alianza, de lunes a sábado. Un jugador por debajo del objetivo un solo día de la liga sale de los trenes (salvo excepción). Casilla vacía = sin objetivo ese día.',
  'train.objectif-du': 'Objetivo del {jour}',
  'train.aucun': 'ninguno',
  'mode.normal': 'Normal',
  'mode.eco': 'Eco',
  'mode.push': 'Push (+10 %)',

  'flotte.attribution': 'Asignación de trenes',
  'flotte.membres': 'Miembros',
  'flotte.parametrage': 'Configuración',
  'flotte.entete': 'Flota de la liga S{suivante}, rangos leídos en las clasificaciones de la liga S{ligue}.',
  'flotte.jour': 'Día',
  'flotte.horaire-n': 'Horario {n}',
  'flotte.designe-jeu': 'designado en el juego',
  'flotte.rang-a-saisir': 'rango por introducir',
  'flotte.personne': 'nadie ({n} clasificado(s))',
  'flotte.planning-copie': 'Planificación copiada: {n} de {max} carácter(es).',
  'flotte.aucune-case': 'Ninguna casilla configurada',
  'flotte.aucune-case-quoi':
    'Abre «Configuración» para elegir, día a día, qué clasificación de la liga S{ligue} designa al Conductor y al VIP de cada tren.',
  'flotte.classements': 'Clasificaciones de la liga S{ligue}: {liste} jugador(es). Empates resueltos por nombre.',
  'flotte.copier-planning-label': 'Copiar la planificación de la semana {n} como texto',
  'flotte.copier-planning': 'Copiar la planificación de la semana como texto ({max} caracteres como máximo)',
  'flotte.n-joueurs': '{n} jugador(es) en la flota',
  'role.c': 'Conductor',
  'role.v': 'VIP',
  'type.dons': 'Donaciones',
  'type.jeu': 'Juego',

  't1.report': 'Resumen del T1 guardado para la liga S{ligue}. Se importa desde la página',
  't1.onglet': ', pestaña T1.',
  't1.dernier-import': 'Última importación hace {duree}.',
  't1.aucun-membre': 'Ningún miembro conocido',
  't1.aucun-membre-quoi':
    'Ningún registro de poder ni de VS nombra a los miembros de la alianza: la plantilla estaría vacía.',
  't1.lecture': 'Leyendo el T1 guardado…',
  't1.renseignes': '{n} de {total} T1 rellenado(s)',
}
