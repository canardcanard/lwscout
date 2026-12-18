import type { Cle } from './fr'

export const de: Record<Cle, string> = {
  'page.bot': 'Bot-Status',
  'page.joueurs': 'Spieler',
  'page.boucliers': 'Schilde',
  'page.chasse': 'Jagd',
  'page.taches': 'Geheimaufträge',
  'page.vs': 'VS',
  'page.dons': 'Spenden',
  'page.puissance': 'Stärke',
  'page.train': 'Zug',
  'page.reglages': 'Einstellungen',

  'app.reglages-titre': 'Einstellungen — Datenquelle, UID, Identifizierung.',
  'app.live-titre': 'Echte Daten, live aus Firestore gelesen.',
  'app.pages': 'Seiten',
  'bot.lecture': 'Bot-Status — wird geladen.',
  'bot.aucun': 'Bot-Status — kein Bot gemeldet: niemand kann eine Aufgabe übernehmen.',
  'bot.muets':
    'Bot-Status — keiner der {n} Bot(s) hat sich seit {min} Min. gemeldet. Keine Nachricht; das beweist nicht, dass sie gestoppt sind.',
  'bot.tous': 'Bot-Status — {v} von {n} Bot(s) aktiv. Alles in Ordnung.',
  'bot.certains': 'Bot-Status — nur {v} von {n} Bot(s) aktiv.',

  'langue.titre': 'Sprache',
  'langue.auto': 'Automatisch (Flagge des Spielers)',
  'langue.auto-court': 'Auto',
  'langue.origine-drapeau': 'Sprache nach der Flagge deines Spielers gewählt ({drapeau}).',
  'langue.origine-navigateur':
    'Sprache deines Browsers: die Flagge deines Spielers ist unbekannt, oder ihre Sprache wird nicht angeboten.',
  'langue.origine-manuel': 'Sprache von Hand gewählt. „Automatisch“ kehrt zur Flagge des Spielers zurück.',
  'langue.origine-defaut': 'Englisch als Standard: weder Flagge noch Browser ergeben eine angebotene Sprache.',

  'acces.titre': 'Zugang zu deiner Allianz',
  'acces.quoi': 'Die Seite zeigt die Daten einer einzigen Allianz: deiner, gefunden über deine Spieler-UID.',
  'acces.ton-uid': 'Deine Spieler-UID',
  'acces.ton-uid-court': 'Deine UID',
  'acces.n-chiffres': '{n} Ziffern',
  'acces.compte-chiffres': '{n}/{max} Ziffern',
  'acces.valider': 'Bestätigen',
  'acces.oublier': 'Meine UID vergessen',
  'acces.recherche': 'Deine Allianz wird gesucht…',
  'acces.sans-uid':
    'Gib deine Spieler-UID ein, um die Daten deiner Allianz zu sehen. Standardmäßig öffnet die Seite keine Allianz.',
  'acces.invalide': 'Die gespeicherte UID („{uid}“) hat nicht {n} Ziffern: bitte korrigieren.',
  'acces.introuvable':
    'Die UID {uid} steht in keinem veröffentlichten Datensatz (Spenden oder VS). Prüfe sie — oder, falls sie stimmt, hat deine Allianz noch keinen Bot, der veröffentlicht.',
  'acces.ou-lire-uid':
    'Deine UID steht im Spiel in deinem Profil (Kopiersymbol neben der ID). Sie wird nur in diesem Browser gespeichert.',
  'acces.langue-auto':
    'Die Sprache der Seite folgt der Flagge deines Spielers; über das Sprachmenü oben kannst du eine andere wählen.',
  'acces.carte-quoi': 'Deine Spieler-UID: sie öffnet deine Allianz auf der Seite.',
  'acces.alliance-ouverte': 'Geöffnete Allianz: {alliance} · {rang}.',
  'acces.memorise-ici': 'Nur in diesem Browser gespeichert.',
  'acces.mdp-label': 'Administrationspasswort',
  'acces.mdp': 'Passwort',
  'acces.verification': 'Wird geprüft…',
  'acces.deverrouiller': 'Entsperren',
  'acces.ton-rang': 'Dein Rang in {alliance}: {rang}.',
  'acces.ton-alliance': 'deiner Allianz',
  'acces.aucun-uid': 'Keine Spieler-UID gespeichert.',
  'acces.admin-titre': 'Administration',
  'acces.admin-quoi': 'Diese Seite ist R4 und R5 der Allianz vorbehalten.',
  'acces.reserve-titre': '🔒 Nur für die Administration',
  'acces.reserve': 'R4 und R5 der Allianz vorbehalten: {quoi}.',
  'acces.rang-inconnu':
    'Der Rang wird aus den von der App veröffentlichten Spenden gelesen: er erscheint bei der nächsten Synchronisierung.',
  'acces.rang-inconnu-court': 'Rang unbekannt',
  'acces.derogation-possible': 'Ein R4 oder R5 kann dir den Zugang in den Einstellungen freigeben (Ausnahme).',
  'acces.ou-mdp': 'Oder mit dem Administrationspasswort:',
  'acces.super': 'Superuser · alle Allianzen',
  'acces.aucune-alliance': 'keine Allianz',
  'acces.badge-mdp': 'Administration per Passwort entsperrt ({email}).',
  'acces.badge-admin': 'Administration offen: R4/R5 der Allianz.',
  'acces.badge-lecture': 'Nur Lesen: die Administration ist R4 und R5 vorbehalten.',
  'acces.derogation': 'Ausnahme',
  'acces.verrouiller': 'sperren',
  'acces.verrouiller-titre': 'Zurück zu Nur-Lesen (das Passwort wird erneut abgefragt).',
  'acces.derog-refus':
    'Von den Firestore-Regeln abgelehnt: nur die R4/R5 der Allianz (oder das Passwort) verwalten diese Liste. Wenn du R4/R5 bist, sind die Regeln vielleicht noch nicht bereitgestellt.',
  'acces.echec-enregistrement': 'Speichern fehlgeschlagen ({code}).',
  'admin.quoi-reglages': 'die Einstellungen',
  'admin.quoi-eligibilite': 'die Berechtigung der Mitglieder',
  'admin.quoi-parametrage': 'die Zugeinrichtung',

  'commun.total': 'Gesamt',

  'commun.trier-par': 'Sortieren nach',

  'commun.tri-croissant': 'Aufsteigend',

  'commun.tri-decroissant': 'Absteigend',

  'commun.en-savoir-plus': 'Mehr erfahren',

  'contexte.sem': "Wo. {n}",

  'contexte.titre': "Deine Auswahl",

  'contexte.termine': "Fertig",

  'vs.part-alliance': "Anteil der Allianz",

  'vs.ecart-premier': "Abstand zu Nr. 1",

  'vs.avance-de': "Vorsprung von {nom}",

  'vs.total-du-jour': "Tagessumme",

  'vs.pouls': "Woche im Überblick",

  'vs.rechercher': "Spieler suchen",

  'vs.aucun-resultat': "Kein Spieler passt zu „{q}“.",

  'vs.glisser': "Karte wischen, um den Tag zu wechseln",
  'commun.alliance': 'Allianz',
  'commun.jour-n': 'Tag {n}',
  'commun.onglet': 'Reiter',
  'commun.sous-onglet': 'Unterreiter',
  'commun.n-membres': '{n} Mitglied(er)',
  'commun.aucun-membre': 'Kein Mitglied in diesem Dokument',
  'commun.aucun-membre-quoi': 'Das Dokument existiert, enthält aber kein Mitglied.',
  'commun.heure-absente': 'Erfassungszeit fehlt',
  'commun.publie-par': 'veröffentlicht von {qui}',
  'commun.le': 'am {date}',
  'commun.rien-publie': 'Noch keine Daten veröffentlicht',
  'commun.collection-vide':
    'Die Sammlung `{collection}` antwortet und ist leer: es wurde noch nichts veröffentlicht.\nZiehe in der App die Liste nach unten, um zu aktualisieren. Auf der Seite ist nichts kaputt.',
  'commun.collection-refusee':
    'Das Lesen von `{collection}` wird von den Firestore-Regeln abgelehnt (permission-denied): die Regeln dieser Sammlung sind noch nicht bereitgestellt, daher konnte nichts veröffentlicht werden.\nAuf der Seite ist nichts kaputt.',
  'col.rang': 'Rang',
  'col.joueur': 'Spieler',
  'col.nom': 'Name',
  'col.royaume': 'Server',
  'col.score': 'Punkte',

  'unite.mille': 'Tsd.',
  'unite.million': 'Mio.',
  'unite.milliard': 'Mrd.',
  'duree.secondes': '{n} s',
  'duree.minutes': '{n} Min.',
  'duree.heures': '{h} Std.',
  'duree.heures-minutes': '{h} Std. {m}',
  'duree.jours-heures': '{j} T. {h} Std.',
  'age.jamais': 'nie',
  'age.instant': 'gerade eben',
  'age.il-y-a': 'vor {duree}',

  'flux.lecture-impossible': 'Lesen nicht möglich',
  'flux.echec-inattendu': 'Unerwarteter Fehler der Datenquelle.',
  'flux.vide-titre': 'Datenbank verbunden, keine Daten',
  'flux.vide-quoi':
    'Das Firestore-Projekt antwortet — es hat hier einfach nichts anzuzeigen: der Bot hat noch nichts geschrieben.\nAuf der Seite ist nichts kaputt.',

  'copier.lignes': 'Zeile(n)',
  'copier.label': 'Angezeigte Tabelle kopieren',
  'copier.rien': 'Nichts zu kopieren: die Tabelle ist leer.',
  'copier.titre':
    '{n} {nom} als TSV in die Zwischenablage kopieren — genau das, was angezeigt wird, inklusive Filter und Sortierung.',
  'copier.ok': '{n} {nom} in die Zwischenablage kopiert.',
  'copier.refus': 'Der Browser hat den Zugriff auf die Zwischenablage verweigert — nichts wurde kopiert.',

  'ligue.ligue': 'Liga',
  'ligue.libelle': 'S{l} – Woche {s}',
  'ligue.inconnue': '(unbekannte Woche)',
  'ligue.dates': '{du} bis {au}',
  'ligue.semaine-n': 'Woche {n}',
  'ligue.semaine-de-la-ligue': 'Woche der Liga',
  'ligue.en-cours': 'aktuelle Woche',
  'ligue.aucun-releve': 'Keine Erfassung für {semaine}',
  'ligue.pas-commencee': 'Diese Woche hat noch nicht begonnen.',
  'ligue.rien-publie':
    'Für diese Woche wurde nichts veröffentlicht. Ausgegraute Wochen sind leer, die anderen haben eine Erfassung.',

  'alliance.ton-alliance': 'Deine Allianz:',
  'alliance.seule': 'einzige in `{collection}` veröffentlichte Allianz, sonst nichts zu wählen',
  'alliance.publiee-dans': 'In {collection} veröffentlichte Allianz',
  'alliance.n-semaines': '{n} Woche(n)',
  'alliance.plusieurs-vs':
    '{n} Allianzen veröffentlichen in `vs` — diese Wahl filtert die angebotenen Wochen und die ganze Anzeige. Sie wird in diesem Browser gespeichert.',
  'alliance.plusieurs-suivie':
    '{n} Allianzen veröffentlichen in `{collection}` — diese Wahl wird in diesem Browser gespeichert und gilt für alle drei Seiten.',

  'vs.quoi':
    'Die Duellwoche: jeden Tag das Kopf-an-Kopf der beiden Allianzen und die Spielerrangliste. Nur Lesen — die Seite schreibt nichts, und keine Punktzahl geht in den Spielchat.',
  'vs.chargement': 'Veröffentlichte Wochen werden geladen...',
  'vs.aucune-semaine': 'Keine Woche veröffentlicht',
  'vs.collection-vide':
    'Die Sammlung `vs` antwortet und ist leer: es wurde noch keine Duellwoche veröffentlicht.\nZiehe in der App die Liste nach unten, um zu aktualisieren. Auf der Seite ist nichts kaputt.',
  'vs.total-semaine': 'Wochensumme',
  'vs.horodatage-absent': 'Erfassungszeit fehlt',
  'vs.releve-instant': 'erfasst {heure}, gerade eben',
  'vs.releve-il-y-a': 'erfasst {heure}, vor {duree}',
  'vs.tous': 'Alle',
  'vs.royaume': 'Server {n}',
  'vs.publie-le': 'veröffentlicht {date}',
  'vs.date-absente': 'Veröffentlichungsdatum fehlt',
  'vs.lignes-vertes': 'Die Zeilen von {nom} [{tag}] sind grün markiert.',
  'vs.sans-nom': '(ohne Namen)',
  'vs.sans-alliance-id':
    'Das Dokument hat keine allianceId: unmöglich zu wissen, welche der beiden Allianzen deine ist. Keine Zeile wird grün markiert, und der Filter bleibt auf „Alle“.',
  'vs.jour-du-duel': 'Duelltag',
  'vs.aucun-score': 'keine Punktzahl erfasst',
  'vs.n-joueurs': '{n} Spieler',
  'vs.aucun-score-pour': 'Keine Punktzahl für {jour}',
  'vs.scores-zero':
    'Die Erfassung existiert und enthält {n} Spieler, aber alle Punktzahlen sind null: so antwortet das Spiel für einen Tag, der nicht gespielt wurde.\nDas ist kein Lesefehler.',
  'vs.aucun-joueur-de': 'Kein Spieler von {nom} in dieser Erfassung',
  'vs.bascule-tous': 'Die Erfassung enthält {n} Spieler — wechsle zu „Alle“, um sie zu sehen.',
  'vs.filtre': 'Filter {nom} · {n} von {total} Spielern',
  'vs.total-du-jeu':
    'vom Spiel veröffentlichte Wochenrangliste — sie zählt auch Tage, die nicht erfasst wurden',
  'vs.total-calcule':
    'hier berechnete Summe: Summe der {n} erfassten Tag(e). Die Wochenrangliste des Spiels ist noch nicht in diesem Dokument.',
  'vs.cumul-vide': 'Leere Summe',
  'vs.cumul-vide-quoi':
    'Kein Tag dieser Woche wurde erfasst, und das Dokument hat keine Wochenrangliste: es gibt nichts zu summieren.\nDas ist kein Ladefehler.',
  'vs.aucun-releve-pour': 'Keine Erfassung für {jour}',
  'vs.jour-absent':
    'Dieser Tag ist nicht im Wochendokument: die App hat ihn nie erfasst, oder erst nach der Veröffentlichung.\nDie anderen Tage bleiben sichtbar — nichts wurde gelöscht, und eine erneute Veröffentlichung der Woche lässt ihn erscheinen.',
  'vs.jours-releves': '{n} von {max} Tag(en) erfasst',
  'vs.classement-publie': 'Wochenrangliste veröffentlicht',
  'vs.pas-de-classement': 'keine Wochenrangliste',
  'vs.lecture-seule': 'nur Lesen: die Woche wird von der App veröffentlicht',

  'dons.quoi': 'Die Spenden jedes Mitglieds, von Montag bis Sonntag, und die Wochensumme.',
  'dons.chargement': 'Spendenwochen werden geladen...',
  'dons.total-semaine': 'Wochensumme',
  'dons.ont-donne': '{n} von {total} Mitglied(ern) haben gespendet',
  'dons.jours-manquants': 'Keine Erfassung für {jours}: die Wochensumme zählt diese Tage trotzdem.',

  'puissance.quoi':
    'Die Stärke der Mitglieder, Woche für Woche, und die Entwicklung der Heldenstärke seit dem Ende der vorherigen Liga.',
  'puissance.chargement': 'Stärke der Mitglieder wird geladen...',
  'puissance.pas-de-ligue': 'Keine Liga',
  'puissance.choisis-ligue': 'Wähle eine Woche einer Liga.',
  'puissance.heros': 'Heldenstärke',
  'puissance.armee': 'Armee',
  'puissance.totale': 'Gesamt',
  'puissance.totale-titre': 'Feld `power` — VERMUTLICH Gesamtstärke (≠ Helden + Armee)',
  'puissance.niveau': 'Stufe',
  'puissance.evolution': 'Entwicklung Heldenstärke',
  'puissance.evolution-depuis': 'Entwicklung seit {semaine}, der letzten Woche der vorherigen Liga.',
  'puissance.evolution-sans':
    'Entwicklung: keine Erfassung in {semaine}, der letzten Woche der vorherigen Liga. Die Spalte bleibt leer.',
  'puissance.pas-de-reference': 'keine Referenzerfassung',

  'train.quoi':
    'Die Verwaltung der Allianz Liga für Liga: VS-Ziele, Spenden und Stärke. Eingaben bleiben ein Entwurf in diesem Browser, bis die Schaltfläche „Speichern“ sie in Firestore schreibt.',
  'train.collections': 'vs, Spenden und Stärke',
  'train.aucune-alliance': 'Keine Allianz veröffentlicht',
  'train.aucune-alliance-quoi':
    'Weder `vs` noch `dons` noch `puissance` enthalten bisher ein Dokument. Ziehe in der App die Liste nach unten, um zu aktualisieren.',
  'train.verrou': '🔒 R4/R5 der Allianz vorbehalten (oder einer Ausnahme).',
  'train.ligue-enregistree': 'Liga S{l} gespeichert.',
  'train.lecture-version': 'Gespeicherte Version wird gelesen…',
  'train.enregistrement': 'Wird gespeichert…',
  'train.non-enregistre': 'Nicht gespeicherte Änderungen (in diesem Browser behalten).',
  'train.enregistre-il-y-a': 'Vor {duree} gespeichert.',
  'train.rien-enregistre': 'Für diese Liga ist nichts gespeichert.',
  'train.enregistrer': 'Speichern',
  'train.enregistrer-titre': 'Schreibt die Ligadaten in einem einzigen Schreibvorgang in Firestore.',
  'train.annuler': 'Änderungen verwerfen',
  'train.personnalisation': 'Anpassung',
  'train.objectif': 'Ziel',
  'train.pas-un-nombre': '„{texte}“ ist keine Zahl.',
  'train.eco-facultatif': 'Wochensparmodus (optional)',
  'train.eco': 'Wochensparmodus',
  'train.aucun-plafond': 'keine Obergrenze',
  'train.sans-plafond': 'Keine Obergrenze: die Wochensumme ist nicht begrenzt.',
  'train.plafond': 'Die Summe jedes Spielers ist auf {n} begrenzt.',
  'train.explication':
    'Ein Eco-Tag begrenzt jede Tagespunktzahl auf {eco}, ein Push-Tag fügt 10 % hinzu. Das Kästchen neben einer Punktzahl ist die Ausnahme: angehakt wird eine Punktzahl unter dem Tagesziel (Reiter Ziel) auf das Ziel angehoben; eine Punktzahl darüber bleibt. Diese Tabelle liest die Zugzuteilung.',
  'train.sans-alliance-id':
    'Das Dokument {doc} hat keine allianceId: unmöglich zu wissen, welche Spieler deine sind.',
  'train.aucun-membre-semaine': 'Kein Mitglied in dieser Woche',
  'train.aucun-joueur-alliance': 'Das Dokument enthält keinen Spieler der Allianz.',
  'train.mode-du': 'Modus für {jour}',
  'train.sans-objectif': 'kein Ziel',
  'train.obj': 'Ziel {n}',
  'train.jour-non-releve': 'Tag nicht erfasst',
  'train.score-brut': 'Rohpunktzahl {n}',
  'train.atteint': 'Ziel erreicht',
  'train.manque': 'Ziel verfehlt',
  'train.derog-sans-releve': 'Tag nicht erfasst: vorerst keine Ausnahme möglich.',
  'train.derog-sans-objectif': 'Kein Ziel an diesem Tag: keine Ausnahme nötig.',
  'train.derog': 'Ausnahme: mindestens das Mindestziel des Tages zählen',
  'train.derog-label': 'Ausnahme {nom} {jour}',
  'train.avant-plafond': '{n} vor der Wochenobergrenze',
  'train.plafonne': 'begrenzt',
  'train.a-l-objectif': '{ok} von {n} am Ziel',
  'train.objectif-titre': 'Mindestziel pro Tag',
  'train.objectif-quoi':
    'Die Punktzahl, die ein Spieler jeden Tag erreichen muss. Sie gilt für alle Wochen der Allianz, von Montag bis Samstag. Ein Spieler, der an einem einzigen Tag der Liga unter dem Ziel liegt, fliegt aus den Zügen (außer bei Ausnahme). Leeres Feld = kein Ziel an diesem Tag.',
  'train.objectif-du': 'Ziel für {jour}',
  'train.aucun': 'keins',
  'mode.normal': 'Normal',
  'mode.eco': 'Eco',
  'mode.push': 'Push (+10 %)',

  'flotte.attribution': 'Zugzuteilung',
  'flotte.membres': 'Mitglieder',
  'flotte.parametrage': 'Einrichtung',
  'flotte.entete': 'Flotte der Liga S{suivante}, Ränge aus den Ranglisten der Liga S{ligue}.',
  'flotte.jour': 'Tag',
  'flotte.horaire-n': 'Zeitfenster {n}',
  'flotte.designe-jeu': 'im Spiel bestimmt',
  'flotte.rang-a-saisir': 'Rang eingeben',
  'flotte.personne': 'niemand ({n} platziert)',
  'flotte.planning-copie': 'Plan kopiert: {n} von {max} Zeichen.',
  'flotte.aucune-case': 'Kein Feld eingerichtet',
  'flotte.aucune-case-quoi':
    'Öffne „Einrichtung“, um Tag für Tag zu wählen, welche Rangliste der Liga S{ligue} den Zugführer und den VIP jedes Zuges bestimmt.',
  'flotte.classements': 'Ranglisten der Liga S{ligue}: {liste} Spieler. Gleichstand nach Namen entschieden.',
  'flotte.copier-planning-label': 'Plan der Woche {n} als Text kopieren',
  'flotte.copier-planning': 'Wochenplan als Text kopieren (höchstens {max} Zeichen)',
  'flotte.n-joueurs': '{n} Spieler in der Flotte',
  'role.c': 'Zugführer',
  'role.v': 'VIP',
  'type.dons': 'Spenden',
  'type.jeu': 'Spiel',

  't1.report': 'Übersicht des für Liga S{ligue} gespeicherten T1. Er wird importiert über die Seite',
  't1.onglet': ', Reiter T1.',
  't1.dernier-import': 'Letzter Import vor {duree}.',
  't1.aucun-membre': 'Kein bekanntes Mitglied',
  't1.aucun-membre-quoi':
    'Keine Stärke- oder VS-Erfassung nennt die Mitglieder der Allianz: die Vorlage wäre leer.',
  't1.lecture': 'Gespeicherter T1 wird gelesen…',
  't1.renseignes': '{n} von {total} T1 ausgefüllt',
}
