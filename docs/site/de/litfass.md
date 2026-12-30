---
title: litfass
description: Eigenwerbung für deine Kanäle, Bots und Web-Apps
section: tools
order: 7
icon: sparkles
app: /litfass
---

litfass zeigt Werbung für deine eigenen Kanäle, Projekte und Partner in Spielen, Mini Apps, Bots und Kanälen, die zum Inhalt passen. Dahinter steckt kein Werbenetzwerk und kein Tracking: Die Statistik besteht aus Tagessummen je Anzeige, Werbeplatz und A/B-Variante, ohne Cookies, IP-Adressen oder Nutzerprofile.

Du verwaltest alles unter [litfass](/litfass) hier auf der Seite oder in [@litfass_advertisement_bot](https://t.me/litfass_advertisement_bot).

> [!NOTE]
> litfass braucht eine [Anmeldung](account.md), mit Telegram oder mit Google. Stars und die Werbeplätze, die du im Bot registrierst, gehören zu deinem **Telegram**-Konto. Du siehst sie deshalb nur, wenn du dich mit Telegram anmeldest.

## Eine Anzeige erstellen

1. Öffne [litfass](/litfass) und tippe auf **Neue Anzeige**. Schreiben kannst du sie schon vor der Anmeldung: Der Entwurf bleibt in deinem Browser, bis du ihn speicherst.
2. **Link**: die Seite oder der Kanal, zu dem die Anzeige führt (nur https), ein Emoji und auf Wunsch ein Video aus einem Telegram-Beitrag oder ein Kanal, dem man beitreten muss.
3. **Texte**: Titel, Text und Button auf Englisch, auf Wunsch auch auf Deutsch und Ukrainisch. Ein zweiter englischer Text lässt sich als A/B-Test ergänzen: Werbeplätze zeigen A und B an abwechselnden UTC-Tagen.
4. **Aussehen**: Karte, Banner oder Poster und die Farben. Das Formular warnt dich, wenn ein Text auf seinem Hintergrund schwer zu lesen ist.
5. **Wo und wann**: die Positionen (mit Belohnung, Banner, Chat), die Themen, der erste und der letzte Tag, wie oft die Anzeige erscheint und ob sie kostenlos oder bezahlt läuft.
6. **Prüfen**: Sieh dir alles noch einmal an und speichere sie, eingeschaltet oder ausgeschaltet.

Beim Tippen zeigt die Vorschau jedes Format. Eine kostenlose Anzeige läuft nur auf Werbeplätzen, die kostenlose Anzeigen erlauben. Eine bezahlte kostet einmal 10 Stars und dann 1 Star pro Klick und läuft auch dort, wo kostenlose Anzeigen nicht erlaubt sind.

Unter **Anzeigen** schaltest du eine Anzeige ein oder aus, bearbeitest, duplizierst oder löschst sie. **Boosten** kostet 20 Stars: 7 Tage lang erscheint die Anzeige auch auf Werbeplätzen, die nur geboostete Anzeigen nehmen.

Jede Anzeige ist als **Anzeige** gekennzeichnet, wie es das deutsche Recht verlangt.

## Anzeigen ausspielen

Ein **Werbeplatz** ist eine Stelle, an der Anzeigen erscheinen: eine Gruppe oder ein Kanal, eine Website oder Mini App oder dein eigener Telegram-Bot. Jeder Werbeplatz hat eine Feed-URL, die nur Anzeigen zu seinem Inhalt enthält. Behalte die Feed-URL für dich, denn sie kennzeichnet deinen Werbeplatz in der Statistik.

### In einer Gruppe oder einem Kanal

1. [Füge den Bot](https://t.me/litfass_advertisement_bot?startgroup=new) zu deiner Gruppe oder deinem Kanal hinzu.
2. Mach ihn zum Admin mit dem Recht, Nachrichten zu senden.
3. Sende `/post` im Chat. Eine Anzeige mit Button erscheint. Passiert nichts, ist noch keine Anzeige eingeschaltet.
4. Sende dem Bot `/register` im privaten Chat, um den Werbeplatz zu benennen und seine Themen zu wählen.

### Auf einer Website oder in einer Mini App

Sende dem Bot `/register` und kopiere die Feed-URL aus seiner Antwort. Installiere das Paket:

```sh
bun add https://github.com/militaernews/litfass/releases/download/v0.3.2/militaernews-litfass-0.3.2.tgz
```

Dann wählst du eine Anzeige und zeigst sie an. Aufrufe und Klicks werden automatisch gemeldet:

```ts
import {
	createReporter,
	eventUrl,
	fetchFeed,
	injectAdStyles,
	pickAd,
	renderAd
} from '@militaernews/litfass';

const feed = await fetchFeed(FEED_URL);
const reporter = createReporter(eventUrl(FEED_URL));
const ad = pickAd(feed, { placement: 'banner' });
if (ad) {
	injectAdStyles();
	slot.append(renderAd(ad, { onClick: (ad) => reporter.report(ad, 'click') }));
	reporter.report(ad, 'view');
}
```

### In deinem eigenen Telegram-Bot

```sh
pip install "litfass[telegram] @ https://github.com/militaernews/litfass/releases/download/v0.3.2/litfass-0.3.2.tar.gz"
```

```python
from litfass import FrequencyCap, fetch_feed, pick_ad, report_events, send_ad

CAP = FrequencyCap(max_views=1, window=6 * 3600)  # eine Anzeige je Chat alle sechs Stunden

feed = await fetch_feed(FEED_URL)
ad = pick_ad(feed, "chat")
if ad and CAP.record(chat_id):
    await send_ad(bot, chat_id, ad, lang)
    await report_events(FEED_URL, [(ad.id, "view")])
```

## Werbeplätze

**Werbeplätze** listet deine Werbeplätze. Dort legst du fest, ob kostenlose Anzeigen laufen dürfen und ob nur geboostete erscheinen. Darunter siehst du, welche Anzeigen gerade passen und wie oft jede an der Reihe ist, und du bekommst den Code für deine Website oder deinen Bot mit eingesetzter Feed-URL. Ein Preis pro Klick wird beim Werbeplatz gespeichert und für Klicks auf bezahlte Anzeigen berechnet.

### Einen Kanal auswählen

Bevor du einen Werbeplatz buchst, lohnt ein Blick auf den Kanal. Newsmix-Kanalseiten zeigen zwei Wertungen von 100:

- **Für Werbetreibende** – wie weit ein Beitrag reicht und wie Leser reagieren: Reichweite, Interaktionsrate, 24-Stunden-Reichweite und Aktivität.
- **Für OSINT** – wie sehr einem Kanal vertraut und wie oft er zitiert wird: Zuverlässigkeit, Faktentreue, Zitate und Abdeckung.

Eine höhere Werbe-Wertung heißt mehr Augen pro Beitrag. Die Wertungen stammen aus öffentlichen Zahlen und sind ein Anhaltspunkt, kein Versprechen.

## Statistik

**Statistik** zeigt Aufrufe, Klicks, Belohnungen und die Klickrate der letzten 7, 30 oder 90 Tage im Vergleich zum Zeitraum davor, außerdem:

- je ein Diagramm für Aufrufe, Klicks und Belohnungen, in dem du jeden einzelnen Tag ablesen kannst,
- die Wochentage mit den meisten und den wenigsten Aufrufen,
- deine Anzeigen und Werbeplätze im Vergleich nach Aufrufen, Klicks oder Klickrate,
- den A/B-Vergleich beider Texte je Anzeige, die einen zweiten hat,
- die Tageswerte als Tabelle.

**CSV exportieren** lädt die Tageszahlen herunter.

## Kurzlinks (fwd)

fwd verkürzt Links für das Team und zählt jeden Klick. So siehst du, welche Links in Beiträgen tatsächlich geöffnet werden. fwd gibt es für Pro, Max, Redaktion und Admins. Öffne [Kurzlinks](/litfass#links), füge die Ziel-URL ein, gib dem Link optional einen Titel und tippe auf **Kürzen**; den Kurzlink verwendest du dann in deinem Beitrag. Kurzlinks erstellst du auch direkt in Telegram über [@MilitaerBot](https://t.me/MilitaerBot).

Unter **Statistik** siehst du, wie viele Links erstellt und wie oft sie insgesamt geklickt wurden, die Klicks pro Tag, die am häufigsten geklickten Links und die letzten Klicks. Unter **Deine Links** stehen alle deine Kurzlinks mit ihrer Klickzahl - einen Link, den du nicht mehr brauchst, löschst du dort.

> [!WARNING]
> Ein gelöschter Kurzlink funktioniert nicht mehr, auch nicht in bereits veröffentlichten Beiträgen.
