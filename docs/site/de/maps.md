---
title: Geo
description: Lagekarten zeichnen und als Bild herunterladen
section: tools
order: 3
icon: map
app: /geo
---

Mit dem Kartenwerkzeug markierst du Orte, misst Strecken und Flächen und lädst die Karte als fertiges Bild im Stil der MilitärNews-Kanäle herunter. Dazu kommen Werkzeuge für die Geolokalisierung von Fotos.

## Eine Lagekarte erstellen

1. Öffne [Geo](/geo).
2. Wähle in der Seitenleiste die eigene Karte **Leaflet**.
3. Tippe auf **Marker** und dann auf die Karte, um einen Punkt zu setzen.
4. Gib dem Punkt im Dialog eine Überschrift und eine Farbe.
5. Blende mit **Legend** die Legende ein.
6. Tippe auf **Export PNG**, um die Karte als Bild herunterzuladen.

Das Bild schickst du dann wie jedes andere Foto mit deinem Beitrag.

> [!NOTE]
> Deine Punkte werden in deinem Browser gespeichert. Auf einem anderen Gerät siehst du sie nicht.

## Punkte abhaken

Bei der Suche nach einem Ort kannst du Punkte als **geprüft** markieren. Mit **Unchecked** blendest du nur die noch offenen Punkte ein.

## Messen

Unter **Measurement** misst du Entfernungen und Flächen direkt auf der Karte.

## Geolokalisierung

Die Werkzeuge unter **Geolocalize** helfen, den Aufnahmeort eines Fotos zu bestimmen:

- **Infrastruktursuche:** Gebäude und Anlagen in einem Gebiet finden.
- **Sonnenstand und Schatten:** Aus Objekthöhe, Schattenlänge und Datum die passenden Uhrzeiten berechnen.
- **Bild-Overlay:** Ein Foto halbtransparent über die Karte legen.
- **Street View und 3D-Ansicht:** Den Ort aus Bodenperspektive prüfen.

## KI-Geolokalisierung

Der Tab **AI** im Geolokalisierungs-Panel liest ein Standbild aus Material - ein Foto oder ein einzelnes Bild aus einem Video - und schlägt vor, wo es aufgenommen sein könnte.

1. Hinterlege einen Schlüssel eines KI-Anbieters in deinem [Profil](/profile): OpenRouter, Anthropic, Google AI Studio oder OpenAI. Der Schlüssel wird serverseitig verschlüsselt gespeichert, nie wieder angezeigt und nur von deinen eigenen Analysen genutzt.
2. Öffne [Geo](/geo) und wähle in der Seitenleiste **AI geolocate** oder den Tab **AI** im Panel.
3. Wähle ein Bild oder ein Video, spule zum gewünschten Bild und drücke **Use this frame**.
4. Ergänze bei Bedarf bekannten Kontext - das Ereignis, eine vermutete Region, das Datum.
5. Drücke **Geolocate with AI**.

Die Antwort listet mögliche Orte mit Koordinaten und Sicherheit, die Hinweise dahinter (Schilder, Architektur, Gelände, Fahrzeuge, Text im Bild), eine Schätzung der Tageszeit und nächste Prüfschritte. **Show on map** setzt einen Kandidaten auf die Karte; **Copy report** kopiert einen Belegblock mit Koordinaten, Hinweisen und Einschränkungen.

Das Modell ist ein Ausgangspunkt, kein Beweis: Es kann überzeugt falsch liegen. Prüfe jede Koordinate gegen das Bildmaterial, bevor du sie veröffentlichst.

## Weitere Karten und Datenquellen

- In der Seitenleiste wechselst du zu eingebundenen Lagekarten anderer Anbieter, etwa Deepstatemap oder OpenInfraMap, sortiert nach Themen wie Truppenpositionen, Ereignisse und Infrastruktur.
- Mit **Add Map** bindest du eine weitere Karte über ihre URL ein.
- Unter **Layers** blendest du zusätzliche Daten über der eigenen Karte ein, etwa Brandherde aus Satellitendaten oder Schiffspositionen.
