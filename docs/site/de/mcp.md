---
title: MCP-Server
description: Karten, Diagramme, Newsmix, fwd und litfass direkt aus deinem KI-Assistenten
section: developers
order: 1
icon: plug
---

Der MCP-Server stellt die MilitärNews-Werkzeuge über das Model Context Protocol (MCP) bereit. Ein KI-Assistent wie Claude oder ein anderer MCP-Client kann damit eine Lagekarte zeichnen, ein Diagramm im Kanal-Stil erzeugen, Newsmix-Kanäle und ihre Kennzahlen nachschlagen, Links mit fwd kürzen und deine litfass-Anzeigen lesen, ohne dass du die Website öffnest.

## Wer ihn nutzen kann

| Stufe     | Zugang | Limits                                       |
| --------- | ------ | -------------------------------------------- |
| Gast, Pro | nein   | –                                            |
| Max       | ja     | 60 Werkzeugaufrufe und 10 Exporte pro Stunde |
| Redaktion | ja     | unbegrenzt                                   |
| Admin     | ja     | unbegrenzt                                   |

## Schnellstart

1. Melde dich auf der Seite an, mit einem aktiven Max-Pass oder als Redaktion.
2. Kopiere deinen Zugangs-Token (gültig 30 Tage): mit dem Button unten, oder öffne die Entwicklerwerkzeuge deines Browsers und kopiere den Wert des Cookies `mn-access`.

   <div data-mcp-token></div>

3. Trage den Server in deinem MCP-Client ein:

```json
{
	"mcpServers": {
		"militaernews": {
			"url": "https://militaernews.vercel.app/mcp",
			"headers": {
				"Authorization": "Bearer <mn-access-Wert>"
			}
		}
	}
}
```

4. Bitte deinen Assistenten zum Beispiel: „Zeichne eine Karte mit einem Marker bei Pokrowsk.“

> [!WARNING]
> Der `mn-access`-Wert ist so viel wert wie deine Anmeldung. Gib ihn nicht weiter und leg ihn nicht in öffentliche Repositories.

## Verbindung

Der Server spricht **Streamable HTTP mit JSON-RPC** (Protokollversion `2025-06-18`):

```text
POST https://militaernews.vercel.app/mcp
```

Es gibt zwei Wege zur Anmeldung:

- **Website-Pass (empfohlen):** `Authorization: Bearer <mn-access-Wert>`
- **Telegram-Mini-App-Daten** (nur für Telegram-Admins): `x-telegram-init-data: <initData>`

Ohne gültige Anmeldung antwortet der Server mit `401` und `WWW-Authenticate: Bearer`.

> [!NOTE]
> Unterstützt dein Client nur STDIO, setz einen kleinen HTTP-Proxy davor. Der Server selbst bietet nur HTTP an.

## Werkzeuge

### `geo_draw`

Zeichnet Marker, Kreise, Linien und Flächen auf eine MilitärNews-Karte und gibt einen Link zum [Kartenwerkzeug](maps.md) zurück.

```json
{
	"name": "geo_draw",
	"arguments": {
		"center": { "lat": 48.1, "lng": 37.8 },
		"zoom": 8,
		"shapes": [
			{ "type": "marker", "lat": 48.1, "lng": 37.8, "label": "Front" },
			{ "type": "circle", "lat": 48.2, "lng": 37.9, "radius": 5000 },
			{
				"type": "polyline",
				"points": [
					[48.0, 37.6],
					[48.2, 37.9]
				]
			}
		]
	}
}
```

- `type`: `marker`, `circle`, `polyline` oder `polygon`. Linien und Flächen nehmen `points` als Liste von `[lat, lng]`.
- Höchstens 50 Formen pro Aufruf; `zoom` von 1 bis 20.
- Ohne `center` bestimmt die erste Form den Mittelpunkt.

### `chart_create`

Erzeugt ein Balken- oder Liniendiagramm im MilitärNews-Stil und gibt es als SVG-Data-URL zurück (mit `"format": "png"` als PNG-Data-URL).

```json
{
	"name": "chart_create",
	"arguments": {
		"title": "Lieferungen pro Quartal",
		"subtitle": "2026",
		"type": "bar",
		"orientation": "landscape",
		"labels": ["Q1", "Q2", "Q3", "Q4"],
		"series": [{ "name": "Fahrzeuge", "values": [12, 19, 24, 31] }]
	}
}
```

- `type`: `bar` oder `line`; `orientation`: `landscape` oder `portrait`.
- Titel bis 120 Zeichen, Untertitel bis 160, bis zu 40 Beschriftungen und 8 Reihen.
- `paper` ist ein optionaler Name der Publikation oben links (bis 40 Zeichen).
- Oben rechts steht das MilitärNews-Wasserzeichen; `watermark` ersetzt den Text (bis 40 Zeichen), ein leerer Wert blendet es aus.
- `theme`: `dark` (Standard, MilitärNews-Look) oder `light` (weißes Papier mit dunkler Schrift für Druck und PDF).
- `source`: Quellenangabe klein unten rechts (z. B. `Quelle: https://t.me/mnchat`).
- `stacked`: `true` stapelt die Serien je Gruppe zu einem Balken (nur `bar`); die Skala richtet sich nach der Summe.
- `format`: `svg` (Standard) oder `png` — mit `png` kommt das Diagramm als PNG-Data-URL zurück, direkt einsetzbar als Foto oder Anhang.

### `mcp_usage`

Zeigt die verbleibenden Aufrufe und Exporte der laufenden Stunde. Braucht keine Argumente.

### Newsmix

Die [Newsmix](newsmix.md)-Werkzeuge lesen nur. Sie antworten mit JSON, als Text und als `structuredContent`.

