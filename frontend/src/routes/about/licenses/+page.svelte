<script lang="ts">
	import IconExternal from '~icons/lucide/external-link';
	import { building } from '$app/env';
	import { page } from '$app/state';
	import { ATTRIBUTIONS, GROUPS, LICENSES, type Group, type License } from '#lib/attributions.js';
	import FilterChips from '#lib/FilterChips.svelte';
	import { word } from '#lib/geo/words.js';
	import { highlightWords } from '#lib/highlight.js';
	import MapCredit from '#lib/licenses/MapCredit.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { keepInUrl } from '#lib/navigate.js';
	import { m } from '#lib/paraglide/messages.js';
	import { QUIET } from '#lib/profile/buttons.js';
	import EmptyState from '#lib/EmptyState.svelte';
	import PageHeader from '#lib/PageHeader.svelte';
	import PageShell from '#lib/PageShell.svelte';
	import SearchField from '#lib/SearchField.svelte';
	import SeoHead from '#lib/SeoHead.svelte';

	const LABELS: Record<Group, () => string> = {
		data: m.licensesData,
		site: m.licensesSite,
		look: m.licensesLook,
		server: m.licensesServer
	};
	/** Terms without a licence text of their own have a name in every language. */
	const TERMS: Partial<Record<License, () => string>> = {
		'Public domain': m.licensesPublicDomain,
		'Provider credits': m.licensesProviderCredit,
		'NASA open data': m.licensesNasa
	};
	const termsOf = (license: License) => TERMS[license]?.() ?? license;

	// Search params are unavailable while prerendering the page to a static file.
	const params = building ? new URLSearchParams() : page.url.searchParams;
	let q = $state(params.get('q') ?? '');
	let group = $state<Group | 'all'>(GROUPS.find((known) => known === params.get('group')) ?? 'all');
	$effect(() => keepInUrl({ q: [q.trim(), ''], group: [group, 'all'] }));

	const found = $derived.by(() => {
		const words = q.toLowerCase().split(/\s+/).filter(Boolean);
		return ATTRIBUTIONS.filter(({ name, licenses, note }) => {
			const text = [name, ...licenses.map(termsOf), word(note, localeState.value)]
				.join(' ')
				.toLowerCase();
			return words.every((part) => text.includes(part));
		});
	});
	const shown = $derived(
		GROUPS.filter((id) => group === 'all' || group === id)
			.map((id) => ({ id, items: found.filter((item) => item.group === id) }))
			.filter(({ items }) => items.length)
	);
	const count = $derived(shown.reduce((sum, { items }) => sum + items.length, 0));

	let field = $state<HTMLInputElement>();
	/** The button goes away with the empty state, so the search field takes the focus. */
	function showAll() {
		q = '';
		group = 'all';
		field?.focus();
	}
</script>

{#snippet marked(text: string)}
	{#each highlightWords(text, q) as part, index (index)}
		{#if part.hit}<mark class="rounded-[0.3em] bg-accent/25 px-[0.12em] text-inherit"
				>{part.text}</mark
			>{:else}{part.text}{/if}
	{/each}
{/snippet}

{#key localeState.value}
	<SeoHead title={m.aboutLicenses()} description={m.aboutLicensesText()} path="/about/licenses" />

	<PageShell class="@container">
		<PageHeader title={m.aboutLicenses()} lead={m.aboutLicensesText()}>
			<MapCredit />
			<SearchField
				bind:value={q}
				bind:input={field}
				label={m.licensesSearch()}
				found={m.toolsCount({ count, total: ATTRIBUTIONS.length })}
				class="mt-6 mb-3"
			/>
			<FilterChips
				options={[
					{ id: 'all', label: m.changelogAll(), count: found.length },
					...GROUPS.map((id) => ({
						id,
						label: LABELS[id](),
						count: found.filter((item) => item.group === id).length
					}))
				]}
				bind:value={group}
				label={m.licensesGroups()}
			/>
		</PageHeader>

		{#each shown as { id, items } (id)}
			<h2 class="mt-7 mb-2 text-[1.125rem] font-extrabold text-strong">{LABELS[id]()}</h2>
			<ul class="rounded-card border border-line bg-card">
				{#each items as { name, url, licenses, note } (name)}
					<li
						class="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-t border-line px-4 pt-1 pb-3 leading-normal first:border-t-0 [grid-template-areas:'name_terms'_'use_use'] @min-[44rem]:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(7rem,auto)] @min-[44rem]:gap-x-6 @min-[44rem]:py-1 @min-[44rem]:[grid-template-areas:'name_use_terms']"
					>
						<a
							class="group/name inline-flex min-h-11 items-center gap-[0.4rem] justify-self-start font-bold leading-[1.3] text-strong hover:text-accent [grid-area:name]"
							href={url}
							target="_blank"
							rel="noopener noreferrer"
						>
							<span>{@render marked(name)}</span>
							<IconExternal
								class="size-3.5 flex-none text-muted group-hover/name:text-accent"
								aria-hidden="true"
							/>
						</a>
						<p class="text-muted [grid-area:use] @min-[44rem]:py-[0.65rem]">
							{@render marked(word(note, localeState.value))}
						</p>
						<p
							class="flex flex-wrap justify-end content-start gap-x-3 text-right text-sm text-muted [grid-area:terms] [&>*]:inline-flex [&>*]:min-h-11 [&>*]:items-center"
						>
							{#each licenses as license (license)}
								{const text = $derived(LICENSES[license])}
								{#if text}
									<a
										class="min-w-11 justify-end text-accent underline underline-offset-2 hover:decoration-2"
										href={text}
										target="_blank"
										rel="noopener noreferrer">{license}</a
									>
								{:else}
									<span>{termsOf(license)}</span>
								{/if}
							{/each}
						</p>
					</li>
				{/each}
			</ul>
		{:else}
			<EmptyState
				title={q.trim() ? m.docsNothing({ query: q.trim() }) : m.toolsCount({ count, total: 0 })}
			>
				<button type="button" class={QUIET} onclick={showAll}>{m.brandShowAll()}</button>
			</EmptyState>
		{/each}
	</PageShell>
{/key}
