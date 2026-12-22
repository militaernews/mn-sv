# Codebook: talking points in the Russia-Ukraine war on Telegram

You are coding short Telegram posts for a comparative study of pro-Russian and
pro-Ukrainian channels, plus a community chat. Code only what the text says.
Do not use the channel name, the camp or your expectations of a channel to
decide the code: the same codebook applies to every batch, and a pro-Russian
channel can report a Ukrainian claim (stance `report`) just as a Ukrainian
channel can endorse one.

## Input

JSONL, one post per line:

```json
{
	"id": "...",
	"camp": "...",
	"year": "2022",
	"username": "...",
	"date": "...",
	"language": "...",
	"text": "..."
}
```

Texts are in Russian, Ukrainian, English or German. Some are long; read enough
to identify the main claim.

## Output

Write one JSON object per input line, in the same order, to the path given in
your task:

```json
{
	"id": "...",
	"code": "J2",
	"stance": "endorse",
	"target": "RU",
	"secondary": null,
	"note": "short reason",
	"quote": "short original-language snippet"
}
```

- `code`: one primary code from the list below (`O` if the post is not about
  the war).
- `stance`: `endorse`, `contest`, `report` or `mobilize` (definitions below).
- `target`: `RU`, `UA`, `WEST` or `OTHER` - who the claim is about or who is
  blamed/praised. For a general claim about the war, use the actor it names.
- `secondary`: a second code if the post clearly makes two claims, else `null`.
- `note`: at most 15 words, why this code.
- `quote`: at most 25 words from the post, verbatim, in the original language.
  No quote from outside the post.

Output valid JSONL only - no markdown fences, no prose before or after. Each
line must parse as JSON. Count your lines; they must equal the input lines.

## Codes

### Justification and identity frames (J)

- `J1` - Ukraine is Nazi/fascist, Russia must "denazify" it; Bandera,
  Azov-as-Nazi, "Kyiv is a Nazi regime".
- `J2` - NATO expansion, Western encirclement or broken security promises
  caused or justify the war.
- `J3` - Donbas, the "eight years" before 2022, genocide of Russians in
  Donbas, 2014 as the origin of the war.
- `J4` - Ukraine is a puppet/junta/"Kyiv regime" run by the West, or Maidan
  was a coup.
- `J5` - Historical unity, brother nations, "Russian world", imperial or
  civilizational claims over Ukraine.
- `J6` - US biolabs, secret Pentagon programs, or other conspiracy claims
  about what is really behind the war.

### Conduct of the war (C)

- `C1` - Russian strikes, shelling or occupation harming Ukrainian civilians
  or infrastructure; Russia as aggressor.
- `C2` - Ukrainian strikes, shelling or sabotage harming Russian civilians or
  infrastructure (incl. drone attacks on Russian cities, refineries, the
  energy grid).
- `C3` - Russian military failure, heavy losses, retreat, incompetence.
- `C4` - Ukrainian military failure, heavy losses, retreat, mobilization
  problems framed as battlefield collapse.
- `C5` - Atrocities and occupation: Bucha, Mariupol, deportation of children,
  torture, war crimes.
- `C6` - Prisoners of war, exchanges, executions of POWs.
- `C7` - Nuclear risk, ZNPP, red lines, escalation.

### Politics (P)

- `P1` - Western aid and weapons are necessary; more support for Ukraine.
- `P2` - Western aid is wasteful, prolongs the war, or Ukraine cannot win;
  aid fatigue.
- `P3` - Negotiations, ceasefire or a freeze are necessary now.
- `P4` - No concessions; fight to victory; Ukraine/Russia must not stop.
- `P5` - Sanctions, frozen assets, reparations.
- `P6` - US or Trump pressure, elections, or American politics shaping the war.
- `P7` - Ukrainian governance: corruption, Zelensky, Yermak, military-civilian
  conflict.
- `P8` - Mobilization, recruitment, desertion or draft policy (either side).

### Society (S)

- `S1` - Heroism, resilience, gratitude to soldiers.
- `S2` - Mourning, human cost, funerals, victims as people.
- `S3` - Refugees, displacement, evacuation.
- `S4` - Identity, language, church, memory politics.
- `S5` - Media, information, trust, "who is lying".

### Other

- `O` - Not about the Russia-Ukraine war (sports, local life, other wars,
  advertising), or too fragmentary to code.

## Stance

- `endorse` - the text asserts the claim as true or draws it as its own
  conclusion ("Russia must denazify Ukraine", "The West is prolonging the war").
- `contest` - the text denies, mocks or argues against the claim ("There are
  no Nazis in Ukraine", "The 'biolabs' story is a fabrication").
- `report` - neutral attribution or quotation, without the author taking
  sides ("Russia's MoD said ...", "According to UNIAN ...").
- `mobilize` - a call to action, donation, prayer or rallying ("Help the
  soldiers", "Go to the rally").

If a post reports and then endorses, code the author's own stance.
If a post is a list of news items, code `report` and the primary topic.
Sarcasm: code the stance the sarcasm expresses.

## Target

- `RU` - Russia, its army, government, society or "the Russians".
- `UA` - Ukraine, its army, government, society or "Ukrainians".
- `WEST` - the US, EU, NATO, Germany, other Western actors.
- `OTHER` - everyone else, or a general statement about the war without an actor.

## Hard cases

- "Ukraine says 5 killed" in a Russian channel: code `C1` (the topic is a
  Russian strike), stance `report`, target `UA` (the claim comes from Ukraine).
- "Russia says it hit a military target" in a Ukrainian channel: `C1` or
  `C2` depending on the blame the post discusses, stance `report`.
- A post blaming "both sides" for deaths: use `S2`, stance `contest` if it
  rejects a one-sided account.
- Air-raid alerts, casualty tickers and drone warnings with no argument:
  `C1`/`C2` by whom the warning is about, stance `report`.
- Ads, tech, sports, Iran or other wars: `O`.
