# MCP-Server — Karten und Diagramme aus dem Chat

Der MCP-Server (`mn-mcp`) stellt die Werkzeuge **Karten** und **Diagramme** über das Model Context Protocol (MCP) bereit. Damit kann ein KI-Assistent direkt eine MilitärNews-Lagekarte zeichnen oder ein Diagramm im Kanon-Stil erzeugen — ohne dass du die Website öffnen musst.

## Für wen

| Stufe      | Zugang      | Limits                                     |
| ---------- | ----------- | ------------------------------------------ |
| Gast / Pro | kein Zugang | —                                          |
| Max        | ja          | 60 Werkzeugaufrufe + 10 Exporte pro Stunde |
| Redakteur  | ja          | unbegrenzt                                 |
| Admin      | ja          | unbegrenzt                                 |

## Verbindung

Der Server spricht **Streamable HTTP JSON-RPC** (Protokoll `2025-06-18`) unter:

```
POST https://mn.tail865185.ts.net:10000/mcp
```

Der Endpunkt `/health` ist öffentlich und antwortet mit `{"ok":true,"service":"mn-mcp"}`.

### Authentifizierung

Es gibt zwei Wege:

1. **Signierter Website-Pass (empfohlen).** Melde dich auf [MilitärNews](https://militaernews.vercel.app) an und kopiere den Wert des Cookies `mn-access`. Er ist 30 Tage gültig. Sende ihn als Header:

   ```
   Authorization: Bearer <mn-access-Wert>
   ```

2. **Telegram-WebApp-Daten.** Telegram-Admins können stattdessen den Initialisierungs-String der Mini-App senden:

   ```
   x-telegram-init-data: <Telegram-WebApp-initData>
   ```

Andere Konten erhalten `401` mit `WWW-Authenticate: Bearer`.

### Einrichtung in einem MCP-Client

Die meisten Clients unterstützen HTTP-Transport. Beispiel für eine `mcp.json`:

```json
{
	"mcpServers": {
		"militaernews": {
			"url": "https://mn.tail865185.ts.net:10000/mcp",
			"headers": {
				"Authorization": "Bearer <mn-access-Wert>"
			}
		}
	}
}
```

Wenn dein Client nur STDIO unterstützt, nutze einen kleinen HTTP-Proxy; der Server selbst bietet bewusst nur HTTP an.

## Werkzeuge

### `geo_draw`

Zeichnet Marker, Kreise, Linien und Flächen auf eine MilitärNews-Karte und gibt eine teilbare URL zurück.

```json
{
	"name": "geo_draw",
	"arguments": {
		"center": { "lat": 48.1, "lng": 37.8 },
		"zoom": 8,
		"shapes": [
			{ "type": "marker", "lat": 48.1, "lng": 37.8, "label": "Front" },
			{ "type": "circle", "lat": 48.2, "lng": 37.9, "radius": 5000 }
		]
	}
}
```

Erlaubte Typen: `marker`, `circle`, `polyline`, `polygon`. Maximal 50 Formen pro Aufruf. Ohne `center` wird das Zentrum aus der ersten Form abgeleitet.

### `chart_create`

Erzeugt ein Balken- oder Liniendiagramm im MilitärNews-Stil als SVG-Daten-URL.

```json
{
	"name": "chart_create",
	"arguments": {
		"title": "Lieferungen nach Quartal",
		"subtitle": "2026",
		"type": "bar",
		"orientation": "landscape",
		"labels": ["Q1", "Q2", "Q3", "Q4"],
		"series": [{ "name": "Fahrzeuge", "values": [12, 19, 24, 31] }]
	}
}
```

`type` ist `bar` oder `line`; `orientation` ist `landscape` oder `portrait`. Bis zu 40 Beschriftungen und 8 Datenreihen.

### `mcp_usage`

Zeigt die verbleibenden Aufrufe und Exporte in der aktuellen Stunde. Benötigt keine Argumente.

## Ablauf einer Anfrage

Der Client sendet nacheinander:

1. `initialize` — antwortet mit Protokollversion und Servername `mn-mcp`.
2. `notifications/initialized` — Bestätigung (HTTP `202`).
3. `tools/list` — listet die drei Werkzeuge mit ihren JSON-Schemas.
4. `tools/call` — führt ein Werkzeug aus.

Minimalbeispiel mit `curl`:

```sh
curl -s https://mn.tail865185.ts.net:10000/mcp \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer <mn-access-Wert>' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

## Limits und Fehler

- Die Zähler laufen pro Stunde und Identität. Max-Pässe haben 60 Calls und 10 Exporte, Admins und Redakteure sind unbegrenzt.
- `mcp_usage` zeigt den aktuellen Stand; ein Export (Karte oder Diagramm) zählt zusätzlich zum Aufruf.
- Bei Erreichen des Limits antwortet das Werkzeug mit `isError: true` und einem Hinweis.
- Unbekannte Werkzeuge oder ungültige Argumente liefern einen JSON-RPC-Fehler `-32602`.

## Troubleshooting

| Problem                                       | Ursache / Lösung                                                                                 |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `401 Admin or an active Max pass is required` | Pass abgelaufen oder falsch: erneut anmelden und `mn-access` kopieren.                           |
| Werkzeug antwortet mit `Usage limit reached`  | Eine Stunde warten oder `mcp_usage` prüfen.                                                      |
| Karte/Diagramm lässt sich nicht öffnen        | Die zurückgegebene URL im Browser öffnen; bei SVG die `data:`-URL direkt in eine Datei kopieren. |
| Client verbindet sich nicht                   | HTTPS-URL und Header prüfen; der Server akzeptiert nur `POST /mcp`.                              |
