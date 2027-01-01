<script lang="ts">
	/** Sends a real search through the picture search, the same way its own page does: does it
	 *  answer, how fast, and does it find something. */
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconCircleCheck from '~icons/lucide/circle-check';
	import IconLoaderCircle from '~icons/lucide/loader-circle';
	import IconSearch from '~icons/lucide/search';
	import IconTriangleAlert from '~icons/lucide/triangle-alert';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import { TROUBLE_TEXT } from '#lib/viz/names.js';
	import { MAX_WORDS, troubleOf, type Trouble } from '#lib/viz/search.js';
	import { hitKey, proxyThumbs, type SearchHit } from '#lib/viz/SearchHit.js';

	const SHOWN = 6;

	/** The search understands English best. */
	let words = $state('tank');
	let busy = $state(false);
	let answer = $state.raw<{ words: string; hits: SearchHit[]; ms: number }>();
	let trouble = $state<Trouble>();

	const locale = $derived(localeState.value);
	const took = (ms: number) =>
		ms < 1000
			? new Intl.NumberFormat(locale, { style: 'unit', unit: 'millisecond' }).format(Math.round(ms))
			: new Intl.NumberFormat(locale, {
					style: 'unit',
					unit: 'second',
					maximumFractionDigits: 1
				}).format(ms / 1000);

	async function test(event: SubmitEvent) {
		event.preventDefault();
		const asked = words.trim();
		if (busy || !asked) return;
		busy = true;
		answer = undefined;
		trouble = undefined;
		const began = performance.now();
		try {
			const response = await fetch('/viz/api/search/text', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ q: asked }),
				signal: AbortSignal.timeout(20_000)
			});
			if (!response.ok) {
				trouble = troubleOf(response.status);
				return;
			}
			const hits = proxyThumbs((await response.json()) as SearchHit[]);
			answer = { words: asked, hits, ms: performance.now() - began };
		} catch {
			trouble = navigator.onLine ? 'down' : 'offline';
		} finally {
			busy = false;
		}
	}
</script>

<form class="ask" onsubmit={test}>
	<label class="admin-field min-w-0 grow">
		<span>{m.adminVizTestWords()}</span>
		<input
			class="admin-input"
			bind:value={words}
			maxlength={MAX_WORDS}
			required
			autocomplete="off"
			enterkeyhint="search"
		/>
	</label>
	<button type="submit" class="mn-button is-main" aria-disabled={busy}>
		{#if busy}
			<IconLoaderCircle class="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
		{:else}
			<IconSearch class="size-4" aria-hidden="true" />
		{/if}
		{m.adminVizTestRun()}
	</button>
</form>

<div role="status">
	{#if trouble}
		<p class="admin-notice" data-tone="bad">
			<IconTriangleAlert class="mt-0.5 size-4 shrink-0 text-[var(--tone)]" aria-hidden="true" />
			{TROUBLE_TEXT[trouble]()}
		</p>
	{:else if answer}
		<p class="admin-notice" data-tone={answer.hits.length ? 'ok' : 'warn'}>
			{#if answer.hits.length}
				<IconCircleCheck class="mt-0.5 size-4 shrink-0 text-[var(--tone)]" aria-hidden="true" />
				{m.adminVizTestDone({ count: full(answer.hits.length, locale), time: took(answer.ms) })}
			{:else}
				<IconTriangleAlert class="mt-0.5 size-4 shrink-0 text-[var(--tone)]" aria-hidden="true" />
				{m.adminVizTestNone({ time: took(answer.ms) })}
			{/if}
		</p>
	{/if}
</div>
{#if answer?.hits.length}
	<ul class="found">
		{#each answer.hits.slice(0, SHOWN) as hit (hitKey(hit))}
			<li><img src={hit.thumb_url} alt="" width="160" height="120" /></li>
		{/each}
	</ul>
	<a class="admin-link mt-3" href="/viz?q={encodeURIComponent(answer.words)}">
		{m.adminVizTestOpen()}
		<IconArrowRight class="size-3.5" aria-hidden="true" />
	</a>
{/if}

<style>
	.ask {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 0.625rem;
	}
	.ask label {
		flex-basis: 14rem;
	}
	.found {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr));
		gap: 0.5rem;
		margin-top: 0.75rem;
	}
	.found img {
		width: 100%;
		height: auto;
		aspect-ratio: 4 / 3;
		border-radius: 0.625rem;
		background: var(--bg-2);
		object-fit: cover;
	}
	@media (prefers-reduced-motion: no-preference) {
		.found li {
			animation: arrive 200ms ease-out;
		}
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(0.375rem);
		}
	}
</style>
