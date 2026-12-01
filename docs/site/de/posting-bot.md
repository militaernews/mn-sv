---
title: Posting-Bot
description: Beiträge in elf Sprachen und auf X veröffentlichen
section: bots
order: 1
icon: send
bot: MNPostingBot
avatar: /img/bots/ptb-mn.webp
---

Der Posting-Bot ist das Herz der Verteilung. Du postest einmal auf Deutsch im Hauptkanal, und der Bot übersetzt den Beitrag, setzt Footer und Hashtags und verteilt ihn in alle Sprachkanäle und auf X.

## So läuft ein Beitrag durch

```mermaid
flowchart LR
    A[Redakteur postet in @MilitaerNews] --> B[Bot übersetzt];
    B --> C[10 weitere Sprachkanäle];
    B --> D[X];
    B --> E[Footer und Hashtags im Hauptkanal];
```

Der Bot arbeitet Schritt für Schritt. Für X lädt er alle Medien herunter und wieder hoch, das kann bei großen Dateien dauern. Deshalb erscheinen Footer und Hashtags im deutschen Kanal erst, wenn der ganze Durchlauf fertig ist.

## Begriffe

- **Beitrag:** alles, was im Kanal veröffentlicht wird.
- **Inhalt:** der Text und die Medien, die du selbst schickst.
- **Footer:** der Block, den der Bot anhängt: Hashtags aus den Flaggen-Emojis und ein Aufruf zum Abonnieren.
- **Caption:** der Text unter einem Bild oder Video. Telegram erlaubt **1.024 Zeichen**. Weil der Footer dazukommt, plane mit etwa **900 Zeichen**.
- **Album:** mehrere Medien, die zusammen gesendet werden. Der Bot wartet ein paar Sekunden, bis alle Teile da sind.

![Aufbau eines Beitrags](assets/ptb-mn-post-layout.jpeg 'Aufbau eines Beitrags')

> [!IMPORTANT]
> Bei einem Album wird nur die Caption des **ersten** Mediums übersetzt und weitergegeben.

## Einen Beitrag veröffentlichen

1. Schreib den Text oder wähle die Medien aus.
2. Setz an den Anfang die Flaggen-Emojis der beteiligten Länder. Daraus erzeugt der Bot die Hashtags.
3. Sende den Beitrag in [@MilitaerNews](https://t.me/militaernews).

Übersetzung, Footer, Hashtags und Verteilung erledigt der Bot. Antworten auf frühere Beiträge werden in den anderen Kanälen ebenfalls als Antwort gesetzt.

## Einen Beitrag bearbeiten

1. Bearbeite den Beitrag in @MilitaerNews.
2. Entferne den **ganzen Footer**: Trennlinie, Hashtags und Abo-Aufruf.
3. Speichere.

Am fehlenden Footer erkennt der Bot die Änderung, aktualisiert alle Sprachkanäle und setzt den Footer wieder ein.

- Bei einem Album bearbeitest du nur die Nachricht mit der Caption.
- Ortsnamen werden beim Bearbeiten nicht automatisch korrigiert.
- Beiträge auf X lassen sich nachträglich nicht bearbeiten.

## Sonderformate

| Hashtag       | Wirkung                                                                                      |
| ------------- | -------------------------------------------------------------------------------------------- |
| `#eilmeldung` | Der Text erscheint als Caption unter einem einheitlichen Eilmeldungsbild.                    |
| `#mitteilung` | Wie Eilmeldung, mit Mitteilungsbild; der Beitrag wird zusätzlich in allen Kanälen angepinnt. |
| `#werbung`    | Kennzeichnet den Beitrag als Werbung (Anzeige).                                              |

## Befehle für die Redaktion

Diese Befehle schickst du dem Bot privat. Sie funktionieren nur für Redaktion und Admins.

| Befehl               | Zweck                                                                                                 |
| -------------------- | ----------------------------------------------------------------------------------------------------- |
| `/ai_post`           | Sammelt Texte und Medien; `/done` lässt die KI daraus einen Beitrag schreiben.                        |
| `/synthesize`        | Fasst mehrere Schnipsel zu einem Beitrag zusammen; danach veröffentlichen, bearbeiten oder verwerfen. |
| `/add_advertisement` | Führt Schritt für Schritt durch eine Werbeanzeige: Medium, Text, Knopftext, URL, `/save`.             |
| `/promo`             | Startet eine Einladungsaktion.                                                                        |
| `/clear_promo`       | Setzt alle laufenden Einladungsaktionen zurück.                                                       |

`/cancel` bricht jeden Dialog ab.

## Tipps

- **Flaggen statt Hashtags:** Setz keine Hashtags von Hand, sie stören den Ablauf.
- **Erst posten, dann formatieren:** Sende den Beitrag unformatiert und formatiere ihn danach im deutschen Kanal. So gibt es weniger Übersetzungsfehler.
- **Geduld bei Alben:** Große Medien und Alben brauchen Zeit. Warte, bis der Durchlauf fertig ist.
- **Inhalte prüfen:** Vermeide Inhalte, die gegen die [Nutzungsbedingungen von Telegram](https://telegram.org/tos) verstoßen. Meldungen können im schlimmsten Fall zur Sperre des Kanals führen.

## Probleme lösen

| Problem                                        | Lösung                                                                                                              |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Änderung kommt nicht in den anderen Kanälen an | Hast du beim Bearbeiten den ganzen Footer entfernt?                                                                 |
| Beitrag wird nicht weitergeleitet              | Bei großen Dateien oder Alben ein paar Minuten warten.                                                              |
| Formatierung in anderen Sprachen falsch        | Bekannte Schwäche der Übersetzung. Das Zeichen `║` steht für eine Formatierung, die nicht übernommen werden konnte. |

## Alle Kanäle

| Sprache       | Telegram                                         | X                                               |
| ------------- | ------------------------------------------------ | ----------------------------------------------- |
| Deutsch       | [@MilitaerNews](https://t.me/MilitaerNews)       | [@MilitaernewsDE](https://x.com/MilitaernewsDE) |
| Englisch      | [@MilitaryNewsEN](https://t.me/MilitaryNewsEN)   | [@MilitaryNewsEN](https://x.com/MilitaryNewsEN) |
| Türkisch      | [@MilitaryNewsTR](https://t.me/MilitaryNewsTR)   | –                                               |
| Persisch      | [@MilitaryNewsFA](https://t.me/MilitaryNewsFA)   | –                                               |
| Russisch      | [@MilitaryNewsRU](https://t.me/MilitaryNewsRU)   | –                                               |
| Portugiesisch | [@MilitaryNewsBR](https://t.me/MilitaryNewsBR)   | –                                               |
| Spanisch      | [@MilitaryNewsES](https://t.me/MilitaryNewsES)   | –                                               |
| Französisch   | [@MilitaryNewsFR](https://t.me/MilitaryNewsFR)   | –                                               |
| Italienisch   | [@MilitaryNewsITA](https://t.me/MilitaryNewsITA) | –                                               |
| Arabisch      | [@MilitaryNewsAR](https://t.me/MilitaryNewsAR)   | –                                               |
| Indonesisch   | [@MilitaryNewsIDN](https://t.me/MilitaryNewsIDN) | –                                               |
