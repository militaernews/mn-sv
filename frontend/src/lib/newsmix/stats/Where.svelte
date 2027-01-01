<script lang="ts">
	/** Where the channels are from, which languages they write in and what kind they are. Every
	 *  row opens those channels in the list. */
	import IconBrief from '~icons/lucide/book-open-text';
	import IconVerified from '~icons/lucide/badge-check';
	import FilterChips from '#lib/FilterChips.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { categoryLabel, isCategory } from '../analysis.js';
	import { full } from '../format.js';
	import { KIND_ICONS } from '../kinds.js';
	import { languageLabel } from '../languages.js';
	import { codeToFlag, isCountryCode, regionFlag, regionName } from '../regions.js';
	import Bars, { type Bar } from './Bars.svelte';
	import { weekChange, type Coverage } from './figures.js';
	import Panel from './Panel.svelte';

	interface Props {
		id: string;
		overview: Coverage;
	}
	let { id, overview }: Props = $props();

	const VIEWS = ['countries', 'languages', 'kinds'] as const;
	const ORDERS = ['posts', 'change', 'channels'] as const;
	const locale = $derived(localeState.value);
	const n = (value: number) => full(value, locale);
	const percent = $derived(
		new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 })
	);
	const signed = $derived(
		new Intl.NumberFormat(locale, {
			style: 'percent',
			maximumFractionDigits: 0,
			signDisplay: 'exceptZero'
		})
	);

	let view = $state<(typeof VIEWS)[number]>('countries');
	let order = $state<(typeof ORDERS)[number]>('posts');

	const named = $derived(
		overview.regions
			.filter((row) => row.region)
			.map((row) => ({ ...row, change: weekChange(row.weeks) }))
	);
	/** Without collected posts there is nothing but the number of channels. */
	const posted = $derived(named.some((row) => row.posts > 0));
	const by = $derived(posted ? order : 'channels');
	const countries = $derived.by((): Bar[] => {
		const value = (row: (typeof named)[number]) =>
			by === 'posts' ? row.posts : by === 'change' ? row.change : row.sources;
		return named
			.filter((row) => value(row) !== null)
			.toSorted((a, b) => (value(b) ?? 0) - (value(a) ?? 0) || b.sources - a.sources)
			.map((row) => {
				const name = regionName(row.region, locale);
				return {
					id: row.region,
					label: name,
					flag: regionFlag(row.region),
					value: value(row),
					text:
						by === 'change' && row.change !== null ? signed.format(row.change) : n(value(row) ?? 0),
					note: by === 'channels' ? null : m.statsFeedsNote({ count: n(row.sources) }),
					weeks: posted ? row.weeks : undefined,
					// The list knows countries by their flag, the figures by their code.
					href: `/newsmix?${new URLSearchParams({
						region: isCountryCode(row.region) ? codeToFlag(row.region) : row.region
					})}`,
					title: m.statsOpenRegion({ region: name })
				};
			});
	});
	/** The country whose week differs most from its usual ones. */
	const loudest = $derived(
		named
			.filter((row) => row.change !== null && Math.abs(row.change) >= 0.25)
			.toSorted((a, b) => Math.abs(b.change!) - Math.abs(a.change!))[0]
	);

	const languages = $derived(
		overview.languages.map((row): Bar => {
			const inline = languageLabel(row.language, locale, true);
			return {
				id: row.language,
				label: row.language ? languageLabel(row.language, locale) : m.statsUnknown(),
				value: row.sources,
				...(row.language && {
					href: `/newsmix/language/${encodeURIComponent(row.language)}`,
					title: m.statsOpenLanguage({ language: inline })
				})
			};
		})
	);
	const kinds = $derived(
		overview.categories.map((row): Bar => {
			if (!isCategory(row.category))
				return { id: row.category, label: m.statsUnknown(), value: row.sources };
			const label = categoryLabel(row.category);
			return {
				id: row.category,
				label,
				icon: KIND_ICONS[row.category],
				value: row.sources,
				href: `/newsmix?kind=${row.category}`,
				title: m.statsOpenKind({ kind: label })
			};
		})
	);

	const says = $derived.by(() => {
		if (view === 'countries' && loudest) {
			const values = {
				name: regionName(loudest.region, locale),
				percent: percent.format(Math.abs(loudest.change!))
			};
			return loudest.change! > 0 ? m.statsWhereLouder(values) : m.statsWhereQuieter(values);
		}
		const rows = view === 'countries' ? countries : view === 'languages' ? languages : kinds;
		const first = rows.find((row) => row.href);
		if (!first || (view === 'countries' && by !== 'channels')) return null;
		return m.statsWhereLeads({
			name: first.label,
			count: n(first.value ?? 0),
			total: n(overview.sources.active)
		});
	});
</script>

{#snippet choices()}
	<FilterChips
		label={m.statsWhere()}
		options={[
			{ id: 'countries', label: m.statsCountries(), count: named.length },
			{ id: 'languages', label: m.statsLanguages(), count: overview.languages.length },
			...(kinds.some((row) => row.href)
				? [{ id: 'kinds' as const, label: m.statsKinds(), count: kinds.length }]
				: [])
		]}
		bind:value={view}
	/>
	{#if view === 'countries' && posted}
		<FilterChips
			label={m.statsSortBy()}
			options={[
				{ id: 'posts', label: m.statsByPosts() },
				{ id: 'change', label: m.statsByChange() },
				{ id: 'channels', label: m.statsByChannels() }
			]}
			small
			bind:value={order}
		/>
	{/if}
{/snippet}

<Panel {id} title={m.statsWhere()} {says} {choices}>
	{#if view === 'countries'}
		<Bars rows={countries} first={8} signed={by === 'change'}>
			{#snippet end(row)}
				{#if isCountryCode(String(row.id))}
					<a
						class="grid size-11 flex-none place-items-center rounded-full text-muted transition-[background-color,color] duration-150 hover:bg-accent-soft hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
						href="/intel/{row.id}"
						aria-label={m.statsCountryBrief({ country: row.label })}
						title={m.statsCountryBrief({ country: row.label })}
					>
						<IconBrief class="size-4" aria-hidden="true" />
					</a>
				{/if}
			{/snippet}
		</Bars>
		<p class="mt-[0.8rem] text-[0.8rem] leading-normal text-muted">{m.statsWhereHow()}</p>
	{:else if view === 'languages'}
		<Bars rows={languages} first={8} />
	{:else}
		<Bars rows={kinds} first={12} />
		{#if overview.sources.official}
			<a
				class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5 mt-3"
				href="/newsmix?official=1"
			>
				<IconVerified class="size-4" aria-hidden="true" />
				{m.statsOfficialLink({ count: n(overview.sources.official) })}
			</a>
		{/if}
	{/if}
</Panel>
