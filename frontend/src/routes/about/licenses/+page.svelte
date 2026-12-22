<script lang="ts">
	import { onMount } from 'svelte';
	import IconExternal from '~icons/lucide/external-link';
	import { ATTRIBUTIONS, GROUPS, LICENSES, type Group, type License } from '#lib/attributions.js';
	import FilterChips from '#lib/FilterChips.svelte';
	import { word } from '#lib/geo/words.js';
	import { highlightWords } from '#lib/highlight.js';
	import MapCredit from '#lib/licenses/MapCredit.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { keepInUrl } from '#lib/navigate.js';
	import { m } from '#lib/paraglide/messages.js';
	import { QUIET } from '#lib/profile/buttons.js';
	import SearchField from '#lib/SearchField.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';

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

	let q = $state('');
	let group = $state<Group | 'all'>('all');
	let ready = $state(false);
	// The page is prerendered, so its address is read in the browser only.
	onMount(() => {
		const params = new URLSearchParams(location.search);
		q = params.get('q') ?? '';
		group = GROUPS.find((known) => known === params.get('group')) ?? 'all';
		ready = true;
	});
	$effect(() => (ready ? keepInUrl({ q: [q.trim(), ''], group: [group, 'all'] }) : undefined));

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
		{#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}
	{/each}
{/snippet}

{#key localeState.value}
	<SeoHead title={m.aboutLicenses()} description={m.aboutLicensesText()} path="/about/licenses" />

	<main class="licenses">
		<h1>{m.aboutLicenses()}</h1>
		<p class="lead">{m.aboutLicensesText()}</p>
		<MapCredit />

		<SearchField
			bind:value={q}
			bind:input={field}
			label={m.licensesSearch()}
			found={m.toolsCount({ count, total: ATTRIBUTIONS.length })}
			class="mt-8 mb-3"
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

		{#each shown as { id, items } (id)}
			<h2 class="group-title">{LABELS[id]()}</h2>
			<ul class="entries">
				{#each items as { name, url, licenses, note } (name)}
					<li>
						<a class="name" href={url} target="_blank" rel="noopener noreferrer">
							<span>{@render marked(name)}</span>
							<IconExternal aria-hidden="true" />
						</a>
						<p class="use">{@render marked(word(note, localeState.value))}</p>
						<p class="terms">
							{#each licenses as license (license)}
								{const text = $derived(LICENSES[license])}
								{#if text}
									<a href={text} target="_blank" rel="noopener noreferrer">{license}</a>
								{:else}
									<span>{termsOf(license)}</span>
								{/if}
							{/each}
						</p>
					</li>
				{/each}
			</ul>
		{:else}
			<div class="nothing" role="status">
				<p class="font-bold text-[var(--strong)]">
					{q.trim() ? m.docsNothing({ query: q.trim() }) : m.toolsCount({ count, total: 0 })}
				</p>
				<button type="button" class={QUIET} onclick={showAll}>{m.brandShowAll()}</button>
			</div>
		{/each}

		<SiteFooter />
	</main>
{/key}

<style>
	.licenses {
		container-type: inline-size;
		width: min(100%, 62rem);
		margin-inline: auto;
		padding: 2rem 1rem;
	}
	h1 {
		font-size: clamp(1.75rem, 1.4rem + 1.6vw, 2.5rem);
		font-weight: 800;
		line-height: 1.15;
		color: var(--strong);
	}
	.lead {
		margin-top: 0.25rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.group-title {
		margin: 1.75rem 0 0.5rem;
		font-size: 1.125rem;
		font-weight: 800;
		color: var(--strong);
	}
	.entries {
		border: 1px solid var(--line);
		border-radius: 1.125rem;
		background: var(--card);
	}
	.entries li {
		display: grid;
		grid-template-areas: 'name terms' 'use use';
		grid-template-columns: minmax(0, 1fr) auto;
		column-gap: 1rem;
		padding: 0.25rem 1rem 0.75rem;
		line-height: 1.5;
	}
	.entries li + li {
		border-top: 1px solid var(--line);
	}
	.name {
		grid-area: name;
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		min-height: 2.75rem;
		justify-self: start;
		font-weight: 700;
		line-height: 1.3;
		color: var(--strong);
	}
	.name :global(svg) {
		width: 0.875rem;
		height: 0.875rem;
		flex: none;
		color: var(--muted);
	}
	.name:hover,
	.name:hover :global(svg) {
		color: var(--accent);
	}
	.use {
		grid-area: use;
		color: var(--muted);
	}
	.terms {
		grid-area: terms;
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		align-content: start;
		column-gap: 0.75rem;
		font-size: 0.875rem;
		text-align: right;
		color: var(--muted);
	}
	.terms > * {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
	}
	.terms a {
		justify-content: flex-end;
		min-width: 2.75rem;
		color: var(--accent);
		text-decoration: underline;
		text-underline-offset: 2px;
	}
	.terms a:hover {
		text-decoration-thickness: 2px;
	}
	mark {
		border-radius: 0.3em;
		padding: 0 0.12em;
		background: color-mix(in srgb, var(--accent) 24%, transparent);
		color: inherit;
	}
	.nothing {
		display: grid;
		justify-items: center;
		gap: 0.75rem;
		margin-top: 1.5rem;
		padding: 1.5rem 1.125rem;
		border: 1px dashed var(--line);
		border-radius: 1.125rem;
		text-align: center;
	}
	@container (min-width: 44rem) {
		.entries li {
			grid-template-areas: 'name use terms';
			grid-template-columns: minmax(0, 15rem) minmax(0, 1fr) minmax(7rem, auto);
			column-gap: 1.5rem;
			padding-block: 0.25rem;
		}
		.use {
			padding-block: 0.65rem;
		}
	}
</style>
