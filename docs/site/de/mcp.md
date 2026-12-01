---
title: MCP-Server
description: Karten und Diagramme direkt aus deinem KI-Assistenten
section: developers
order: 1
icon: plug
---

Der MCP-Server stellt Karten und Diagramme über das Model Context Protocol (MCP) bereit. Ein KI-Assistent wie Claude oder ein anderer MCP-Client kann damit eine MilitärNews-Lagekarte zeichnen oder ein Diagramm im Kanal-Stil erzeugen, ohne dass du die Website öffnest.

## Wer ihn nutzen kann

| Stufe     | Zugang | Limits                                       |
| --------- | ------ | -------------------------------------------- |
| Gast, Pro | nein   | –                                            |
| Max       | ja     | 60 Werkzeugaufrufe und 10 Exporte pro Stunde |
| Redaktion | ja     | unbegrenzt                                   |
| Admin     | ja     | unbegrenzt                                   |

## Schnellstart

1. Melde dich auf der Seite an, mit einem aktiven Max-Pass oder als Redaktion.
2. Öffne die Entwicklerwerkzeuge deines Browsers und kopiere den Wert des Cookies `mn-access`. Er gilt 30 Tage.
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

Erzeugt ein Balken- oder Liniendiagramm im MilitärNews-Stil und gibt es als SVG-Data-URL zurück.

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

### `mcp_usage`

Zeigt die verbleibenden Aufrufe und Exporte der laufenden Stunde. Braucht keine Argumente.

## Ablauf einer Sitzung

1. `initialize`: Antwort mit Protokollversion und Servername `mn-mcp`.
2. `notifications/initialized`: Bestätigung mit HTTP `202`.
3. `tools/list`: die drei Werkzeuge mit ihren JSON-Schemas.
4. `tools/call`: ein Werkzeug ausführen.

Zum Ausprobieren mit `curl`:

```sh
curl -s https://militaernews.vercel.app/mcp \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer <mn-access-Wert>' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

## Limits und Fehler

- Die Zähler gelten pro Stunde und Konto. Jede Karte und jedes Diagramm zählt als Aufruf **und** als Export.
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
