---
title: Intel
description: Was Newsmix je Region sammelt, auf einer Weltkarte
section: tools
order: 9
icon: map
app: /intel
---

Intel zeigt auf einer Weltkarte, was Newsmix gerade sammelt. Die Seite liest dieselben Zahlen wie die [Newsmix-Statistik](newsmix.md) und braucht kein Konto.

## Die Karte

Jedes Land ist danach eingefärbt, wie viele aktive Quellen dort einsortiert sind - je dunkler die Farbe, desto mehr Kanäle werden dort gesammelt. Auf jedem Land mit Quellen sitzt eine Blase mit der Anzahl, die stärksten Regionen pulsieren. Über einem Land zeigt der Tooltip Name und Anzahl.

## Die Zahlen

Über der Karte:

- **Quellen** - alle verfolgten Kanäle und wie viele davon aktiv sind.
- **Regionen** - die Zahl der Länder mit mindestens einer Quelle.
- **Gesammelte Beiträge** - alles, was die Quellen veröffentlicht haben, und wie viel davon an einen Feed ging.

## Top-Kanäle

Die Liste zeigt die Kanäle mit den meisten gesammelten Beiträgen, wahlweise der letzten 30 Tage oder aller Zeiten. Der Balken zeigt den Anteil am stärksten Kanal; ein Klick auf den Namen öffnet die Kanalseite.

> [!NOTE]
> Ist der Datendienst nicht erreichbar, zeigt Intel die Karte ohne Zahlen statt einer Fehlerseite.

## Der MNPX Power Index

Jede Länderseite zeigt einen **MNPX**-Wert (MilitärNews Power Index): eine 0-100-Zusammenfassung veröffentlichter Macht-Kennzahlen, keine Messung der Stärke eines Landes. Neun Säulen werden gegen absolute Anker bewertet und gewichtet:

| Säule                 | Gewicht | Aus                                             |
| --------------------- | ------: | ----------------------------------------------- |
| Verteidigungsausgaben |     22% | SIPRI-Militärausgaben, Mrd. USD, Wurzel-Skala   |
| Truppenstärke         |      8% | Aktives Personal, gekappt bei zwei Millionen    |
| Waffenexporte         |     12% | Anteil am Welthandel, USA = 42%                 |
| Technologie           |     12% | Rubrik: volles Spektrum, breit, Nischen, Käufer |
| Wirtschaft            |     15% | BIP in Bio. USD, Wurzel-Skala                   |
| Haushaltslage         |     10% | Staatsverschuldung und Handelsbilanz            |
| Gesellschaft          |      6% | Einkommensungleichheit (Gini)                   |
| Pressefreiheit        |      6% | Pressefreiheits-Wert                            |
| Strategische Lage     |      9% | Rubrik: Allianz, Stützpunkte und Nuklearstatus  |

Ausgaben, Exporte und europäisches Personal stammen von SIPRI und dem IISS Military Balance; BIP, Schulden, Handel, Ungleichheit, Pressefreiheit, Personal außerhalb Europas und die beiden Rubriken sind Schätzungen. Fehlt eine Säule, entfällt sie und ihr Gewicht verteilt sich auf die übrigen - ein Land mit weniger bekannten Werten wird also auf weniger Säulen bewertet.

Der Wert sagt ehrlich, was er ist: Ausgaben sind keine Fähigkeit, die Rubriken sind Einschätzung, und Bereitschaft, Bestände und Durchhaltefähigkeit fehlen in jeder Quelle. MNPX ist als Größenordnung zu lesen - und als Vergleich vieler Länder auf derselben Formel, nicht als Urteil.

### Woher die MNPX-Werte kommen

- **Verteidigungsausgaben**: SIPRI-Militärausgaben (Mrd. USD).
- **Waffenexporte**: SIPRI-Waffentransfers, Anteil am Welthandel.
- **Truppenstärke**: IISS, The Military Balance, aktives Personal (europäische Länder).
- **BIP und Ungleichheit**: Weltbank (BIP in aktuellen USD, Gini-Index), aktuellstes verfügbares Jahr.
- **Staatsverschuldung und Handelsbilanz**: Weltbank (Schulden der Zentralregierung, wo gemeldet; Bilanz als Exporte minus Importe).
- **Pressefreiheit und Personal außerhalb Europas**: externe Schätzungen aus öffentlichen Pressefreiheits- und Militärdaten.
- **Technologie und strategische Lage**: ausdrückliche Rubriken, keine Messungen.

Jede Säule ist gegen absolute Anker auf 0-100 begrenzt, fehlt eine Säule, verteilt sich ihr Gewicht auf die übrigen. Die Schwankungsbreiten neben den Werten stammen aus einer Störung aller Gewichte um ±25% (200 gezogene Durchläufe).
