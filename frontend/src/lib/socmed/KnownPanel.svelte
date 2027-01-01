<script lang="ts">
	/** The panel beside a page's searches: what is known about the subject, how many searches
	 *  that is enough for, and a button that works through them one by one. */
	import IconArrow from '~icons/lucide/arrow-up-right';
	import IconEraser from '~icons/lucide/eraser';
	import IconReset from '~icons/lucide/rotate-ccw';
	import ProgressRing from '#lib/ProgressRing.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { isTyping, pageKey, shortcuts } from '#lib/shortcuts.svelte.js';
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
			if (
				event.defaultPrevented ||
				event.metaKey ||
				event.ctrlKey ||
				event.altKey ||
				shortcuts.jumping ||
				isTyping(event.target)
			)
				return;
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

<section
	class="grid gap-4 rounded-[1.1rem] border border-line bg-card p-[1.1rem]"
	aria-labelledby="{uid}-title"
>
	<header class="flex items-center justify-between gap-3">
		<div class="min-w-0">
			<h2 id="{uid}-title" class="text-[1.05rem] font-extrabold text-strong">{m.socmedKnown()}</h2>
			<p class="text-[0.8rem] leading-[1.45] text-muted">{m.socmedKnownText()}</p>
		</div>
		<ProgressRing
			value={ready.length / Math.max(hits.length, 1)}
			text={ready.length}
			class="size-12"
		/>
	</header>

	<FactFields kinds={main} hints />
	{#if rest.length}
		<details class="group" open={restFilled || undefined}>
			<summary
				class="flex min-h-11 cursor-pointer items-center text-[0.85rem] font-bold text-accent group-open:mb-1"
			>
				{m.socmedMoreFacts()}
			</summary>
			<FactFields kinds={rest} hints />
		</details>
	{/if}

	<div class="grid gap-[0.6rem]">
		<p role="status" class="text-[0.85rem] font-semibold tabular-nums text-ink">
			{#if !ready.length}
				{m.socmedReadyNone()}
			{:else if !next}
				{m.socmedAllOpened()}
			{:else}
				{m.socmedReady({ ready: ready.length, total: hits.length })}{#if opened.length}<span
						class="font-medium text-muted"
						>, {m.socmedOpenedOf({ done: opened.length, ready: ready.length })}</span
					>{/if}
			{/if}
		</p>
		{#if ready.length && !next}
			<button
				type="button"
				class="inline-flex min-h-[2.9rem] items-center justify-center gap-2 rounded-full border border-line px-[1.1rem] text-[0.95rem] font-bold text-strong transition-[opacity,filter,transform] duration-150 ease-[ease] hover:border-accent hover:text-accent active:[transform:scale(0.98)] motion-reduce:transition-none motion-reduce:active:[transform:none]"
				onclick={startOver}
			>
				<IconReset class="size-4" aria-hidden="true" />{m.socmedStartOver()}
			</button>
		{:else}
			<button
				type="button"
				class="inline-flex min-h-[2.9rem] items-center justify-center gap-2 rounded-full bg-accent px-[1.1rem] text-[0.95rem] font-bold text-accent-ink transition-[opacity,filter,transform] duration-150 ease-[ease] enabled:hover:brightness-[1.08] enabled:active:[transform:scale(0.98)] disabled:opacity-[0.45] motion-reduce:transition-none motion-reduce:enabled:active:[transform:none]"
				disabled={!next}
				onclick={openNext}
			>
				{m.socmedOpenNext()}
				<IconArrow class="size-4" aria-hidden="true" />
				<kbd
					class="rounded-[0.35rem] [background-color:color-mix(in_srgb,currentColor_18%,transparent)] px-[0.4rem] py-[0.05rem] [font-family:inherit] text-[0.72rem] [@media(hover:none)]:hidden"
					aria-hidden="true">N</kbd
				>
				<span class="sr-only">({m.socmedNewTab()})</span>
			</button>
		{/if}
	</div>

	<footer class="grid gap-1 border-t border-line pt-3">
		<p class="text-[0.8rem] leading-[1.45] text-muted">{m.socmedFieldsNote()}</p>
		{#if !known.empty}
			<button
				type="button"
				class="inline-flex min-h-11 items-center justify-self-start gap-[0.45rem] text-[0.85rem] font-bold text-muted hover:text-accent"
				onclick={clear}
			>
				<IconEraser class="size-4" aria-hidden="true" />{m.socmedClearFields()}
			</button>
		{/if}
	</footer>
</section>
