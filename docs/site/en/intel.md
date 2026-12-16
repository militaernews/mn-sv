---
title: Intel
description: What Newsmix collects by region, on a world map
section: tools
order: 9
icon: map
app: /intel
---

Intel shows what Newsmix is collecting right now as a world map. It reads the same figures as the [Newsmix statistics](newsmix.md) and needs no account.

## The map

Every country is shaded by how many active sources are filed under it - the darker the colour, the more channels are collected there. A bubble sits on each country with its source count, and the biggest regions pulse. Hover a country to see its name and count.

## The figures

Above the map:

- **Sources** - all tracked channels, and how many are active.
- **Regions** - the number of countries with at least one source.
- **Posts collected** - everything the sources published, and how much of it went out to a feed.

## Top channels

The feed lists the channels behind the most collected posts, either for the last 30 days or of all time. The bar shows a channel's share of the busiest one; click a name to open its channel page.

> [!NOTE]
> When the data service cannot be reached, Intel shows the map without figures instead of an error page.

## The MNPX power index

Every country page shows a **MNPX** score (MilitärNews Power Index): a 0-100 composite of published hard-power figures, not a measurement of a country's strength. Nine pillars are scored against absolute anchors and weighted:

| Pillar             | Weight | From                                               |
| ------------------ | -----: | -------------------------------------------------- |
| Defence outlays    |    22% | SIPRI military spending, USD bn, square-root scale |
| Force size         |     8% | Active personnel, capped at two million            |
| Arms exports       |    12% | Share of global exports, US = 42%                  |
| Technology         |    12% | Rubric: full-spectrum, broad, niches, buyer        |
| Economy            |    15% | GDP in USD trn, square-root scale                  |
| Fiscal health      |    10% | Government debt and trade balance                  |
| Society            |     6% | Income inequality (Gini)                           |
| Press freedom      |     6% | Press-freedom score                                |
| Strategic position |     9% | Rubric: alliance, basing and nuclear posture       |

Spending, exports and European personnel come from SIPRI and the IISS Military Balance; GDP, debt, trade, inequality, press freedom, non-European personnel and the two rubrics are estimates. A pillar without figures is left out and its weight is shared among the rest, so a country with fewer known figures is scored on fewer pillars - compare scores within a country's own record with that in mind.

The score is honest about what it is: spending is not capability, the rubrics are judgement, and readiness, stocks and sustainment are missing from every source. Treat MNPX as an order of magnitude and a way to compare countries on the same formula, not as a verdict.

### Where the MNPX figures come from

- **Defence outlays**: SIPRI military expenditure data (USD bn).
- **Arms exports**: SIPRI arms transfers, share of the global total.
- **Force size**: IISS, The Military Balance, active personnel (European countries).
- **GDP and inequality**: the World Bank (current US$ GDP, Gini index), latest available year.
- **Government debt and trade balance**: the World Bank (central-government debt where reported, exports minus imports for the balance).
- **Press freedom and non-European personnel**: external estimates from public press-freedom and military data.
- **Technology and strategic position**: explicit rubrics, not measurements.

Every pillar is clamped to 0-100 against absolute anchors, and a missing pillar's weight is shared by the rest. The bands published with the scores come from perturbing all weights by ±25% (200 seeded draws).
