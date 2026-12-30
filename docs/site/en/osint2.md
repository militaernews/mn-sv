---
title: OSINT2
description: Collect entities, grade them with Admiralty and prove the path between two facts
section: tools
order: 6
icon: search
app: /osint2
---

OSINT2 is a workspace for an investigation that has to hold up: what you know, where it came from, how sure you are, and which chain of links connects two facts. It is built around the Ghostint OSINT tracker, adapted to this site.

## Start with the example

The first page draws a finished question: who is behind this account? **Open the example** turns it into a case of your own. Everything in it is made up. One photo is still loose: connect it, grade it, and look at the weakest link of the chain.

To begin with your own question, give the case a name and paste a text if you have one. What is recognised in it appears below the field at once and becomes the first entities. You can also start empty.

An open case shows five steps above the graph: collect, connect, grade, prove, verify. Each says how much is still open and takes you to the place where it is done.

## The case

Everything lives in a **case** - entities, their relations and the evidence behind them. Cases are stored in your browser only (IndexedDB), so nothing about your investigation reaches a server. Use **Export** to save a case as a JSON file and **Import** to bring it back, on this device or another one. Dropping the file anywhere on the page does the same. A deleted case or entity can be brought back with **Undo** in the notice that follows.

> [!NOTE]
> Clearing your browser data deletes your cases. Export the ones you want to keep.

## Entities and relations

An entity is anything worth a card: a person, an organisation, a username, an e-mail, a phone number, a domain, a URL, an IP, a location, coordinates, a hash, a crypto address, an IBAN, a document, an event or a note. Add them by hand, link two of them with a relation and a confidence, and the graph draws them. In the graph, **Connect** links the two entities you pick one after the other; the kind of relation and the confidence can be changed in the panel at any time.

Every entity keeps its **provenance**: whether it was entered by hand, derived by a transform, captured from a page or imported.

## Admiralty grading

Each entity can be graded on the NATO Admiralty scale:

- **Source, A–F**: how reliable the source is, from A (completely reliable) to F (cannot be judged).
- **Credibility, 1–6**: how far the information is corroborated, from 1 (confirmed) to 6 (cannot be judged).

A grade is recorded once you have chosen both.

It is your judgement, never a computed score - two analysts may grade the same source differently. A badge on the entity and the graph shows the code, for example `B2`.

## Transforms

**Derive from this** turns one entity into the next leads: the domain of an e-mail, the host and base domain of a link, profile candidates for a handle, map links for coordinates, hash lookups, block explorers and IP lookups. Every proposal carries a confidence and says where it came from; nothing is added to the graph until you add it.

**Paste text** pulls entities out of any text - a message, a whois answer, a document - and proposes them in the same way. E-mails, links, hosts, IPs, phone numbers, hashes, IBANs (checksum-checked), crypto addresses and coordinate pairs are recognised.

## Proof chain

Pick two entities and the **proof chain** walks the relations in both directions to find the shortest path between them. The graph marks the path. Each stop shows its Admiralty grade, and the summary shows the weakest grade and the weakest link. Copy the chain as text or seal it into the evidence.

## Evidence chain

Every meaningful change is sealed into a local chain of custody: a record with the change, its SHA-512 and the hash of the record before it. **Verify chain** recomputes both, so an edited or removed record is caught. The evidence list shows every record with its payload and both hashes.

## Capture

The **Capture** panel fetches one public page through the server, shows its text, metadata, links, images and HTML, and lets you keep it as evidence or extract entities from it. Private, local and internal addresses are refused, and the page is capped in size and time.

> [!NOTE]
> Capturing needs a Pro pass or above, because the server does the fetching. Reading your case and everything local works without an account.

## Deep research

**Deep research** turns one entity into a structured research pass. Pick the anchor entity; the panel builds search variants from its label, routes queries by source and lists the manual targets a search engine cannot answer. Nothing is fetched automatically - every query opens in a browser.

The **query matrix** groups search links by variant: web searches carry a mark when a source may need a sign-in, and type-specific lookups such as profile candidates, registries, certificates or map links sit next to them. **Manual targets** are the steps to do by hand: civil and public records, local archives, official registers, signed-out profile checks, historical maps and catalog records.

Every check you try goes into the **research log**: query, source, URL, result and a note. Results are `hit`, `nothing found`, `name collision`, `blocked` or `disproven`; negative results stay in the log so nobody repeats a dead end, and a repeated query is flagged before it is sealed. Each entry is sealed into the evidence chain, appears in the Markdown report, and a hit can be turned into an entity linked to its anchor. A hit is a lead, not proof: check it, grade it and connect it to the rest of the case.

> [!NOTE]
> The research log lives in the case in your browser. Export the case to keep the log with its evidence.

## Pattern indices as an example

🇺🇸🇮🇱🇮🇷🍕 Most people have probably heard of the “pizza index”. There is also an “Al-Udeid index”, though.

OSINT analysts looking for patterns of military activity around the Pentagon noticed that an unusual spike in night-time pizza orders from pizzerias and delivery services in Washington – especially to the Pentagon, the CIA headquarters or the White House – could point to an imminent security crisis.

Next to it stands the so-called “Al-Udeid index”: it tracks the number of aircraft at the US air base Al-Udeid in Qatar. A sharp drop in the aircraft stationed there can suggest that the US is preparing to take part in an attack on Iran.

This pattern was already visible during Operation “Rising Lion”, right before the US strike on Fordow. Ahead of Operation “Roaring Lion” a similar development showed up.

In OSINT2 such an observation becomes a case: the places and the observations are entities, the figures (deliveries, aircraft) are fields, the links between them are relations with a confidence, and the Admiralty grade says how reliable the observation itself is. The proof chain then shows the shortest path from one observation to the conclusion, and the evidence chain keeps every step with its hash.

> [!NOTE]
> Such indices are hints, not proof. An order spike can have a dozen harmless causes, and one observation never carries a conclusion on its own - it is one entity in a chain, with a grade that says how far it can be trusted.
