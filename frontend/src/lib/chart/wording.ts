/** The chart tool's sentences: names of types, suggestions, advice and the description. */
import type { NavIcon } from '#lib/sitePages.js';
import { m } from '#lib/paraglide/messages.js';
import IconBar from '~icons/lucide/chart-bar';
import IconColumn from '~icons/lucide/chart-column';
import IconLine from '~icons/lucide/chart-line';
import IconArea from '~icons/lucide/chart-area';
import IconStep from '~icons/lucide/chart-no-axes-column-increasing';
import IconScatter from '~icons/lucide/chart-scatter';
import IconPie from '~icons/lucide/chart-pie';
import IconHeatmap from '~icons/lucide/grid-3x3';
import { findingsOf, type Finding } from './findings.js';
import {
	rowsOf,
	seriesOf,
	type Advice,
	type ChartDoc,
	type ChartType,
	type Naming
} from './model.js';
import { valueFormat } from './scene.js';

export const TYPES: Record<ChartType, { icon: NavIcon; name: () => string; use: () => string }> = {
	bar: { icon: IconBar, name: m.chTypeBar, use: m.chForBar },
	column: { icon: IconColumn, name: m.chTypeColumn, use: m.chForColumn },
	line: { icon: IconLine, name: m.chTypeLine, use: m.chForLine },
	area: { icon: IconArea, name: m.chTypeArea, use: m.chForArea },
	step: { icon: IconStep, name: m.chTypeStep, use: m.chForStep },
	scatter: { icon: IconScatter, name: m.chTypeScatter, use: m.chForScatter },
	pie: { icon: IconPie, name: m.chTypePie, use: m.chForPie },
	heatmap: { icon: IconHeatmap, name: m.chTypeHeatmap, use: m.chForHeatmap }
};

export const naming = (): Naming => ({
	series: (number) => m.chSeriesN({ number }),
	row: (number) => m.chRowN({ number }),
	rest: m.chOther(),
	total: m.chTotal()
});

const signed = (locale: string, share: number) =>
	new Intl.NumberFormat(locale, {
		style: 'percent',
		signDisplay: 'exceptZero',
		maximumFractionDigits: 0
	}).format(share);

export function findingText(finding: Finding, doc: ChartDoc, locale: string): string {
	const say = valueFormat(doc, locale, 'value' in finding ? finding.value : 0);
	const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
	switch (finding.id) {
		case 'leader':
			return finding.share === null
				? m.chFindLeaderPlain({ name: finding.name, value: say(finding.value) })
				: m.chFindLeader({
						name: finding.name,
						value: say(finding.value),
						share: new Intl.NumberFormat(locale, {
							style: 'percent',
							maximumFractionDigits: 0
						}).format(finding.share)
					});
		case 'lead':
			return m.chFindLead({
				name: finding.name,
				other: finding.other,
				times: number.format(finding.times)
			});
		case 'sum':
			return m.chFindSum({ value: say(finding.value) });
		case 'change': {
			const parts = { name: finding.name, from: say(finding.from), to: say(finding.to) };
			return finding.share === null
				? m.chFindChangePlain(parts)
				: m.chFindChange({ ...parts, share: signed(locale, finding.share) });
		}
		case 'peak':
			return m.chFindPeak({
				name: finding.name,
				value: say(finding.value),
				place: finding.place
			});
	}
}

export function adviceText(advice: Advice): string {
	const count = advice.count ?? 0;
	const [a, b] = advice.names ?? ['', ''];
	switch (advice.id) {
		case 'notNumbers':
			return m.chTipNumbers({ count });
		case 'betterType':
			return m.chTipType({ type: advice.type ? TYPES[advice.type].name() : '' });
		case 'manySlices':
			return m.chTipSlices({ count });
		case 'manyBars':
			return m.chTipBars({ count });
		case 'manySeries':
			return m.chTipSeries({ count });
		case 'longNames':
			return m.chTipNames();
		case 'alike':
			return m.chTipAlike({ a, b });
		case 'faint':
			return m.chTipFaint({ name: a });
		case 'noTitle':
			return m.chTipTitle();
		case 'noSource':
			return m.chTipSource();
	}
}

const MOST_ROWS = 15;

/** What the picture shows, for screen readers and as alternative text of a post. */
export function describe(doc: ChartDoc, locale: string): string {
	const names = naming();
	const series = seriesOf(doc, names);
	const rows = rowsOf(doc, series, names);
	const say = valueFormat(doc, locale, 0);
	const facts = findingsOf(doc, names).map((finding) => findingText(finding, doc, locale));
	const figures = rows.slice(0, MOST_ROWS).map((row) => {
		const values = series.flatMap((one, i) => {
			const value = row.values[i];
			if (value === null) return [];
			return [series.length > 1 ? `${one.name} ${say(value)}` : say(value)];
		});
		return `${row.name}: ${values.join(', ')}`;
	});
	const parts = [
		TYPES[doc.type].name(),
		doc.title.trim(),
		doc.subtitle.trim(),
		...facts,
		figures.join('; ') + (rows.length > MOST_ROWS ? ' …' : ''),
		doc.source.trim()
	];
	// A finding used as the line below the title would otherwise be read out twice.
	return [...new Set(parts)]
		.filter(Boolean)
		.map((part) => (/[.!?…]$/.test(part) ? part : `${part}.`))
		.join(' ');
}
