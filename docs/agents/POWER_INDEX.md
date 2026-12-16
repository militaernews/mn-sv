# MNPX - MilitärNews Power Index

A reproducible, transparent composite index of national military power, worked out
for Germany. Nine pillars scored 0-100 against absolute anchors (not ranks), then
weighted. This document records the analysis, its evidence and its limits.
`frontend/src/lib/intel/power.ts` is the source of truth: the figures, weights and
formulas below are the ones it computes, and `powerSensitivity()` produces the band
quoted in the sensitivity section.

## Sources

| Source                            | Status                                                    | Germany-relevant evidence                                                                                                                                                                                                                                                                                                                                                          |
| --------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The Military Balance 2024 (IISS)  | Read (554 pages extracted)                                | 181,000 active personnel (3rd in Europe after Türkiye 355,200 and France 203,850); USD 63.7bn defence spending 2023, 2nd in Europe behind the UK (73.5) and ahead of France (60.0); 2.8% of planned global defence spending; Europe's regional total USD 388bn; European Sky Shield Initiative "promoted by Germany"; Rheinmetall ramping; first national security strategy (2023) |
| SIPRI Yearbook 2026 summary       | Read                                                      | Germany USD 114bn in 2025, 4th worldwide (US 954, China 336, Russia 190), +24% year on year; world total USD 2,887bn (+2.9%); arms exports 5.7% of the global total, 4th supplier (+15%), 2nd supplier to Israel (31%); NATO's 5%-of-GDP goal by 2035                                                                                                                              |
| EDA Defence Data 2025-2026        | Read                                                      | EU-27 total €418bn in 2025, 2.2% of GDP, +20% since 2024, projected €454bn (2.4%) in 2026; equipment >28% of spending; 24 member states increased real spending                                                                                                                                                                                                                    |
| US 2026 NDS implementation update | **Not retrievable** (Access Denied from this environment) | Not counted as evidence                                                                                                                                                                                                                                                                                                                                                            |
| World Bank API                    | Read (api.worldbank.org, 16 December 2026)                | GDP and Gini index per country, latest available year. The API's WAF blocks multi-country requests from this host; bulk `country/all` responses are filtered locally. The fiscal pillar uses the central-government debt where reported (27 countries) and the exports-minus-imports balance; the Intel page also shows trade openness, which is not a pillar input.               |

Caveats: spending is not capability, and the sources do not contain GDP or
personnel for every country. Values not in the sources are marked _(external
estimate)_. Government debt, trade balance, Gini and press freedom are
_(external estimate)_ throughout, from public macroeconomic and press-freedom data.

## Pillars

Every pillar is clamped to 0-100. `root(x, anchor) = 100·√(max(0,x)/anchor)`.

| #   | Pillar                  | Weight | Formula / anchor                                                                                 | Rationale                                                                |
| --- | ----------------------- | -----: | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| 1   | Defence outlays         |    22% | `root(spend, 1000)` USD bn                                                                       | Square root separates budgets without one superpower flattening everyone |
| 2   | Force size              |     8% | `100·min(1, personnel/2,000,000)`                                                                | Mass matters, less than money                                            |
| 3   | Arms exports            |    12% | `100·(export share/42)` (US = 42%)                                                               | Exports are comparable, quantified proof of industry                     |
| 4   | Technology & innovation |    12% | Rubric: 100 full-spectrum / 75 broad / 50 niches / 25 buyers                                     | Least data-driven, flagged as such                                       |
| 5   | Economic backing        |    15% | `root(GDP, 30)` USD trn                                                                          | What a state can mobilise over years                                     |
| 6   | Fiscal health           |    10% | mean of `clamp(100-debt)` and `clamp(50+5·trade)` (% of GDP)                                     | Debt service and external balance constrain procurement                  |
| 7   | Society                 |     6% | `clamp(100-2·Gini)`                                                                              | A cohesive society mobilises; inequality erodes legitimacy               |
| 8   | Press freedom           |     6% | `clamp(press)`                                                                                   | Openness is a governance-quality proxy                                   |
| 9   | Strategic position      |     9% | Rubric: 100 superpower / 80 nuclear+global / 60 alliance core / 45 ally / 30 member / 15 neutral | Alliances, basing and nuclear posture                                    |

