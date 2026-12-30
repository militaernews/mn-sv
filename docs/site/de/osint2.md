---
title: OSINT2
description: Entitäten sammeln, per Admiralty bewerten und den Weg zwischen zwei Fakten belegen
section: tools
order: 6
icon: search
app: /osint2
---

OSINT2 ist ein Arbeitsbereich für eine Recherche, die bestehen soll: was du weißt, woher es stammt, wie sicher du bist und welche Kette von Verbindungen zwei Fakten zusammenbringt. Es beruht auf dem Ghostint OSINT Tracker, angepasst an diese Seite.

## Mit dem Beispiel beginnen

Die erste Seite zeichnet eine fertige Frage: Wer steckt hinter diesem Konto? **Beispiel öffnen** macht daraus einen eigenen Fall. Alles darin ist erfunden. Ein Foto ist noch lose: Verbinde es, bewerte es und sieh dir das schwächste Glied der Kette an.

Für deine eigene Frage gibst du dem Fall einen Namen und fügst einen Text ein, falls du einen hast. Was darin erkannt wird, steht sofort unter dem Feld und wird zu den ersten Entitäten. Du kannst auch leer beginnen.

Ein offener Fall zeigt über dem Graphen fünf Schritte: sammeln, verbinden, bewerten, belegen, prüfen. Jeder sagt, wie viel noch offen ist, und bringt dich an die Stelle, an der es erledigt wird.

## Der Fall

Alles liegt in einem **Fall** - Entitäten, ihre Beziehungen und die Belege dahinter. Fälle werden nur in deinem Browser gespeichert (IndexedDB), nichts aus deiner Recherche erreicht einen Server. Mit **Exportieren** schreibst du einen Fall als JSON-Datei, mit **Importieren** holst du ihn zurück, auf dieses Gerät oder ein anderes. Du kannst die Datei auch irgendwo auf der Seite ablegen. Einen gelöschten Fall oder eine gelöschte Entität holst du mit **Rückgängig** in der Meldung danach zurück.

> [!NOTE]
> Wenn du die Browserdaten löschst, sind deine Fälle weg. Exportiere die, die du behalten willst.

## Entitäten und Beziehungen

Eine Entität ist alles, was eine Karte verdient: eine Person, Organisation, ein Nutzername, eine E-Mail, Telefonnummer, Domain, URL, IP, ein Ort, Koordinaten, ein Hash, eine Krypto-Adresse, eine IBAN, ein Dokument, ein Ereignis oder eine Notiz. Füge sie von Hand hinzu, verbinde zwei mit einer Beziehung und einer Sicherheit, und der Graph zeichnet sie. Im Graphen verbindet **Verbinden** die zwei Entitäten, die du nacheinander auswählst; Art und Sicherheit der Beziehung änderst du jederzeit im Feld daneben.

Jede Entität behält ihre **Herkunft**: ob sie von Hand eingegeben, durch ein Transform abgeleitet, von einer Seite erfasst oder importiert wurde.

## Admiralty-Bewertung

Jede Entität lässt sich auf der NATO-Admiralty-Skala bewerten:

- **Quelle, A–F**: wie zuverlässig die Quelle ist, von A (völlig zuverlässig) bis F (nicht beurteilbar).
- **Glaubwürdigkeit, 1–6**: wie weit die Information bestätigt ist, von 1 (bestätigt) bis 6 (nicht beurteilbar).

Eine Bewertung wird gespeichert, sobald du beides gewählt hast.

Das ist deine Einschätzung, nie eine berechnete Punktzahl - zwei Analysten können dieselbe Quelle unterschiedlich bewerten. Ein Abzeichen an der Entität und im Graphen zeigt den Code, zum Beispiel `B2`.

## Transforms

**Davon ableiten** macht aus einer Entität die nächsten Spuren: die Domain einer E-Mail, Host und Basisdomain eines Links, Profil-Kandidaten für einen Handle, Karten-Links für Koordinaten, Hash-Nachschlagen, Block-Explorer und IP-Nachschlagen. Jeder Vorschlag hat eine Sicherheit und sagt, woher er kommt; nichts landet im Graphen, bevor du es hinzufügst.

**Text einfügen** zieht Entitäten aus beliebigem Text - eine Nachricht, eine Whois-Antwort, ein Dokument - und schlägt sie genauso vor. Erkannt werden E-Mails, Links, Hosts, IPs, Telefonnummern, Hashes, IBANs (mit Prüfsumme), Krypto-Adressen und Koordinatenpaare.

## Beweiskette

Wähle zwei Entitäten, und die **Beweiskette** geht die Beziehungen in beide Richtungen ab, um den kürzesten Weg dazwischen zu finden. Der Graph hebt den Weg hervor. Jede Station zeigt ihre Admiralty-Bewertung, die Zusammenfassung das schwächste Glied. Kopiere die Kette als Text oder versiegle sie in den Belegen.

## Belegkette