| Werkzeug           | Argumente                                                                              | Ergebnis                                                                                                                                                                                                                                                   |
| ------------------ | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `newsmix_search`   | `query`, `region`, `language`, `active` (Standard `true`), `limit` (1–50, Standard 20) | Passende Kanäle: ID, Name, Username, Region, Sprache, Verlässlichkeit (1–5) und Bewertung. `query` durchsucht Name, Anzeigename und Username.                                                                                                              |
| `newsmix_channel`  | `channel_id` **oder** `username`; `days` (7–365, Standard 30)                          | Ein Kanal: Beschreibung, Notiz zur Verlässlichkeit, Engagement (ERR, ERR24, ER) für 7 und 30 Tage im Vergleich zum Zeitraum davor, eine Tagesreihe, gemessene Signale und die Kanäle, auf die er am meisten verweist und die am meisten auf ihn verweisen. |
| `newsmix_overview` | keine                                                                                  | Quellen, Regionen, Sprachen, Beiträge, Reichweite, Beiträge pro Tag, Feeds, aktivste Kanäle, oft zitierte nicht erfasste Kanäle und Zitatsummen.                                                                                                           |
| `newsmix_ranking`  | `region`, `limit` (1–50, Standard 20)                                                  | Aktive Kanäle mit mindestens 1.000 Abonnenten und 5 Beiträgen in 30 Tagen, nach ERR sortiert.                                                                                                                                                              |

ERR sind die durchschnittlichen Aufrufe pro Beitrag im Verhältnis zu den Abonnenten, ERR24 dasselbe nach etwa 24 Stunden, ER Reaktionen und Weiterleitungen im Verhältnis zu den Aufrufen; alles in Prozent.

```json
{ "name": "newsmix_search", "arguments": { "query": "rybar", "region": "ru", "limit": 5 } }
```

### fwd

Die [fwd](litfass.md)-Werkzeuge arbeiten nur mit **deinen** Kurzlinks.

| Werkzeug     | Argumente                                                                   | Ergebnis                                                                                    |
| ------------ | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `fwd_links`  | `query`, `limit` (1–200, Standard 50)                                       | Deine Links, neueste zuerst, mit Kurz-URL, Ziel, Titel, Erstellzeit und Klicks.             |
| `fwd_stats`  | keine                                                                       | Deine Links und Klicks, Klicks pro Tag, deine zehn meistgeklickten Links und letzte Klicks. |
| `fwd_create` | `target` (Pflicht, eine http(s)-URL oder Domain), `title` (bis 200 Zeichen) | Der neue Kurzlink. Zählt als Export.                                                        |

Links, die du per MCP mit deinem Pass anlegst, erscheinen auch auf der fwd-Seite, wenn du dort mit demselben Pass angemeldet bist, und lassen sich dort löschen.

```json
{ "name": "fwd_create", "arguments": { "target": "example.org/report", "title": "Bericht" } }
```

### litfass

Die [litfass](litfass.md)-Werkzeuge lesen deine Anzeigen. Anzeigen gehören zu einem Telegram-Konto, und ein Website-Pass belegt nicht, zu welchem. Deshalb funktionieren diese Werkzeuge nur, wenn du dich mit Telegram-Mini-App-Daten verbindest. Mit einem Website-Pass antworten sie mit einem Hinweis.

| Werkzeug        | Argumente                                 | Ergebnis                                                                                                                  |
| --------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `litfass_ads`   | keine                                     | Deine Anzeigen mit Texten, Link, Zeitraum, Platzierungen und Status, dazu dein Stars-Guthaben und deine Publisher-Erlöse. |
| `litfass_stats` | `days`: `7`, `30` oder `90` (Standard 30) | Aufrufe, Klicks und Belohnungen im Vergleich zum Zeitraum davor, eine Tagesreihe, Aufschlüsselungen und CTR je Kampagne.  |

## Ablauf einer Sitzung

1. `initialize`: Antwort mit Protokollversion und Servername `mn-mcp`.
2. `notifications/initialized`: Bestätigung mit HTTP `202`.
3. `tools/list`: alle Werkzeuge mit ihren JSON-Schemas.
4. `tools/call`: ein Werkzeug ausführen.

Zum Ausprobieren mit `curl`:

```sh
curl -s https://militaernews.vercel.app/mcp \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer <mn-access-Wert>' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

## Limits und Fehler

- Die Zähler gelten pro Stunde und Konto. Karten, Diagramme und neue Kurzlinks zählen als Export, jeder andere Werkzeugaufruf als Aufruf.
- Ist das Limit erreicht, antwortet das Werkzeug mit `isError: true` und einem Hinweis.
- Unbekannte Werkzeuge oder ungültige Argumente ergeben den JSON-RPC-Fehler `-32602`, unbekannte Methoden `-32601`.
- Ist der Server vorübergehend nicht erreichbar, kommt `503` mit dem Fehler `-32000`. Versuch es nach 30 Sekunden erneut.

## Probleme lösen

| Problem                                       | Lösung                                                                          |
| --------------------------------------------- | ------------------------------------------------------------------------------- |
| `401 Admin or an active Max pass is required` | Pass abgelaufen oder falsch kopiert: neu anmelden und `mn-access` neu kopieren. |
| `Usage limit reached`                         | Bis zur nächsten Stunde warten; `mcp_usage` zeigt den Stand.                    |
| Diagramm lässt sich nicht öffnen              | Die `data:`-URL im Browser öffnen oder als `.svg`-Datei speichern.              |
| Client verbindet sich nicht                   | HTTPS-URL und Header prüfen; der Server nimmt nur `POST /mcp` an.               |
