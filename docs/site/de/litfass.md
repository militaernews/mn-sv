---
title: litfass
description: Eigenwerbung für deine Kanäle, Bots und Web-Apps
section: tools
order: 7
icon: sparkles
app: /litfass
---

litfass zeigt Werbung für deine eigenen Kanäle, Projekte und Partner in Spielen, Mini Apps, Bots und Kanälen, die zum Inhalt passen. Dahinter steckt kein Werbenetzwerk und kein Tracking: Die Statistik besteht aus Tagessummen je Anzeige und Werbeplatz, ohne Cookies, IP-Adressen oder Nutzerprofile.

Du verwaltest alles unter [litfass](/litfass) hier auf der Seite oder in [@litfass_advertisement_bot](https://t.me/litfass_advertisement_bot).

> [!NOTE]
> litfass braucht eine [Anmeldung](account.md) mit **Telegram**. Anzeigen, Werbeplätze und Stars gehören zu deinem Telegram-Konto, eine Google-Anmeldung reicht deshalb nicht.

## Eine Anzeige erstellen

1. Öffne [litfass](/litfass) und tippe auf **Neue Anzeige**.
2. **Link**: die Seite oder der Kanal, zu dem die Anzeige führt (nur https), ein Emoji und auf Wunsch eine Beitrittsaufgabe oder ein Video.
3. **Texte**: Titel, Text und Button auf Englisch, auf Wunsch auch auf Deutsch und als A/B-Variante.
4. **Aussehen**: Karte, Banner oder Poster, die Farben, die Werbeplätze (Belohnung, Banner, Chat) und die Themen.
5. **Prüfe** die Vorschau und speichere.

Neue Anzeigen starten pausiert. Öffne eine Anzeige unter **Anzeigen**, um sie zu bearbeiten, zu veröffentlichen oder zu löschen. **Boost** stellt sie eine Zeit lang nach vorn und kostet Stars.

Jede Anzeige ist als **Anzeige** gekennzeichnet, wie es das deutsche Recht verlangt.

## Anzeigen ausspielen

Ein **Werbeplatz** ist eine Stelle, an der Anzeigen erscheinen: eine Gruppe oder ein Kanal, eine Website oder Mini App oder dein eigener Telegram-Bot. Jeder Werbeplatz hat eine Feed-URL, die nur Anzeigen zu seinem Inhalt enthält. Behalte die Feed-URL für dich, denn sie kennzeichnet deinen Werbeplatz in der Statistik.

### In einer Gruppe oder einem Kanal

1. [Füge den Bot](https://t.me/litfass_advertisement_bot?startgroup=new) zu deiner Gruppe oder deinem Kanal hinzu.
2. Mach ihn zum Admin mit dem Recht, Nachrichten zu senden.
3. Sende `/post` im Chat. Eine Anzeige mit Button erscheint. Passiert nichts, gibt es noch keine veröffentlichte Anzeige.
4. Sende dem Bot `/register` im privaten Chat, um den Werbeplatz zu benennen und seine Themen zu wählen.

### Auf einer Website oder in einer Mini App

Sende dem Bot `/register` und kopiere die Feed-URL aus seiner Antwort. Installiere das Paket:

```sh
bun add https://github.com/militaernews/mn-sv/releases/download/litfass-v0.2.1/militaernews-litfass-0.2.1.tgz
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
pip install "litfass[telegram] @ https://github.com/militaernews/mn-sv/releases/download/litfass-v0.2.1/litfass-0.2.1.tar.gz"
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

**Werbeplätze** listet deine Werbeplätze mit ihrem Feed-Schlüssel. Dort legst du fest, ob kostenlose Anzeigen laufen dürfen, was ein Klick kostet und ob nur geboostete Anzeigen erscheinen.

### Einen Kanal auswählen

Bevor du einen Werbeplatz buchst, lohnt ein Blick auf den Kanal. Newsmix-Kanalseiten zeigen zwei Wertungen von 100:

- **Für Werbetreibende** – wie weit ein Beitrag reicht und wie Leser reagieren: Reichweite, Interaktionsrate, 24-Stunden-Reichweite und Aktivität.
- **Für OSINT** – wie sehr einem Kanal vertraut und wie oft er zitiert wird: Zuverlässigkeit, Faktentreue, Zitate und Abdeckung.

Eine höhere Werbe-Wertung heißt mehr Augen pro Beitrag. Die Wertungen stammen aus öffentlichen Zahlen und sind ein Anhaltspunkt, kein Versprechen.

## Statistik

**Statistik** zeigt Aufrufe, Klicks, Belohnungen und die Klickrate der letzten 7, 30 oder 90 Tage im Vergleich zum Zeitraum davor, außerdem:

- den Tagesverlauf und den Trichter vom Aufruf bis zur Belohnung,
- die besten Anzeigen und die Zahlen je Werbeplatz,
- die letzten 14 Tage als Tabelle.

**CSV exportieren** lädt die Tageszahlen herunter.

## Kurzlinks (fwd)

fwd verkürzt Links für das Team und zählt jeden Klick. So siehst du, welche Links in Beiträgen tatsächlich geöffnet werden. fwd gibt es für Pro, Max, Redaktion und Admins. Öffne [fwd](/fwd), füge die Ziel-URL ein, gib dem Link optional einen Titel und tippe auf **Kürzen**; den Kurzlink verwendest du dann in deinem Beitrag. Kurzlinks erstellst du auch direkt in Telegram über [@MilitaerBot](https://t.me/MilitaerBot).

Unter **Statistik** siehst du, wie viele Links erstellt und wie oft sie insgesamt geklickt wurden, die Klicks pro Tag, die am häufigsten geklickten Links und die letzten Klicks. Unter **Deine Links** stehen alle deine Kurzlinks mit ihrer Klickzahl - einen Link, den du nicht mehr brauchst, löschst du dort.

> [!WARNING]
> Ein gelöschter Kurzlink funktioniert nicht mehr, auch nicht in bereits veröffentlichten Beiträgen.
