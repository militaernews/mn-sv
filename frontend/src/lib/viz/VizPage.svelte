<script lang="ts">
	/** Search with a photo, a moment of a video or words in everything the channels posted.
	 *  A picture can be dropped or pasted anywhere on the page. */
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import FilterChips from '#lib/FilterChips.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { keepInUrl } from '#lib/navigate.js';
	import { full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import { isTyping, modKey, shortcuts } from '#lib/shortcuts.svelte.js';
	import type { CollectionInfo } from './CollectionInfo.js';
	import DropZone from './components/DropZone.svelte';
	import Meaning from './components/Meaning.svelte';
	import PastSearches from './components/PastSearches.svelte';
	import Results from './components/Results.svelte';
	import Stage from './components/Stage.svelte';
	import WordSearch from './components/WordSearch.svelte';
	import { desk } from './desk.svelte.js';
	import { TROUBLE_TEXT, collectionName } from './names.js';
	import { getTelegramWebApp, useMainButton } from './telegram.js';

	let { collections }: { collections: CollectionInfo[] } = $props();

	const total = $derived(collections.reduce((sum, { count }) => sum + count, 0));
	const places = $derived([
		{ id: '', label: collectionName('') },
		...collections.map(({ name }) => ({ id: name, label: collectionName(name) }))
	]);
	/** Nothing has been searched yet. */
	const fresh = $derived(!desk.picture && !desk.query);

	onMount(() => {
		const words = page.url.searchParams.get('q')?.trim();
		const within = page.url.searchParams.get('in') ?? '';
		if (words && words !== desk.query) {
			desk.within = within;
			void desk.say(words);
		} else if (fresh && !desk.restore(within)) {
			desk.within = within;
		}
	});
	$effect(() => keepInUrl({ q: [desk.query, ''], in: [desk.within, ''] }));

	/* A picture from anywhere: dropped on the page or pasted. */
	let depth = $state(0);
	const hasFile = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false;

	function drop(event: DragEvent) {
		if (!hasFile(event)) return;
		event.preventDefault();
		depth = 0;
		const file = event.dataTransfer?.files[0];
		if (file) desk.open(file, file.name);
	}

	function paste(event: ClipboardEvent) {
		const file = [...(event.clipboardData?.files ?? [])].find(({ type }) =>
			/^(image|video)\//.test(type)
		);
		if (file) {
			event.preventDefault();
			// A copied picture is always called "image.png".
			desk.open(file, file.name === 'image.png' ? m.vizPasted() : file.name);
			return;
		}
		const text = event.clipboardData?.getData('text/plain').trim();
		if (text && !isTyping(event.target)) desk.words = text;
	}

	$effect(() => shortcuts.register([{ keys: [modKey(), 'V'], label: m.vizPasteKeys }]));

	/** A new picture starts at the top, also for the keyboard. */
	let top = $state<HTMLElement>();
	$effect(() => {
		if (!desk.picture) return;
		void tick().then(() => {
			top?.querySelector<HTMLElement>('.stage')?.focus({ preventScroll: true });
			if (window.scrollY > 0) window.scrollTo({ top: 0 });
		});
	});

	// Inside Telegram its own button sends the words.
	$effect(() => {
		if (!getTelegramWebApp() || !desk.words.trim() || desk.words.trim() === desk.query) return;
		return useMainButton({
			text: m.vizSearch(),
			enabled: true,
			loading: desk.busy,
			onClick: () => void desk.say()
		});
	});

	const said = $derived.by(() => {
		if (desk.busy) return m.vizSearching();
		if (desk.trouble) return TROUBLE_TEXT[desk.trouble]();
		return desk.asked ? m.vizFound({ count: desk.hits.length }) : '';
	});
</script>

<svelte:window
	ondragenter={(event) => {
		if (hasFile(event)) depth++;
	}}
	ondragleave={(event) => {
		if (hasFile(event)) depth = Math.max(0, depth - 1);
	}}
	ondragover={(event) => {
		if (hasFile(event)) event.preventDefault();
	}}
	ondrop={drop}
	onpaste={paste}
/>
<SeoHead title={m.vizTitle()} description={m.vizLead()} path="/viz" />

{#snippet trouble()}
	{#if desk.trouble}
		<div class="trouble" role="alert">
			<h2>{m.vizTrouble()}</h2>
			<p>{TROUBLE_TEXT[desk.trouble]()}</p>
			{#if desk.trouble === 'pass'}
				<a href="/pricing?next=%2Fviz">{m.navPricing()}</a>
			{:else if desk.trouble !== 'file' || desk.picture}
				<button type="button" onclick={() => void desk.again()}>{m.errorRetry()}</button>
			{/if}
		</div>
	{/if}
{/snippet}

<main bind:this={top} class={['desk', desk.picture && 'with-picture']}>
	<p class="sr-only" role="status">{said}</p>
	{#key localeState.value}
		{#if fresh}
			<header>
				<h1>{m.vizTitle()}</h1>
				<p>{m.vizLead()}</p>
			</header>
			{@render trouble()}
			<div class="ways">
				<DropZone over={depth > 0} />
				<div class="words"><WordSearch /></div>
				{#if places.length > 1}
					<div class="where">
						<span aria-hidden="true">{m.vizWhere()}</span>
						<FilterChips options={places} bind:value={desk.within} label={m.vizWhere()} small />
					</div>
				{/if}
			</div>
			<PastSearches />
			<Meaning />
			{#if total}<p class="knows">{m.vizKnows({ count: full(total, localeState.value) })}</p>{/if}
		{:else}
			<h1 class="sr-only">{m.vizTitle()}</h1>
			{#if desk.picture}
				{#key desk.picture.id}
					<div class="side"><Stage picture={desk.picture} {places} /></div>
				{/key}
			{:else}
				<div class="ask"><WordSearch {places} /></div>
			{/if}
			<div class="found" aria-busy={desk.busy}>
				{@render trouble()}
				{#if desk.asked}
					<div class={['answers', desk.busy && 'old']} inert={desk.busy}>
						{#key desk.asked}<Results asked={desk.asked} hits={desk.hits} />{/key}
					</div>
				{:else if desk.busy}
					<div class="wait" aria-hidden="true">
						<div class="first"></div>
						{#each { length: 8 } as _, index (index)}<div></div>{/each}
					</div>
				{/if}
			</div>
		{/if}
	{/key}
</main>
{#if depth > 0 && !fresh}
	<div class="drop" aria-hidden="true"><p>{m.vizDropHere()}</p></div>
{/if}
<SiteFooter />

<style>
	.desk {
		display: grid;
		width: 100%;
		max-width: 76rem;
		min-height: calc(100dvh - var(--site-header, 4rem));
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.75rem;
		margin-inline: auto;
		padding: 1.5rem 1rem 4rem;
	}
	header {
		display: grid;
		gap: 0.4rem;
	}
	h1 {
		font-family: var(--font-display);
		font-size: clamp(1.7rem, 1.2rem + 2.2vw, 2.7rem);
		font-weight: 800;
		line-height: 1.12;
		text-wrap: balance;
		color: var(--strong);
	}
	header p {
		max-width: 44rem;
		font-size: 1.02rem;
		line-height: 1.55;
		color: var(--muted);
	}
	.ways {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
	}
	.words {
		border: 1px solid var(--line);
		border-radius: 1.4rem;
		background: var(--card);
		padding: 1.25rem;
	}
	.where {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 0.9rem;
	}
	.where > span {
		flex: none;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--muted);
	}
	.knows {
		font-size: 0.85rem;
		color: var(--muted);
	}
	.found,
	.answers {
		display: grid;
		min-width: 0;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.25rem;
	}
	.answers {
		transition: opacity 180ms ease;
	}
	.old {
		opacity: 0.45;
	}
	.trouble {
		border: 1px solid color-mix(in srgb, var(--color-error) 45%, var(--line));
		border-radius: 1.2rem;
		background: color-mix(in srgb, var(--color-error) 8%, var(--card));
		padding: 1rem 1.25rem;
	}
	.trouble h2 {
		font-weight: 800;
		color: var(--strong);
	}
	.trouble p {
		margin-top: 0.15rem;
		font-size: 0.925rem;
		color: var(--ink);
	}
	.trouble :is(a, button) {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		margin-top: 0.75rem;
		border-radius: 999px;
		background: var(--accent);
		padding: 0 1.25rem;
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--accent-ink);
	}
	.wait {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 10.5rem), 1fr));
		gap: 0.75rem;
	}
	.wait div {
		aspect-ratio: 4 / 5;
		border-radius: 1.1rem;
		background: var(--bg-2);
		animation: breathe 1.1s ease-in-out infinite alternate;
	}
	.wait .first {
		height: 12rem;
		grid-column: 1 / -1;
		aspect-ratio: auto;
	}
	@keyframes breathe {
		to {
			opacity: 0.45;
		}
	}
	.drop {
		position: fixed;
		inset: 0;
		z-index: 60;
		display: grid;
		place-items: center;
		background: color-mix(in srgb, var(--bg) 78%, transparent);
		pointer-events: none;
	}
	.drop p {
		border: 2px dashed var(--accent);
		border-radius: 1.4rem;
		background: var(--card);
		padding: 2rem 3rem;
		font-size: 1.2rem;
		font-weight: 800;
		color: var(--strong);
	}
	@media (width >= 40rem) {
		.desk {
			padding: 2.25rem 1.5rem 5rem;
		}
	}
	@media (width >= 64rem) {
		.ways {
			grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
		}
		.words {
			display: grid;
			align-content: center;
			padding: 1.5rem 1.75rem;
		}
		.where {
			grid-column: 1 / -1;
		}
		.with-picture {
			grid-template-columns: 22rem minmax(0, 1fr);
		}
		.side {
			position: sticky;
			top: calc(var(--site-header, 4rem) + 1rem);
			align-self: start;
		}
	}
	@media (width >= 80rem) {
		.with-picture {
			grid-template-columns: 26rem minmax(0, 1fr);
			column-gap: 2rem;
		}
	}
	@media (orientation: landscape) and (height < 30rem) and (width >= 40rem) {
		.with-picture {
			grid-template-columns: 19rem minmax(0, 1fr);
		}
	}
	@media (width < 40rem) {
		.wait {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.where {
			display: grid;
			grid-template-columns: minmax(0, 1fr);
			gap: 0.35rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.wait div {
			animation: none;
		}
		.answers {
			transition: none;
		}
	}
</style>
