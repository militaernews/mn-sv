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
	const choiceClass = `relative isolate flex min-h-[2.1rem] items-center gap-[0.55rem] overflow-hidden rounded-[0.6rem] px-[0.65rem] py-[0.2rem] text-[0.875rem] font-semibold text-ink transition-[background-color,color,opacity] duration-150 ease-[ease] pointer-coarse:min-h-[2.75rem] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent before:absolute before:inset-0 before:z-[-1] before:rounded-[inherit] before:bg-[color-mix(in_srgb,var(--accent)_13%,transparent)] before:origin-left before:scale-x-[var(--share)] before:transition-transform before:duration-300 before:ease-[cubic-bezier(0.2,0.8,0.3,1)] before:content-[''] motion-reduce:before:transition-none`;
</script>

<div class="grid gap-[1.1rem]">
	{#each groups as group (group.key)}
		{const top = $derived(most(group.facets))}
		{const list = $derived(shown(group.facets, group.first, group.key))}
		{#if group.facets.length > 1}
			<section aria-label={group.title}>
				<h3 class="mb-[0.3rem] pl-[0.65rem] text-[0.8rem] font-bold text-muted">{group.title}</h3>
				<ul id="{uid}-facet-{group.key}" class="grid gap-[2px]">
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
								class={[
									choiceClass,
									on
										? 'bg-accent text-accent-ink before:opacity-0'
										: 'hover:bg-[color-mix(in_srgb,var(--accent)_9%,transparent)] hover:text-strong',
									!facet.count && !on && 'opacity-45'
								]}
								aria-current={on ? 'true' : undefined}
								aria-label={m.nmFilterMatches({ name: label, count: full(facet.count, locale) })}
								style:--share={facet.count / top}
							>
								{#if Icon}<Icon class="size-4 shrink-0" aria-hidden="true" />
								{:else if group.key === 'region'}
									<span class="w-5 flex-none text-center" aria-hidden="true"
										>{regionFlag(facet.value) ?? '·'}</span
									>
								{/if}
								<span class="min-w-0 flex-1 truncate">{label}</span>
								<span
									class={[
										'flex-none text-[0.8rem] tabular-nums',
										on ? 'text-inherit' : 'text-muted'
									]}>{full(facet.count, locale)}</span
								>
							</a>
						</li>
					{/each}
				</ul>
				{#if group.facets.length > group.first + 1}
					<button
						type="button"
						class="min-h-8 px-[0.65rem] text-[0.8rem] font-bold text-accent hover:underline pointer-coarse:min-h-[2.75rem]"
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
			class={[
				choiceClass,
				'border border-line',
				query.official
					? 'bg-accent text-accent-ink before:opacity-0'
					: 'hover:bg-[color-mix(in_srgb,var(--accent)_9%,transparent)] hover:text-strong'
			]}
			aria-current={query.official ? 'true' : undefined}
			style:--share={0}
		>
			<IconBadgeCheck class="size-4 shrink-0" aria-hidden="true" />
			<span class="min-w-0 flex-1 truncate">{m.nmFilterOfficial()}</span>
			<span
				class={[
					'flex-none text-[0.8rem] tabular-nums',
					query.official ? 'text-inherit' : 'text-muted'
				]}>{full(facets.official, locale)}</span
			>
		</a>
	{/if}
</div>
