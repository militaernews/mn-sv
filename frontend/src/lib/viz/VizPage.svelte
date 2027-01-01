<script lang="ts">
	/** Search with a photo, a moment of a video or words in everything the channels posted.
	 *  A picture can be dropped or pasted anywhere on the page. */
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import FilterChips from '#lib/FilterChips.svelte';
	import PageHeader from '#lib/PageHeader.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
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
		<div
			class="trouble rounded-[1.2rem] border border-[color-mix(in_srgb,var(--color-error)_45%,var(--line))] bg-[color-mix(in_srgb,var(--color-error)_8%,var(--card))] px-5 py-4"
			role="alert"
		>
			<h2 class="font-extrabold text-strong">{m.vizTrouble()}</h2>
			<p class="mt-[0.15rem] text-[0.925rem] text-ink">{TROUBLE_TEXT[desk.trouble]()}</p>
			{#if desk.trouble === 'pass'}
				<a
					class="mt-3 inline-flex min-h-11 items-center rounded-full bg-accent px-5 text-[0.9rem] font-bold text-accent-ink"
					href="/pricing?next=%2Fviz">{m.navPricing()}</a
				>
			{:else if desk.trouble !== 'file' || desk.picture}
				<button
					type="button"
					class="mt-3 inline-flex min-h-11 items-center rounded-full bg-accent px-5 text-[0.9rem] font-bold text-accent-ink"
					onclick={() => void desk.again()}>{m.errorRetry()}</button
				>
			{/if}
		</div>
	{/if}
{/snippet}

<main
	bind:this={top}
	class={[
		'desk mx-auto grid min-h-[calc(100dvh_-_var(--site-header))] w-full max-w-wide min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-7 px-[var(--page-gutter)] pt-[var(--page-top)] pb-[var(--page-bottom)]',
		desk.picture &&
			'with-picture min-[64rem]:grid-cols-[22rem_minmax(0,1fr)] min-[80rem]:grid-cols-[26rem_minmax(0,1fr)] min-[80rem]:gap-x-8 [@media(orientation:landscape)_and_(height_<_30rem)_and_(width_>=_40rem)]:grid-cols-[19rem_minmax(0,1fr)]!'
	]}
>
	<p class="sr-only" role="status">{said}</p>
	{#key localeState.value}
		{#if fresh}
			<PageHeader title={m.vizTitle()} lead={m.vizLead()} />
			{@render trouble()}
			<div
				class="ways grid grid-cols-[minmax(0,1fr)] gap-4 min-[64rem]:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]"
			>
				<DropZone over={depth > 0} />
				<div
					class="words rounded-[1.4rem] border border-line bg-card p-5 min-[64rem]:grid min-[64rem]:content-center min-[64rem]:px-7 min-[64rem]:py-6"
				>
					<WordSearch />
				</div>
				{#if places.length > 1}
					<div
						class="where flex min-w-0 items-center gap-[0.9rem] min-[64rem]:col-span-full max-[40rem]:grid max-[40rem]:grid-cols-[minmax(0,1fr)] max-[40rem]:gap-[0.35rem]"
					>
						<span class="flex-none text-[0.85rem] font-semibold text-muted" aria-hidden="true"
							>{m.vizWhere()}</span
						>
						<FilterChips options={places} bind:value={desk.within} label={m.vizWhere()} small />
					</div>
				{/if}
			</div>
			<PastSearches />
			<Meaning />
			{#if total}<p class="knows text-[0.85rem] text-muted">
					{m.vizKnows({ count: full(total, localeState.value) })}
				</p>{/if}
		{:else}
			<h1 class="sr-only">{m.vizTitle()}</h1>
			{#if desk.picture}
				{#key desk.picture.id}
					<div
						class="side min-[64rem]:sticky min-[64rem]:top-[var(--sticky-top)] min-[64rem]:self-start"
					>
						<Stage picture={desk.picture} {places} />
					</div>
				{/key}
			{:else}
				<div class="ask"><WordSearch {places} /></div>
			{/if}
			<div
				class="found grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-5"
				aria-busy={desk.busy}
			>
				{@render trouble()}
				{#if desk.asked}
					<div
						class={[
							'answers grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-5 transition-opacity duration-[180ms] motion-reduce:transition-none',
							desk.busy && 'old opacity-45'
						]}
						inert={desk.busy}
					>
						{#key desk.asked}<Results asked={desk.asked} hits={desk.hits} />{/key}
					</div>
				{:else if desk.busy}
					<div
						class="wait grid grid-cols-[repeat(auto-fill,minmax(min(100%,10.5rem),1fr))] gap-3 max-[40rem]:grid-cols-2"
						aria-hidden="true"
					>
						<div
							class="first h-48 rounded-[1.1rem] bg-page-2 [grid-column:1/-1] motion-safe:animate-[breathe_1.1s_ease-in-out_infinite_alternate]"
						></div>
						{#each { length: 8 } as _, index (index)}<div
								class="aspect-[4/5] rounded-[1.1rem] bg-page-2 motion-safe:animate-[breathe_1.1s_ease-in-out_infinite_alternate]"
							></div>{/each}
					</div>
				{/if}
			</div>
		{/if}
	{/key}
</main>
{#if depth > 0 && !fresh}
	<div
		class="drop pointer-events-none fixed inset-0 z-[60] grid place-items-center bg-[color-mix(in_srgb,var(--bg)_78%,transparent)]"
		aria-hidden="true"
	>
		<p
			class="rounded-[1.4rem] border-2 border-dashed border-accent bg-card px-12 py-8 text-[1.2rem] font-extrabold text-strong"
		>
			{m.vizDropHere()}
		</p>
	</div>
{/if}

<style>
	@keyframes -global-breathe {
		to {
			opacity: 0.45;
		}
	}
</style>
