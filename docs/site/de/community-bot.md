---
title: Community-Bot
description: Karma, Moderation, Captcha und Link-Freigaben in der Gruppe
section: bots
order: 3
icon: users
bot: mn_manager_bot
avatar: /img/bots/ptb-mnchat.webp
---

Der Community-Bot betreut die MilitärNews-Diskussionsgruppe. Er schützt die Gruppe vor Spam, führt Statistik und Karma und gibt Admins Werkzeuge zur Moderation.

## Schutz der Gruppe

- **Captcha:** Neue Mitglieder lösen nach dem Beitritt ein Bild-Captcha und tippen vier richtige Symbole an. Danach prüfen Admins das Profil.
- **Link-Freigaben:** Nur Links von freigegebenen Domains sind erlaubt. Alle anderen werden automatisch gelöscht. Die Liste zeigt `/whitelist`.
- **Protokoll:** Beitritte, Austritte und Admin-Aktionen landen in einem eigenen Protokoll-Chat, samt der betroffenen Nachricht.

## Karma und Statistik

Für jedes Mitglied zählt der Bot Nachrichten, Wörter und Zeichen. **Karma** entsteht aus den Reaktionen anderer auf deine Nachrichten. Mit `/info` siehst du Karma, Nachrichtenzahl, Durchschnittswerte, Warnungen und Beitrittsdatum. Als Antwort auf eine Nachricht zeigt `/info` die Werte dieses Mitglieds.

## Befehle für alle

Sendest du einen Befehl als Antwort auf eine Nachricht, antwortet der Bot dem anderen Mitglied direkt.

| Befehl                | Antwort                                                     |
| --------------------- | ----------------------------------------------------------- |
| `/cmd`, `/start`      | Befehlsübersicht                                            |
| `/rules`              | Gruppenregeln                                               |
| `/whitelist`          | Erlaubte Link-Domains                                       |
| `/info`               | Karma und Statistik                                         |
| `/bingo`              | Spielstand des Bullshit-Bingos                              |
| `/maps`               | Aktuelle Karten zum russischen Angriffskrieg in der Ukraine |
| `/loss`               | Datenbanken mit Materialverlusten in der Ukraine            |
| `/donbas`, `/genozid` | Fakten gegen verbreitete Falschbehauptungen zum Donbas      |
| `/short`              | Abkürzungsverzeichnis                                       |
| `/peace`              | Übersicht russischer Kriege                                 |
| `/bias`               | Wie MilitärNews zur Neutralität steht                       |
| `/fact`               | Nur in der deutschen Gruppe                                 |

Dazu kommen Reaktionsbilder für wiederkehrende Diskussionsmuster wie Whataboutism oder schwache Argumente: `/sofa`, `/bot`, `/mimimi`, `/maul`, `/duden`, `/argu`, `/vs`, `/disso`, `/front`, `/deutsch`, `/wissen`, `/hominem`.

## Bullshit-Bingo

`/bingo` zeigt ein Spielfeld mit Schlagwörtern, die in Diskussionen immer wieder fallen, etwa „Wunderwaffe“ oder „Biolabor“. Fällt eine ganze Reihe davon, gewinnt die Gruppe eine Runde.

## Befehle für Admins

Befehle mit `*` brauchen eine Antwort auf eine Nachricht des Mitglieds **oder** seine Nutzer-ID als Argument.

| Befehl                                | Zweck                                                |
| ------------------------------------- | ---------------------------------------------------- |
| `/warn`\*, `/unwarn`\*                | Verwarnung erteilen oder zurücknehmen                |
| `/ban`\*                              | Mitglied sperren                                     |
| `/report`\*                           | Mitglied an [Tartaros](more-bots.md#tartaros) melden |
| `/whitelist_admin`                    | Link-Freigaben verwalten                             |
| `/add_whitelist`, `/remove_whitelist` | Domain freigeben oder entfernen                      |
| `/reset_bingo`                        | Bingo-Feld zurücksetzen                              |
| `/add_advertisement`                  | Werbeanzeige anlegen (wie im Posting-Bot)            |
| `/promo`, `/clear_promo`              | Einladungsaktion starten oder zurücksetzen           |

## Tipps für die Moderation

- Verweis auf `/rules`, statt die Regeln von Hand zu wiederholen.
- Verwarne mit `/warn` als Antwort auf die betroffene Nachricht. So bleibt im Protokoll nachvollziehbar, worum es ging.
- Steigere schrittweise: erst verwarnen, nach drei Verwarnungen einschränken oder sperren.

## Probleme lösen

| Problem                        | Lösung                                                                    |
| ------------------------------ | ------------------------------------------------------------------------- |
| Nachricht wurde gelöscht       | Sie enthielt wahrscheinlich einen Link, der nicht in `/whitelist` steht.  |
| Captcha geht nicht weiter      | Alle vier richtigen Symbole müssen gleichzeitig ausgewählt sein.          |
| `/warn` oder `/ban` tut nichts | Antwort auf das Mitglied oder Nutzer-ID nötig, und nur Admins dürfen das. |
