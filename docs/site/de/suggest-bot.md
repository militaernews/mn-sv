---
title: Vorschlags-Bot
description: Meldungen sammeln und mit KI zu Beiträgen formulieren
section: bots
order: 2
icon: sparkles
bot: mn_suggest_bot
avatar: /img/bots/ptb-suggest.webp
---

Der Vorschlags-Bot sammelt Meldungen aus Newsmix und ausgewählten Nachrichtenseiten und schreibt daraus mit KI fertige Beiträge für den Vorschlagskanal. Redakteure können Entwürfe prüfen, bearbeiten und in den Zeitplan des Posting-Bots übernehmen.

## So entsteht ein Vorschlag

```mermaid
flowchart TD
    A[Newsmix-Feeds] --> C[Warteschlange];
    B[Nachrichtenseiten per RSS] --> C;
    C --> D[Alle 15 Minuten der älteste Eintrag];
    D --> E{Ähnlich zu Beiträgen der letzten 2 Tage?};
    E -->|nein| F[KI schreibt den Beitrag];
    F --> G[Vorschlagskanal];
    E -->|ja| H[Verworfen];
```

- **Kandidat:** eine Rohmeldung in der Warteschlange. Aufgenommen werden nur Meldungen, die als relevant eingestuft werden.
- **Dublettenprüfung:** Kandidaten, die einem Beitrag der letzten zwei Tage zu ähnlich sind, werden verworfen.
- **Takt:** Alle 15 Minuten wird genau ein Eintrag verarbeitet. Es gibt keine Massenposts.

## Befehle

Alle Befehle funktionieren nur im **privaten Chat** mit dem Bot.

| Befehl            | Zweck                                                  |
| ----------------- | ------------------------------------------------------ |
| `/start`, `/apps` | Befehlsübersicht und Knöpfe für die Mini Apps          |
| `/chart`          | Öffnet das [Diagramm-Werkzeug](charts.md) als Mini App |
| `/map`            | Öffnet das [Kartenwerkzeug](maps.md) als Mini App      |
| `/synthesize`     | Fasst Schnipsel mit KI zu einem Beitrag zusammen       |
| `/compose`        | Öffnet die Redaktionswerkbank für einen Entwurf        |
| `/key`            | Hinterlegt deinen eigenen LLM-Key für die Werkbank     |
| `/cancel`         | Bricht den laufenden Vorgang ab                        |

## Einen Beitrag aus Schnipseln erstellen

1. Sende `/synthesize`.
2. Schick beliebig viele Texte, Bilder oder Videos als einzelne Nachrichten.
3. Sende `/done`. Die KI fasst alles zu einem Beitrag mit Titel und Flaggen zusammen.
4. Wähle **Veröffentlichen**, **Bearbeiten** oder **Verwerfen**.

> [!WARNING]
> Schickst du während der Prüfung einen neuen Schnipsel, startet eine neue Zusammenfassung und der aktuelle Entwurf geht verloren.

## Die Redaktionswerkbank

1. Sende `/compose`.
2. Sieh dir die Vorschau an und bearbeite den Text, indem du mit neuem Text antwortest.
3. Veröffentliche mit Bestätigung oder verwirf den Entwurf.

Ein über `/compose` veröffentlichter Beitrag kommt in den nächsten freien Zeitplatz des deutschen Kanals im [Posting-Bot](posting-bot.md).

## Eigener Key für die Werkbank

Standardmäßig läuft die KI in der Werkbank über den gemeinsamen OpenRouter-Key des Bots. Hast du einen eigenen Key, hinterlegst du ihn einmal im privaten Chat - danach nutzt die KI-Überarbeitung deiner Beiträge deinen Key:

1. Sende `/key`, um die unterstützten Anbieter zu sehen.
2. Schicke den Key als `/key sk-or-v1-…` - bei Anbietern, deren Keys sich den Anfang teilen, nenne den Anbieter: `/key openai sk-…`.
3. `/key status` zeigt gespeicherten Anbieter und Modell (nur die letzten vier Zeichen des Keys), `/key off` löscht ihn wieder.

Unterstützt sind OpenRouter, OpenAI, Anthropic, Google Gemini, Groq, Mistral und DeepSeek. Genutzt wird das Standardmodell des Anbieters. Ein Key gilt nur für deine eigenen Anfragen und wird nie vollständig angezeigt.

## Karten und Diagramme aus dem Chat

Öffne mit `/map` oder `/chart` die Mini App, erstelle Karte oder Diagramm und lade das Bild herunter. Das Bild schickst du anschließend selbst in den Chat.

## Tipps

- `/synthesize` für Rohmaterial, `/compose` für fertige Entwürfe.
- Schick alle Schnipsel, bevor du `/done` sendest.
- Lies KI-Texte vor dem Veröffentlichen gegen: Fakten, Zahlen, Ton.
- Kommt nichts im Vorschlagskanal an, warte den nächsten 15-Minuten-Takt ab. Vielleicht wurde die Meldung auch als Dublette verworfen.
- Verhält sich `/synthesize` seltsam, ist wohl noch eine alte Sitzung offen: `/cancel` senden und neu starten.
