---
title: OSINT2
description: Collect entities, grade them with Admiralty and prove the path between two facts
section: tools
order: 6
icon: search
app: /osint2
---

OSINT2 is a workspace for an investigation that has to hold up: what you know, where it came from, how sure you are, and which chain of links connects two facts. It is built around the Ghostint OSINT tracker, adapted to this site.

## The case

Everything lives in a **case** - entities, their relations and the evidence behind them. Cases are stored in your browser only (IndexedDB), so nothing about your investigation reaches a server. Use **Export** to save a case as a JSON file and **Import** to bring it back, on this device or another one.

> [!NOTE]
> Clearing your browser data deletes your cases. Export the ones you want to keep.

## Entities and relations

An entity is anything worth a card: a person, an organisation, a username, an e-mail, a phone number, a domain, a URL, an IP, a location, coordinates, a hash, a crypto address, an IBAN, a document, an event or a note. Add them by hand, link two of them with a relation and a confidence, and the graph draws them.

Every entity keeps its **provenance**: whether it was entered by hand, derived by a transform, captured from a page or imported.

## Admiralty grading

Each entity can be graded on the NATO Admiralty scale:

- **Source, A–F**: how reliable the source is, from A (completely reliable) to F (cannot be judged).
- **Credibility, 1–6**: how far the information is corroborated, from 1 (confirmed) to 6 (cannot be judged).

It is your judgement, never a computed score - two analysts may grade the same source differently. A badge on the entity and the graph shows the code, for example `B2`.

## Transforms

**Derive from this** turns one entity into the next leads: the domain of an e-mail, the host and base domain of a link, profile candidates for a handle, map links for coordinates, hash lookups, block explorers and IP lookups. Every proposal carries a confidence and says where it came from; nothing is added to the graph until you add it.

**Paste text** pulls entities out of any text - a message, a whois answer, a document - and proposes them in the same way. E-mails, links, hosts, IPs, phone numbers, hashes, IBANs (checksum-checked), crypto addresses and coordinate pairs are recognised.

## Proof chain

Pick two entities and the **proof chain** walks the relations in both directions to find the shortest path between them. Each stop shows its Admiralty grade, and the summary shows the weakest grade and the weakest link. Copy the chain as text or seal it into the evidence.

## Evidence chain

Every meaningful change is sealed into a local chain of custody: a record with the change, its SHA-512 and the hash of the record before it. **Verify chain** recomputes both, so an edited or removed record is caught. The evidence list shows every record with its payload and both hashes.

## Capture

The **Capture** panel fetches one public page through the server, shows its text, metadata, links, images and HTML, and lets you keep it as evidence or extract entities from it. Private, local and internal addresses are refused, and the page is capped in size and time.

> [!NOTE]
> Capturing needs a Pro pass or above, because the server does the fetching. Reading your case and everything local works without an account.