Jede wesentliche Änderung wird in eine lokale Beweiskette versiegelt: ein Eintrag mit der Änderung, ihrer SHA-512 und dem Hash des Eintrags davor. **Kette prüfen** rechnet beides nach, so fällt ein bearbeiteter oder entfernter Eintrag auf. Die Belegliste zeigt jeden Eintrag mit Inhalt und beiden Hashes.

## Erfassen

Das Panel **Erfassen** ruft eine öffentliche Seite über den Server ab, zeigt Text, Metadaten, Links, Bilder und HTML und lässt dich sie als Beleg behalten oder Entitäten daraus ziehen. Private, lokale und interne Adressen werden abgelehnt, und die Seite ist in Größe und Zeit begrenzt.

> [!NOTE]
> Erfassen braucht einen Pro-Pass oder höher, weil der Server die Seite abruft. Deinen Fall lesen und alles Lokale geht ohne Konto.

## Tiefenrecherche

**Tiefenrecherche** macht aus einer Entität einen strukturierten Recherche-Durchgang. Wähle die Anker-Entität; das Panel bildet Suchvarianten aus ihrer Beschriftung, ordnet Abfragen nach Quellen und listet manuelle Ziele, die keine Suchmaschine beantwortet. Nichts wird automatisch abgerufen - jede Abfrage öffnet sich im Browser.

Die **Abfragematrix** gruppiert Suchlinks nach Variante: Websuchen tragen eine Markierung, wenn eine Quelle eventuell eine Anmeldung braucht, und typspezifische Nachschlage links wie Profil-Kandidaten, Register, Zertifikate oder Kartenlinks stehen daneben. **Manuelle Ziele** sind die Schritte von Hand: Zivil- und öffentliche Register, lokale Archive, offizielle Register, Profilprüfungen ohne Anmeldung, historische Karten und Katalogeinträge.

Jede Prüfung, die du versuchst, landet im **Rechercheprotokoll**: Abfrage, Quelle, URL, Ergebnis und Notiz. Ergebnisse sind `Treffer`, `Nichts gefunden`, `Namensgleichheit`, `Blockiert` oder `Widerlegt`; negative Ergebnisse bleiben im Protokoll, damit niemand eine Sackgasse wiederholt, und eine wiederholte Abfrage wird vor dem Versiegeln gemeldet. Jeder Eintrag wird in die Belegkette versiegelt, erscheint im Markdown-Bericht, und ein Treffer lässt sich als Entität speichern, die mit ihrem Anker verbunden wird. Ein Treffer ist eine Spur, kein Beweis: Prüfe ihn, bewerte ihn und verbinde ihn mit dem Rest des Falls.

> [!NOTE]
> Das Rechercheprotokoll liegt im Fall in deinem Browser. Exportiere den Fall, um Protokoll und Belege zu behalten.

## Muster-Indizes als Beispiel

🇺🇸🇮🇱🇮🇷🍕 Der „Pizza-Index“ dürfte den meisten bekannt sein. Doch es gibt auch einen „Al-Udeid-Index“.

OSINT-Analysten, die nach Mustern militärischer Aktivitäten im Pentagon suchten, stellten fest, dass ein ungewöhnlicher nächtlicher Anstieg von Pizzabestellungen bei Pizzerien und Lieferdiensten in Washington – insbesondere zum Pentagon, zum CIA-Hauptquartier oder zum Weißen Haus – auf eine bevorstehende Sicherheitskrise hindeuten könnte.

Daneben gibt es den sogenannten „Al-Udeid-Index“. Er erfasst die Anzahl der Flugzeuge auf dem US-Luftwaffenstützpunkt Al-Udeid in Katar. Ein drastischer Rückgang der dort stationierten Flugzeuge kann darauf hindeuten, dass die USA eine Beteiligung an einem Angriff auf den Iran vorbereiten.

Dieses Muster war bereits während der Operation „Rising Lion“ zu beobachten, unmittelbar vor dem US-Angriff auf Fordow. Auch im Vorfeld der Operation „Roaring Lion“ zeigte sich eine entsprechende Entwicklung.

Im OSINT2-Workspace wird aus so einer Beobachtung ein Fall: Orte und Beobachtungen sind Entitäten, die Zahlen (Lieferungen, Flugzeuge) sind Felder, die Verbindungen dazwischen Beziehungen mit einer Sicherheit, und die Admiralty-Bewertung sagt, wie verlässlich die Beobachtung selbst ist. Die Beweiskette zeigt dann den kürzesten Weg von einer Beobachtung zur Schlussfolgerung, und die Belegkette hält jeden Schritt mit seinem Hash fest.

> [!NOTE]
> Solche Indizes sind Hinweise, keine Belege. Ein Bestellanstieg kann ein Dutzend harmlose Ursachen haben, und eine einzelne Beobachtung trägt nie allein eine Schlussfolgerung – sie ist eine Entität in einer Kette, mit einer Bewertung, wie weit man ihr trauen kann.
