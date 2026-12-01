# 🔰 MilitärNews Bot-Suite — Nutzungsanleitung

Diese Anleitung richtet sich an Redakteure, Admins und Mitglieder der MilitärNews-Community und beschreibt, wie die drei Telegram-Bots im täglichen Betrieb genutzt werden. Jeder Bot hat seine eigene Seite, aufgebaut nach demselben Schema wie das bewährte PTB-MN-Redakteurshandbuch: Grundkonzepte, Pipeline/Workflow, Befehle, Best Practices und Troubleshooting.

## Wie die Bots zusammenspielen

```mermaid
flowchart LR
    A[tg-nn Newsmix] --> B[PTB-SUGGEST];
    B -->|/compose: Veröffentlichen| C[PTB-MN];
    D[Redakteur] -->|Direkt-Post| C;
    C -->|Posting-Pipeline| E[11 Sprachkanäle + Twitter];
    F[Community] <-->|Moderation, Karma| G[PTB-MNCHAT];
```

PTB-SUGGEST bereitet Kandidaten redaktionell auf und reiht sie in den PTB-MN-Zeitplan ein; PTB-MN übernimmt ab dort die eigentliche mehrsprachige Verteilung. PTB-MNCHAT ist unabhängig davon für die Community-Gruppe zuständig.

## Für wen ist welche Seite relevant?

- **Nur Redakteur, postest direkt im Kanal?** → [PTB-MN](ptb-mn.md), Abschnitt 1–3.
- **Erstellst du KI-gestützt Artikel aus Rohmaterial?** → [PTB-SUGGEST](ptb-suggest.md).
- **Moderierst du die Community-Gruppe oder beantwortest Nutzerfragen dort?** → [PTB-MNCHAT](ptb-mnchat.md)
- **Du arbeitest mit einem KI-Assistenten und willst Karten oder Diagramme erzeugen?** → [MCP-Server](mcp.md)

## Zugänge und Limits

Die Werkzeuge sind gestuft. Höhere Stufen enthalten alles, was darunter liegt.

| Stufe     | Apps                      | Markenwerkzeuge | Telemetrie / Nutzer | MCP-Schnittstelle              |
| --------- | ------------------------- | --------------- | ------------------- | ------------------------------ |
| Gast      | kein Zugang               | nein            | nein                | nein                           |
| Pro       | 20 Öffnungen / 24 Stunden | nein            | nein                | nein                           |
| Max       | unbegrenzt                | ja              | nein                | 60 Calls + 10 Exporte / Stunde |
| Redakteur | unbegrenzt                | ja              | nein                | unbegrenzt                     |
| Admin     | unbegrenzt                | ja              | ja                  | unbegrenzt                     |

### So werden die Limits gezählt

- Der Pro-Zähler zählt Öffnungen von `/viz`, `/geo`, `/chart` und `/newsmix` in einem **rollierenden 24-Stunden-Fenster**. Im [Profil](/profile) siehst du Verbrauch, Zeit bis zur nächsten Freigabe und eine Prognose.
- Max- und Redakteur-Pässe sowie Admins werden bei den App-Öffnungen **nicht** gezählt.
- Ein Pro- oder Max-Pass gilt 30 Tage. Weitere Gutscheine oder Prämien verlängern das Ablaufdatum, statt es zurückzusetzen.
- Die MCP-Limits gelten pro Stunde und nur für Max-Pässe; Admins sind auch dort unbegrenzt.
- Redakteure erhalten eine einmalige, an eine Telegram-ID gebundene Einladung. Admins werden über ihre Telegram-ID oder ihre E-Mail-Adresse freigegeben.

Pässe kannst du unter [Preise](/pricing) erwerben oder im Profil mit einem Gutscheincode aktivieren..