The weights sum to 1. A pillar without figures is left out and its weight is
redistributed over the scored ones, so a country with fewer known figures is
scored on fewer pillars - which is stated next to the score.

## Germany's computation

| Pillar             | Raw evidence                                                                                            |                Score | Weighted |
| ------------------ | ------------------------------------------------------------------------------------------------------- | -------------------: | -------: |
| Defence outlays    | USD 114bn (SIPRI 2025)                                                                                  |    100·√0.114 = 33.8 |     7.43 |
| Force size         | 181,000 (IISS)                                                                                          |    100·0.181/2 = 9.1 |     0.72 |
| Arms exports       | 5.7% export share (SIPRI)                                                                               |    100·5.7/42 = 13.6 |     1.63 |
| Technology         | World-class land systems and submarines; no own nuclear deterrent; US-dependent strategic reach and ISR |                   65 |     7.80 |
| Economic backing   | GDP ≈ USD 4.7trn _(external estimate)_                                                                  | 100·√(4.7/30) = 39.6 |     5.94 |
| Fiscal health      | Debt 63% of GDP, trade +5.5% _(estimates)_                                                              |                 57.3 |     5.73 |
| Society            | Gini 32 _(estimate)_                                                                                    |                   36 |     2.16 |
| Press freedom      | Score 82 _(estimate)_                                                                                   |                   82 |     4.92 |
| Strategic position | NATO core, hosts US nuclear sharing, EU leader, leads ESSI                                              |                   60 |     5.40 |
|                    |                                                                                                         |             **MNPX** | **41.7** |

## Calibration

Same formulas and anchors; personnel and GDP marked estimates where not in the sources.
`Band` is the 5-95% range when every weight is perturbed by ±25%.

| Country        | MNPX | Band        |
| -------------- | ---: | ----------- |
| United States  | 81.6 | 79.2 - 83.5 |
| China          | 62.3 | 60.3 - 64.4 |
| Russia         | 47.0 | 45.7 - 48.7 |
| Germany        | 43.0 | 41.5 - 44.4 |
| France         | 41.5 | 39.8 - 43.0 |
| India          | 40.4 | 38.8 - 42.1 |
| Japan          | 38.4 | 36.6 - 40.1 |
| South Korea    | 37.8 | 36.1 - 39.5 |
| United Kingdom | 37.5 | 35.8 - 39.2 |
| Israel         | 33.3 | 31.2 - 35.2 |
| Italy          | 32.9 | 31.6 - 34.1 |
| Türkiye        | 29.4 | 27.8 - 31.0 |

## Sensitivity

- Weight perturbation (±25%, 200 seeded draws): the band above; Germany 41.5 - 44.4
  around 43.0, so the country order among neighbours is not resolved by the weights alone.
- Equal weights (all nine pillars 1/9): the ranking keeps the top three; mid-table moves by
  a few points.
- The score is robust to weights but sensitive to the qualitative pillars: technology and
  strategy together carry 21% and are rubric judgements, not measurements.

## Limitations

- The US NDS update could not be read here, so US-side burden-sharing assumptions are unverified.
- Pillars 4 and 9 are explicit rubrics, not measurements; pillars 6-8 are external estimates.
- GDP and Gini come from the World Bank API; debt, trade, press freedom, non-European personnel are external estimates, not from the attached documents.
- Spending is commitments, not deployable capability: readiness, stocks and sustainment are missing from every source.
- The score is a weighted mean over available pillars, so countries with fewer figures are not strictly comparable with fully scored ones.

## Relation to Newsmix

Newsmix collects Telegram channel data (regions, languages, posts, citations,
subscribers) - an information-space signal, not state power. It can contribute an
_attention/coverage_ dimension (how visible and cross-cited a country's sources
are, plus the Intel stability score) but never the hard-power inputs, which come
from IISS/SIPRI/EDA and economic data.
