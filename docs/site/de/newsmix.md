---
title: Newsmix
description: Telegram-Kanäle finden, bewerten und einreichen
section: tools
order: 1
icon: newspaper
app: /newsmix
---

Newsmix hat zwei Seiten: Die **Feeds** in Telegram lesen rund um die Uhr Nachrichtenkanäle aus aller Welt mit, übersetzen jede Meldung ins Deutsche und sortieren sie nach Region. Die **Newsmix-App** auf dieser Seite ist das Verzeichnis dahinter: Hier findest du die Quellkanäle, siehst ihre Kennzahlen und schlägst neue vor.

## Die Feeds

Jede Region hat einen eigenen Telegram-Kanal, etwa [@newsmix_ukraine](https://t.me/newsmix_ukraine), [@newsmix_israel](https://t.me/newsmix_israel) oder [@newsmix_asien](https://t.me/newsmix_asien). Werbezeilen und Füllsel der Quellen sind schon entfernt. Die Feeds kannst du ohne Konto abonnieren.

## Kanäle suchen

1. Öffne [Newsmix](/newsmix).
2. Gib einen Namen, Benutzernamen oder ein Stichwort in die Suche ein.
3. Tippe auf einen Treffer, um seine Kanalseite zu öffnen.

Jeder Treffer zeigt Sprache, Region und, falls vorhanden, die politische Ausrichtung des Kanals.

## Die Kanalseite

Auf der Kanalseite siehst du:

- **Statistik:** Abonnenten, erfasste Beiträge, Bewertung und Reichweite,
- **Netzwerk:** welche Kanäle dieser Kanal zitiert und von welchen er zitiert wird,
- **Ähnliche Kanäle** aus derselben Region,
- Links zum Kanal in Telegram.

Mit dem Herz merkst du dir einen Kanal. Deine [Favoriten](/newsmix/favorites) werden in deinem Konto gespeichert und sind auf jedem Gerät da.

## Einen Kanal einreichen

1. Tippe in der Suche auf **New channel**.
2. Trage Name, Benutzername (bei öffentlichen Kanälen) oder Einladungslink (bei privaten Kanälen) und die Region ein.
3. Die Kanal-ID liest die Seite aus einem Nachrichtenlink wie `https://t.me/c/1234567890/123` aus.
4. Optional: Füge Muster hinzu, die Werbung oder wiederkehrende Footer aus den Meldungen entfernen.
5. Sende den Vorschlag ab.

> [!NOTE]
> Ein Admin prüft jeden Vorschlag, bevor der Kanal in der Liste erscheint. Deine Einreichungen siehst du unter **My submissions**.

## Netzwerk und Statistik

- Das [Zitat-Netzwerk](/newsmix/network) zeigt, welche Kanäle sich gegenseitig verlinken. Es entsteht aus den Links in den gesammelten Beiträgen.
- Die [Statistik](/newsmix/stats) zeigt die Entwicklung des deutschen Hauptkanals. Sie ist auch ohne Anmeldung erreichbar.

## So werden die Zahlen gemessen

### Zuverlässigkeit

Die Zuverlässigkeitsbewertung ist eine Einschätzung der Newsmix-Redaktion, keine Messung. Die Signale daneben werden automatisch gemessen:

- **Bestätigt:** Ein Beitrag gilt als bestätigt, wenn ein anderer verfolgter Kanal innerhalb von 12 Stunden eine Meldung mit weitgehend gleichem Wortlaut bringt. Das findet nur Treffer in derselben Sprache.
- **Eigene Beiträge:** der Anteil der neuesten Beiträge des Kanals, die keine Weiterleitungen sind.
- Bearbeitete oder gelöschte Beiträge werden nicht gemessen.

### Automatisches Profil

Kategorien, die Kennzeichnung als offiziell, Themen und Sprachen der Beiträge können automatisch aus den neuesten Beiträgen eines Kanals abgeleitet werden. Sie sind als automatisch markiert, bis die Redaktion sie festlegt.

### Faktentreue-Bewertung

Die Faktentreue-Bewertung ist eine automatische Einschätzung, wie verlässlich ein Kanal berichtet. Ein Sprachmodell liest eine Auswahl der neuesten Beiträge und vergibt eine Note von 1 bis 5:

| Note | Bedeutung            |
| ---- | -------------------- |
| 1    | Oft falsch           |
| 2    | Oft irreführend      |
| 3    | Gemischt             |
| 4    | Überwiegend sachlich |
| 5    | Durchweg sachlich    |

Zur Note gehören eine kurze Begründung, das Datum der Bewertung und das Modell, das sie erstellt hat. Sobald neue Beiträge eintreffen, wird der Kanal neu bewertet – die Note kann sich also ändern.

Was die Bewertung nicht ist:

- Sie ist **keine Einschätzung der Redaktion**. Die redaktionelle Zuverlässigkeit ist getrennt davon und bleibt eine Meinung der Newsmix-Redaktion.
- Sie beurteilt eine **Auswahl**, nicht jeden Beitrag, und ein Sprachmodell kann sich irren – besonders bei Satire, Meinungsstücken oder Zitaten, die es als Behauptungen liest.
- Sie sagt nichts darüber, ob ein Kanal offiziell ist oder wer ihn betreibt – die Offiziell-Kennzeichnung ist ein eigenes, geprüftes Feld.

### Interaktion

| Kennzahl                   | Bedeutung                                                                                                                                             |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ERR** (Reichweitenquote) | Durchschnittliche Aufrufe pro Beitrag im Verhältnis zu den Abonnenten des Kanals.                                                                     |
| **ERR24**                  | Dasselbe, aber nur mit den Aufrufen der ersten 24 Stunden eines Beitrags.                                                                             |
| **ER** (Interaktionsquote) | Reaktionen und Weiterleitungen im Verhältnis zu den Aufrufen: wie viele Leser etwas mit einem Beitrag gemacht haben. Kommentare werden nicht gezählt. |

Aufrufe, Reaktionen und Weiterleitungen werden 30 Tage lang einmal täglich von den Beiträgen des Kanals gelesen. Als Abonnenten zählt der Stand des Kanals am Tag des Beitrags. Der laufende Tag fehlt, weil seine Beiträge noch Aufrufe sammeln. Ranglisten enthalten nur Kanäle mit mindestens 1.000 Abonnenten und 5 Beiträgen im Zeitraum.

Die kleinen Abzeichen neben einer Kennzahl zeigen, wo der Kanal steht: **Top X %** ist sein Rang unter allen Kanälen, das Abzeichen mit der Sprechblase rangiert ihn unter den Kanälen derselben Sprache. Ein Tipp auf das Sprach-Abzeichen oben am Kanal listet alle Kanäle dieser Sprache auf, sortiert nach Abonnenten oder Zitierungen.

Das Diagramm **Erfasste Historie** zählt die gespeicherten Beiträge pro Monat, vom ersten erfassten Beitrag des Kanals bis zum letzten.

### Netzwerk

Eine Verbindung zählt Weiterleitungen und t.me-Erwähnungen von einem Kanal zu einem anderen. Einfluss gewichtet eine Verbindung danach, wie oft der verlinkende Kanal selbst verlinkt wird, und nach seiner Reichweite: Eine Erwähnung aus einem großen Kanal zählt mehr als dieselbe Erwähnung aus einem kleinen. Gemeinschaften fassen Kanäle zusammen, die sich viel häufiger gegenseitig verlinken als den Rest.
