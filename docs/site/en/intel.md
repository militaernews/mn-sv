---
title: Intel
description: What Newsmix collects by country, on a map you can explore
section: tools
order: 9
icon: map
app: /intel
---

Intel shows what Newsmix collects, country by country, next to published defence and economic figures. It needs no account.

## The map

The row above the map decides what its colours mean:

- **Collected by Newsmix**: how many sources a country has, how much they posted in the last four weeks, and how the last seven days compare with the weeks before.
- **Published figures**: the power index, defence spending in dollars and as a share of GDP, active forces, arms exports and GDP per capita.

The note below the map says where a figure comes from. Grey countries have no figure.

- **Point at a country** to read its value. The ranking marks the same country, and the other way round.
- **Tap a country** for a card with all its figures and its newest report. Tap a figure on the card to put it on the map.
- **Press a colour in the scale** to see only the countries of that class.
- **Move the map** with the mouse, two fingers or the buttons, or jump to a part of the world with the row below it.

The address keeps the figure, the part of the world and the country, so you can share what you see.

## Your countries

The star on a card or a country page puts a country on your list. Its newest report then stands on the Intel page, marked as new until you open the country. The list holds up to 12 countries and stays in your browser; the [settings](/settings) show it and can clear it.

## Stories and reports

**Latest stories** are events that several channels reported. Every channel has a line that shows how long it took after the first one.

**Latest reports** lists the newest posts, for all countries or for one. While the page is open it updates itself, and what has just come in is marked as new.

## Country pages

Every country has its own page: the countries around it, how active its channels were in the last four weeks, their newest reports and talking points, and the posts and channels behind them.

**Coverage** says how steadily the channels of a country post: from the share of sources still posting, how evenly the four weeks are filled, and the trend. It says nothing about the country itself.

For 45 countries the page also compares published figures. Each line shows all countries with that figure and marks this one. Add up to three more countries to see them side by side.

> [!NOTE]
> When the data service cannot be reached, the published figures still work on the map.

## The MNPX power index

The pages of 45 countries show an **MNPX** score (MilitärNews Power Index): a 0-100 composite of published hard-power figures, not a measurement of a country's strength. Nine pillars are scored against absolute anchors and weighted:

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
