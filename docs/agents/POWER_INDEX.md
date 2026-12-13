# MNPX - MilitärNews Power Index

A reproducible, transparent composite index of national military power, worked out
for Germany. Six pillars scored 0-100 against absolute anchors (not ranks), then
weighted. This document records the analysis, its evidence and its limits.

## Sources

| Source                            | Status                                                    | Germany-relevant evidence                                                                                                                                                                                                                                                                                                                                                          |
| --------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The Military Balance 2024 (IISS)  | Read (554 pages extracted)                                | 181,000 active personnel (3rd in Europe after Türkiye 355,200 and France 203,850); USD 63.7bn defence spending 2023, 2nd in Europe behind the UK (73.5) and ahead of France (60.0); 2.8% of planned global defence spending; Europe's regional total USD 388bn; European Sky Shield Initiative "promoted by Germany"; Rheinmetall ramping; first national security strategy (2023) |
| SIPRI Yearbook 2026 summary       | Read                                                      | Germany USD 114bn in 2025, 4th worldwide (US 954, China 336, Russia 190), +24% year on year; world total USD 2,887bn (+2.9%); arms exports 5.7% of the global total, 4th supplier (+15%), 2nd supplier to Israel (31%); NATO's 5%-of-GDP goal by 2035                                                                                                                              |
| EDA Defence Data 2025-2026        | Read                                                      | EU-27 total €418bn in 2025, 2.2% of GDP, +20% since 2024, projected €454bn (2.4%) in 2026; equipment >28% of spending; 24 member states increased real spending                                                                                                                                                                                                                    |
| US 2026 NDS implementation update | **Not retrievable** (Access Denied from this environment) | Not counted as evidence                                                                                                                                                                                                                                                                                                                                                            |

Caveats: spending is not capability, and the sources do not contain GDP or
personnel for every country. Values not in the sources are marked _(external
estimate)_.

## Pillars

| #   | Pillar                  | Weight | Formula / anchor                                                                                 | Rationale                                                                |
| --- | ----------------------- | -----: | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| 1   | Defence outlays         |    25% | `100·√(spend/1000)`, USD bn                                                                      | Square root separates budgets without one superpower flattening everyone |
| 2   | Force size              |    10% | `100·min(1, personnel/2,000,000)`                                                                | Mass matters, less than money                                            |
| 3   | Industrial strength     |    15% | `100·(export share/42)` (US = 42%)                                                               | Exports are comparable, quantified proof of industry                     |
| 4   | Technology & innovation |    15% | Rubric: 100 full-spectrum / 75 broad / 50 niches / 25 buyers                                     | Least data-driven, flagged as such                                       |
| 5   | Economic backing        |    20% | `100·√(GDP/30)`, USD trn                                                                         | What a state can mobilise over years                                     |
| 6   | Strategic position      |    15% | Rubric: 100 superpower / 80 nuclear+global / 60 alliance core / 45 ally / 30 member / 15 neutral | Alliances, basing and nuclear posture                                    |

## Germany's computation

| Pillar              | Raw evidence                                                                                            |                Score |       Weighted |
| ------------------- | ------------------------------------------------------------------------------------------------------- | -------------------: | -------------: |
| Defence outlays     | USD 114bn (SIPRI 2025)                                                                                  |    100·√0.114 = 33.8 |           8.44 |
| Force size          | 181,000 (IISS)                                                                                          |    100·0.181/2 = 9.1 |           0.91 |
| Industrial strength | 5.7% export share (SIPRI)                                                                               |    100·5.7/42 = 13.6 |           2.04 |
| Technology          | World-class land systems and submarines; no own nuclear deterrent; US-dependent strategic reach and ISR |                   65 |           9.75 |
| Economic backing    | GDP ≈ USD 4.7trn _(external estimate)_                                                                  | 100·√(4.7/30) = 39.6 |           7.92 |
| Strategic position  | NATO core, hosts US nuclear sharing, EU leader, leads ESSI                                              |                   60 |           9.00 |
|                     |                                                                                                         |             **MNPX** | **38.0 / 100** |

## Calibration

Same formulas and anchors; personnel and GDP marked estimates where not in the sources.

| Country        | Outlays | Personnel | Exports | Tech |  GDP | Strategy | MNPX |
| -------------- | ------: | --------: | ------: | ---: | ---: | -------: | ---: |
| United States  |    97.7 |        66 |     100 |  100 | 98.3 |      100 | 95.7 |
| China          |    58.0 |       100 |    13.3 |   85 | 79.6 |       85 | 67.9 |
| Russia         |    43.6 |        55 |    16.2 |   65 | 27.1 |       90 | 47.5 |
| France         |    26.1 |      10.2 |    23.3 |   72 | 32.7 |       78 | 40.1 |
| United Kingdom |    29.8 |       7.2 |     8.1 |   70 | 35.6 |       75 | 38.3 |
| Germany        |    33.8 |       9.1 |    13.6 |   65 | 39.6 |       60 | 38.0 |
| Italy          |    21.9 |       8.0 |    12.1 |   55 | 28.3 |       55 | 30.3 |
| Poland         |    21.6 |       5.0 |     0.2 |   35 | 17.3 |       45 | 21.4 |

## Sensitivity

- Equal weights: Germany 36.8 (barely moves).
- Spending-heavy (50% outlays): 36.6.
- Technology +25 points: 41.9.
- GDP ±10%: ±0.8.

The score is robust to weights but sensitive to the qualitative pillars.

## Limitations

- The US NDS update could not be read here, so US-side burden-sharing assumptions are unverified.
- Pillars 4 and 6 are explicit rubrics, not measurements.
- GDP and non-European personnel figures are external estimates, not from the attached documents.
- Spending is commitments, not deployable capability: readiness, stocks and sustainment are missing from every source.

## Relation to Newsmix

Newsmix collects Telegram channel data (regions, languages, posts, citations,
subscribers) - an information-space signal, not state power. It can contribute an
_attention/coverage_ dimension (how visible and cross-cited a country's sources
are, plus the Intel stability score) but never the hard-power inputs, which come
from IISS/SIPRI/EDA and economic data.
