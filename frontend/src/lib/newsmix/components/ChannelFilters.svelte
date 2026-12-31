<script lang="ts">
	/** What the list can be narrowed to. Every choice says how many channels it would leave and
	 *  draws that as a bar, so the groups double as an overview of what Newsmix follows. The
	 *  choices are links: each one is an address, and "back" takes it off again. */
	import IconBadgeCheck from '~icons/lucide/badge-check';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { categoryLabel, isCategory } from '#lib/newsmix/analysis.js';
	import { full } from '#lib/newsmix/format.js';
	import { KIND_ICONS } from '#lib/newsmix/kinds.js';
	import { languageLabel } from '#lib/newsmix/languages.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import type { ChannelQuery } from '#lib/newsmix/query.js';
	import type { ChannelFacets, Facet } from '#lib/newsmix/types.js';

	interface Props {
		facets: ChannelFacets;
		query: ChannelQuery;
		/** The address of the list with one part of the query changed. */
		href: (patch: Partial<ChannelQuery>) => string;
	}
	let { facets, query, href }: Props = $props();
	const uid = $props.id();

	const locale = $derived(localeState.value);

	type Key = 'region' | 'kind' | 'lang';
	const groups = $derived([
		{ key: 'region' as Key, title: m.nmCountries(), facets: facets.regions, first: 7 },
		{ key: 'kind' as Key, title: m.nmKinds(), facets: facets.kinds, first: 6 },
		{ key: 'lang' as Key, title: m.nmLanguages(), facets: facets.languages, first: 5 }
	]);
	let opened = $state<Record<Key, boolean>>({ region: false, kind: false, lang: false });

	/** The first few, and always the one that is chosen. */
	function shown(all: Facet[], first: number, key: Key): Facet[] {
		if (opened[key] || all.length <= first + 1) return all;
		return all.filter((facet, i) => i < first || facet.value === query[key]);
	}

	function name(key: Key, value: string): string {
		if (key === 'region') return regionName(value, locale);
		if (key === 'kind') return isCategory(value) ? categoryLabel(value) : value;
		return languageLabel(value, locale);
	}
	const most = (all: Facet[]) => Math.max(1, ...all.map((facet) => facet.count));
</script>

<div class="filters">
	{#each groups as group (group.key)}
		{const top = $derived(most(group.facets))}
		{const list = $derived(shown(group.facets, group.first, group.key))}
		{#if group.facets.length > 1}
			<section aria-label={group.title}>
				<h3>{group.title}</h3>
				<ul id="{uid}-facet-{group.key}">
					{#each list as facet (facet.value)}
						{const on = $derived(query[group.key] === facet.value)}
						{const label = $derived(name(group.key, facet.value))}
						{const Icon = $derived(
							group.key === 'kind' && isCategory(facet.value) ? KIND_ICONS[facet.value] : null
						)}
						<li>
							<a
								href={href({ [group.key]: on ? '' : facet.value })}
								data-sveltekit-reset="false"
								class={['choice', !facet.count && !on && 'none']}
								aria-current={on ? 'true' : undefined}
								aria-label={m.nmFilterMatches({ name: label, count: full(facet.count, locale) })}
								style:--share={facet.count / top}
							>
								{#if Icon}<Icon class="size-4 shrink-0" aria-hidden="true" />
								{:else if group.key === 'region'}
									<span class="sign" aria-hidden="true">{regionFlag(facet.value) ?? '·'}</span>
								{/if}
								<span class="what">{label}</span>
								<span class="count">{full(facet.count, locale)}</span>
							</a>
						</li>
					{/each}
				</ul>
				{#if group.facets.length > group.first + 1}
					<button
						type="button"
						class="more"
						aria-expanded={opened[group.key]}
						aria-controls="{uid}-facet-{group.key}"
						onclick={() => (opened[group.key] = !opened[group.key])}
					>
						{opened[group.key]
							? m.intelShowLess()
							: m.intelShowAll({ count: String(group.facets.length) })}
					</button>
				{/if}
			</section>
		{/if}
	{/each}

	{#if facets.official || query.official}
		<a
			href={href({ official: !query.official })}
			data-sveltekit-reset="false"
			class="choice alone"
			aria-current={query.official ? 'true' : undefined}
			style:--share={0}
		>
			<IconBadgeCheck class="size-4 shrink-0" aria-hidden="true" />
			<span class="what">{m.nmFilterOfficial()}</span>
			<span class="count">{full(facets.official, locale)}</span>
		</a>
	{/if}
</div>

<style>
	.filters {
		display: grid;
		gap: 1.1rem;
	}
	h3 {
		margin-bottom: 0.3rem;
		padding-left: 0.65rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
	}
	ul {
		display: grid;
		gap: 2px;
	}
	.choice {
		position: relative;
		display: flex;
		min-height: 2.1rem;
		align-items: center;
		gap: 0.55rem;
		overflow: hidden;
		border-radius: 0.6rem;
		padding: 0.2rem 0.65rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--ink);
		isolation: isolate;
		transition:
			background-color 150ms ease,
			color 150ms ease,
			opacity 150ms ease;
	}
	/* The bar behind the row: its share of the largest group. */
	.choice::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		border-radius: inherit;
		background: color-mix(in srgb, var(--accent) 13%, transparent);
		transform: scaleX(var(--share));
		transform-origin: left;
		transition: transform 300ms cubic-bezier(0.2, 0.8, 0.3, 1);
	}
	.choice:hover {
		background: color-mix(in srgb, var(--accent) 9%, transparent);
		color: var(--strong);
	}
	.choice:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	.choice[aria-current] {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.choice[aria-current]::before {
		opacity: 0;
	}
	.none {
		opacity: 0.45;
	}
	.sign {
		width: 1.25rem;
		flex: none;
		text-align: center;
	}
	.what {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.count {
		flex: none;
		font-size: 0.8rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.choice[aria-current] .count {
		color: inherit;
	}
	.alone {
		border: 1px solid var(--line);
	}
	.more {
		min-height: 2rem;
		padding-inline: 0.65rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--accent);
	}
	.more:hover {
		text-decoration: underline;
	}
	@media (pointer: coarse) {
		.choice,
		.more {
			min-height: 2.75rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.choice,
		.choice::before {
			transition: none;
		}
	}
</style>
