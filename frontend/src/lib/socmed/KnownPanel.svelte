<script lang="ts">
	/** The panel beside a page's searches: what is known about the subject, how many searches
	 *  that is enough for, and a button that works through them one by one. */
	import IconArrow from '~icons/lucide/arrow-up-right';
	import IconEraser from '~icons/lucide/eraser';
	import IconReset from '~icons/lucide/rotate-ccw';
	import ProgressRing from '#lib/ProgressRing.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { pageKey, shortcuts } from '#lib/shortcuts.svelte.js';
	import { toasts } from '#lib/toast.svelte.js';
	import FactFields from './FactFields.svelte';
	import { kindsOf, missingKinds, toolValues } from './facts.js';
	import { known, noteOpened, searchLog } from './memory.svelte.js';
	import { buildToolUrl, toolAnchor, type ToolHit } from './search.js';

	/** The working searches of the page. */
	let { hits, inDialog = false }: { hits: readonly ToolHit[]; inDialog?: boolean } = $props();

	const MAIN = 3;
	const kinds = $derived(kindsOf(hits.map((hit) => hit.tool)));
	/** The facts most searches ask for come first; a short list is shown whole. */
	const main = $derived(
		kinds.length <= MAIN + 3 ? kinds : kinds.toSorted((a, b) => b.count - a.count).slice(0, MAIN)
	);
	const rest = $derived(kinds.filter((item) => !main.includes(item)));
	const restFilled = $derived(rest.some(({ kind }) => known.facts[kind]));

	const ready = $derived(
		hits
			.filter(({ tool }) => missingKinds(tool, known.facts).length === 0)
			.map((hit) => ({ hit, url: buildToolUrl(hit.tool, toolValues(hit.tool, known.facts)) }))
	);
	const opened = $derived(ready.filter(({ url }) => searchLog.has(url)));
	const next = $derived(ready.find(({ url }) => !searchLog.has(url)));

	function openNext() {
		if (!next) return;
		const { hit, url } = next;
		window.open(url, '_blank', 'noopener');
		noteOpened(hit, url);
		document
			.getElementById(toolAnchor(hit.sectionIndex, hit.toolIndex))
			?.scrollIntoView({ block: 'nearest' });
	}

	function startOver() {
		const urls = new Set(ready.map(({ url }) => url));
		searchLog.set(searchLog.entries.filter((entry) => !urls.has(entry.url)));
	}

	function clear() {
		const before = known.clear();
		toasts.show(m.socmedFieldsCleared(), {
			action: { label: m.toastUndo(), run: () => known.restore(before) }
		});
	}

	$effect(() => shortcuts.register([{ keys: ['N'], label: m.socmedOpenNext }]));
	const uid = $props.id();

	function onkeydown(event: KeyboardEvent) {
		if (!next) return;
		let key: string | null;
		if (inDialog) {
			if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
			const target = event.target as HTMLElement | null;
			if (target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
			key = event.key.toLowerCase();
		} else {
			key = pageKey(event);
		}
		if (key !== 'n') return;
		event.preventDefault();
		openNext();
	}
</script>

<svelte:window {onkeydown} />

<section class="known" aria-labelledby="{uid}-title">
	<header>
		<div class="min-w-0">
			<h2 id="{uid}-title">{m.socmedKnown()}</h2>
			<p>{m.socmedKnownText()}</p>
		</div>
		<ProgressRing
			value={ready.length / Math.max(hits.length, 1)}
			text={ready.length}
			class="size-12"
		/>
	</header>

	<FactFields kinds={main} hints />
	{#if rest.length}
		<details open={restFilled || undefined}>
			<summary>{m.socmedMoreFacts()}</summary>
			<FactFields kinds={rest} hints />
		</details>
	{/if}

	<div class="next">
		<p role="status">
			{#if !ready.length}
				{m.socmedReadyNone()}
			{:else if !next}
				{m.socmedAllOpened()}
			{:else}
				{m.socmedReady({ ready: ready.length, total: hits.length })}{#if opened.length}<span
						>, {m.socmedOpenedOf({ done: opened.length, ready: ready.length })}</span
					>{/if}
			{/if}
		</p>
		{#if ready.length && !next}
			<button type="button" class="again" onclick={startOver}>
				<IconReset class="size-4" aria-hidden="true" />{m.socmedStartOver()}
			</button>
		{:else}
			<button type="button" class="open" disabled={!next} onclick={openNext}>
				{m.socmedOpenNext()}
				<IconArrow class="size-4" aria-hidden="true" />
				<kbd aria-hidden="true">N</kbd>
				<span class="sr-only">({m.socmedNewTab()})</span>
			</button>
		{/if}
	</div>

	<footer>
		<p>{m.socmedFieldsNote()}</p>
		{#if !known.empty}
			<button type="button" onclick={clear}>
				<IconEraser class="size-4" aria-hidden="true" />{m.socmedClearFields()}
			</button>
		{/if}
	</footer>
</section>

<style>
	.known {
		display: grid;
		gap: 1rem;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		padding: 1.1rem;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}
	h2 {
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--strong);
	}
	header p,
	footer p {
		font-size: 0.8rem;
		line-height: 1.45;
		color: var(--muted);
	}
	summary {
		display: flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--accent);
	}
	details[open] > summary {
		margin-bottom: 0.25rem;
	}
	.next {
		display: grid;
		gap: 0.6rem;
	}
	.next p {
		font-size: 0.85rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--ink);
	}
	.next p span {
		font-weight: 500;
		color: var(--muted);
	}
	.open,
	.again {
		display: inline-flex;
		min-height: 2.9rem;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		border-radius: 999px;
		padding-inline: 1.1rem;
		font-size: 0.95rem;
		font-weight: 700;
		transition:
			opacity 150ms ease,
			filter 150ms ease,
			transform 150ms ease;
	}
	.open {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.open:disabled {
		opacity: 0.45;
	}
	.open:not(:disabled):hover {
		filter: brightness(1.08);
	}
	.open:not(:disabled):active,
	.again:active {
		transform: scale(0.98);
	}
	.again {
		border: 1px solid var(--line);
		color: var(--strong);
	}
	.again:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	kbd {
		border-radius: 0.35rem;
		background: color-mix(in srgb, currentColor 18%, transparent);
		padding: 0.05rem 0.4rem;
		font-family: inherit;
		font-size: 0.72rem;
	}
	@media (hover: none) {
		kbd {
			display: none;
		}
	}
	footer {
		display: grid;
		gap: 0.25rem;
		border-top: 1px solid var(--line);
		padding-top: 0.75rem;
	}
	footer button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		justify-self: start;
		gap: 0.45rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--muted);
	}
	footer button:hover {
		color: var(--accent);
	}
	@media (prefers-reduced-motion: reduce) {
		.open,
		.again {
			transition: none;
		}
		.open:not(:disabled):active,
		.again:active {
			transform: none;
		}
	}
</style>
