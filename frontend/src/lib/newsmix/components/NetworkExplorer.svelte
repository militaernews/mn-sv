<script lang="ts">
	/** The citation network. The map fills the window; beside it, or on a phone in a sheet at its
	 *  lower edge, stands what it answers: who is cited most, how two channels hang together,
	 *  which communities there are, or everything about one channel. What is open is part of the
	 *  address. */
	import { onMount, tick, untrack } from 'svelte';
	import IconFilter from '~icons/lucide/sliders-horizontal';
	import IconLink from '~icons/lucide/link';
	import IconMap from '~icons/lucide/map';
	import IconMaximize from '~icons/lucide/maximize';
	import IconMinimize from '~icons/lucide/minimize';
	import IconTable from '~icons/lucide/table-2';
	import IconX from '~icons/lucide/x';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { keepInUrl } from '#lib/navigate.js';
	import { roving } from '#lib/roving.js';
	import { pageKey, shortcuts } from '#lib/shortcuts.svelte.js';
	import { copyText } from '#lib/toast.svelte.js';
	import { categoryLabel, isCategory } from '#lib/newsmix/analysis.js';
	import { compact, full } from '#lib/newsmix/format.js';
	import { languageLabel } from '#lib/newsmix/languages.js';
	import { writePlace } from '#lib/newsmix/networkAddress.js';
	import { NOTHING } from '#lib/newsmix/networkCamera.js';
	import { NO_FILTERS } from '#lib/newsmix/networkFilter.js';
	import type { NetworkPage, NetworkState } from '#lib/newsmix/networkState.svelte.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import { RELIABILITY_SCORES, scoreColor } from '#lib/newsmix/reliability.js';
	import NetworkAnswers from './NetworkAnswers.svelte';
	import NetworkCanvas from './NetworkCanvas.svelte';
	import NetworkChain from './NetworkChain.svelte';
	import NetworkChannelPanel from './NetworkChannelPanel.svelte';
	import NetworkCommunities from './NetworkCommunities.svelte';
	import NetworkFilterPanel from './NetworkFilterPanel.svelte';
	import NetworkSearch from './NetworkSearch.svelte';
	import NetworkTable from './NetworkTable.svelte';

	/** `member`: may suggest channels for the catalogue. */
	let { net, member = false }: { net: NetworkState; member?: boolean } = $props();

	const locale = $derived(localeState.value);
	const n = (value: number) => full(value, locale);

	let started = $state(false);
	onMount(() => {
		started = true;
	});
	$effect(() => {
		const place = writePlace(net.place, net.map);
		if (started) return keepInUrl(place);
	});

	/** The address of exactly this view, also while it still waits to be written. */
	function copyLink() {
		const url = new URL(window.location.href);
		for (const [key, [value, standard]] of Object.entries(writePlace(net.place, net.map))) {
			if (value === standard) url.searchParams.delete(key);
			else url.searchParams.set(key, value);
		}
		void copyText(url.href, m.docsLinkCopied(), m.toastCopyFailed());
	}

	// ── Fullscreen ──

	let stage = $state<HTMLElement>();
	let fullscreen = $state(false);
	/** Not every phone has it. */
	let possible = $state(true);
	$effect(() => {
		possible = document.fullscreenEnabled;
		const change = () => (fullscreen = document.fullscreenElement === stage);
		document.addEventListener('fullscreenchange', change);
		return () => document.removeEventListener('fullscreenchange', change);
	});
	async function toggleFullscreen() {
		try {
			if (fullscreen) await document.exitFullscreen();
			else await stage?.requestFullscreen();
		} catch {
			// Refused by the browser: the map stays where it is.
		}
	}

	// ── The panel: beside the map, or a sheet over its lower part ──

	let body = $state<HTMLElement>();
	let panel = $state<HTMLElement>();
	let scroller = $state<HTMLElement>();
	let bodyWidth = $state(0);
	let bodyHeight = $state(0);
	let panelWidth = $state(0);
	let headHeight = $state(0);
	const docked = $derived(panelWidth > 0 && panelWidth < bodyWidth - 60);
	const showPanel = $derived(net.view === 'map' || net.page === 'filters');

	/** So much of the map lies under the round corners of the sheet, see `--lap`. */
	const LAP = 16;
	type Snap = 'low' | 'half' | 'high';
	let snap = $state<Snap>('low');
	/** Height of the sheet while a finger moves it. */
	let held = $state<number | null>(null);
	const heights = $derived<Record<Snap, number>>({
		low: headHeight,
		half: Math.max(headHeight, Math.round(bodyHeight * 0.56)),
		high: Math.max(headHeight, Math.round(bodyHeight * 0.92))
	});
	const seen = $derived(held ?? heights[snap]);
	/** What the colours of the bubbles mean; communities have their names on the map. */
	const legend = $derived(
		net.color === 'region'
			? [
					...[...net.regionColor].map(([region, color]) => ({
						label: regionName(region, locale),
						color
					})),
					{ label: m.nmNetOther(), color: 'var(--nm-other)' }
				]
			: net.color === 'reliability'
				? [
						...RELIABILITY_SCORES.map((value) => ({
							label: String(value),
							color: scoreColor(value)
						})),
						{ label: m.nmReliabilityUnrated(), color: 'var(--nm-other)' }
					]
				: []
	);
	/** On a narrow stage the legend is a line above the map, else it stands in a free corner. */
	let legendHeight = $state(0);
	const covered = $derived({
		...NOTHING,
		top: legend.length && bodyWidth < 704 ? legendHeight + 6 : 0,
		bottom: docked || !showPanel ? 0 : heights[snap] - headHeight + LAP
	});

	/** What the panel is about; when it changes, it starts at the top again. */
	const topic = $derived(
		net.picked && net.page !== 'filters'
			? `channel-${net.picked.id}`
			: `${net.page}-${net.page === 'groups' ? net.group : net.page === 'ask' ? net.ask : ''}`
	);
	$effect(() => {
		void topic;
		untrack(() => {
			scroller?.scrollTo({ top: 0 });
			// The map flies somewhere: let it be seen.
			if (snap === 'high') snap = 'half';
			void refocus();
		});
	});
	/** The keyboard is in the panel. */
	let inside = false;
	/** Whoever opened another page from within the panel goes on at its top, not at the top of
	 *  the document. */
	async function refocus() {
		await tick();
		if (!inside || (document.activeElement && document.activeElement !== document.body)) return;
		panel
			?.querySelector<HTMLElement>(
				'[data-lead] button, [data-lead] a, .pages [aria-pressed="true"]'
			)
			?.focus({ preventScroll: true });
	}
	// The lines that can still be seen when the sheet is down.
	$effect(() => {
		void topic;
		void locale;
		const lead = panel?.querySelector<HTMLElement>('[data-lead]');
		if (!panel || !lead) return;
		const measure = () => {
			headHeight = Math.round(
				lead.getBoundingClientRect().bottom -
					panel!.getBoundingClientRect().top +
					(scroller?.scrollTop ?? 0) +
					6
			);
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(lead);
		return () => observer.disconnect();
	});

	/** A finger or the mouse moves the sheet by its upper part. */
	function grip(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (docked || event.button) return;
		const bar = event.currentTarget;
		const began = { y: event.clientY, height: seen };
		let last = { y: event.clientY, at: event.timeStamp, speed: 0 };
		let moved = false;
		const done = new AbortController();
		const { signal } = done;
		const follow = (now: PointerEvent) => {
			const way = began.y - now.clientY;
			if (!moved && Math.abs(way) < 6) return;
			if (!moved) {
				moved = true;
				bar.setPointerCapture(now.pointerId);
			}
			const passed = Math.max(1, now.timeStamp - last.at);
			last = { y: now.clientY, at: now.timeStamp, speed: (last.y - now.clientY) / passed };
			held = Math.min(heights.high, Math.max(headHeight * 0.8, began.height + way));
		};
		const end = () => {
			done.abort();
			if (!moved) return;
			// A quick flick goes on in its direction.
			const goal = (held ?? began.height) + last.speed * 160;
			const order: Snap[] = ['low', 'half', 'high'];
			snap = order.toSorted((a, b) => Math.abs(heights[a] - goal) - Math.abs(heights[b] - goal))[0];
			held = null;
			// The click that follows was a drag.
			bar.addEventListener('click', (click) => click.stopPropagation(), {
				capture: true,
				once: true,
				signal: AbortSignal.timeout(60)
			});
		};
		bar.addEventListener('pointermove', follow, { signal });
		bar.addEventListener('pointerup', end, { signal });
		bar.addEventListener('pointercancel', end, { signal });
	}
	const toggleSheet = () => (snap = snap === 'low' ? 'half' : 'low');

	const pages = $derived([
		{ id: 'ask' as const, label: m.nmNetPageAsk() },
		{ id: 'chain' as const, label: m.nmNetPageChain() },
		{ id: 'groups' as const, label: m.nmNetCommunities() }
	]);
	function open(id: NetworkPage) {
		if (id === 'ask') net.question(net.ask);
		else if (id === 'groups') net.community(net.group);
		else if (id === 'chain') {
			net.connect(net.from, net.to);
			if (net.missing && snap === 'low') snap = 'half';
		}
	}
	/** What was open before the filters. */
	let before: NetworkPage = 'ask';
	function toggleFilters() {
		if (net.page === 'filters') {
			net.page = before;
			snap = 'low';
			return;
		}
		before = net.page;
		net.page = 'filters';
		if (snap === 'low') snap = 'half';
	}

	/** The set filters, each to be taken away on its own. */
	const chips = $derived([
		...net.filters.regions.map((value) => ({
			key: `region-${value}`,
			label: `${regionFlag(value) ?? ''} ${regionName(value, locale)}`.trim(),
			clear: () => (net.filters.regions = net.filters.regions.filter((entry) => entry !== value))
		})),
		...net.filters.categories.map((value) => ({
			key: `kind-${value}`,
			label: isCategory(value) ? categoryLabel(value) : value,
			clear: () =>
				(net.filters.categories = net.filters.categories.filter((entry) => entry !== value))
		})),
		...net.filters.languages.map((value) => ({
			key: `language-${value}`,
			label: languageLabel(value, locale),
			clear: () =>
				(net.filters.languages = net.filters.languages.filter((entry) => entry !== value))
		})),
		...(net.filters.minReliability
			? [
					{
						key: 'reliability',
						label: `${m.nmReliability()} ≥ ${net.filters.minReliability}`,
						clear: () => (net.filters.minReliability = 0)
					}
				]
			: []),
		...(net.filters.minSubscribers
			? [
					{
						key: 'subscribers',
						label: `${m.nmSubscribers()} ≥ ${compact(net.filters.minSubscribers, locale)}`,
						clear: () => (net.filters.minSubscribers = 0)
					}
				]
			: []),
		...(net.filters.inFeeds
			? [
					{
						key: 'feeds',
						label: m.nmFilterInFeeds(),
						clear: () => (net.filters.inFeeds = false)
					}
				]
			: []),
		...(net.filters.official
			? [
					{
						key: 'official',
						label: m.nmFilterOfficial(),
						clear: () => (net.filters.official = false)
					}
				]
			: []),
		...(net.least > 1
			? [
					{
						key: 'least',
						label: m.nmNetMinWeightValue({ count: n(net.least) }),
						clear: () => (net.least = 1)
					}
				]
			: [])
	]);
	function resetFilters() {
		net.filters = { ...NO_FILTERS };
		net.least = 1;
	}
	// A picked channel that the filters take away takes its panel with it.
	$effect(() => {
		if (net.channel != null && !net.shownIds.has(net.channel)) net.back({ stay: true });
	});

	// ── Keys ──

	let canvas = $state<ReturnType<typeof NetworkCanvas>>();
	let search = $state<HTMLInputElement>();
	$effect(() =>
		shortcuts.register([
			{ keys: ['/'], label: m.nmNetSearch },
			{ keys: ['←', '→'], label: m.nmNetKeyWalk },
			{ keys: ['+', '−'], label: m.nmNetKeyZoom },
			{ keys: ['0'], label: m.nmNetReset },
			{ keys: ['F'], label: m.nmNetFullscreen },
			{ keys: ['Esc'], label: m.nmNetBack }
		])
	);
	function press(event: KeyboardEvent) {
		if (event.key === 'Escape' && !event.defaultPrevented) {
			if (net.page === 'filters') toggleFilters();
			else if (net.picked) net.back();
			else if (net.page === 'groups' && net.group != null) net.community(null);
			else if (snap !== 'low') snap = 'low';
			else return;
			event.preventDefault();
			return;
		}
		const key = pageKey(event);
		if (!key) return;
		if (key === '/') search?.focus();
		else if (key === 'f' && possible) void toggleFullscreen();
		else if (net.view !== 'map') return;
		else if (key === '+' || key === '=') canvas?.zoom(1.6);
		else if (key === '-') canvas?.zoom(1 / 1.6);
		else if (key === '0') canvas?.showAll();
		else if (key === 'arrowleft') net.walk(-1);
		else if (key === 'arrowright') net.walk(1);
		else return;
		event.preventDefault();
	}
</script>

<svelte:window onkeydown={press} />

<div class="network">
	<section bind:this={stage} class="stage" aria-label={m.nmNetworkTitle()}>
		<div class="tools">
			<NetworkSearch {net} bind:input={search} />
			<button
				type="button"
				class={['tool', (net.filterCount || net.least > 1) && 'on']}
				aria-expanded={net.page === 'filters'}
				aria-controls="nm-network-filters"
				title={m.nmFilterTitle()}
				onclick={toggleFilters}
			>
				<IconFilter class="size-4" aria-hidden="true" />
				<span class="word">{m.nmFilterTitle()}</span>
				{#if chips.length}<span class="number">{n(chips.length)}</span>{/if}
			</button>
			<div
				class="switch"
				role="group"
				aria-label={m.nmNetViewAs()}
				{...{ focusgroup: 'toolbar' }}
				{@attach roving()}
			>
				<button
					type="button"
					aria-pressed={net.view === 'map'}
					title={m.nmNetMap()}
					onclick={() => (net.view = 'map')}
				>
					<IconMap class="size-4" aria-hidden="true" /><span class="word">{m.nmNetMap()}</span>
				</button>
				<button
					type="button"
					aria-pressed={net.view === 'table'}
					title={m.nmNetTableShort()}
					onclick={() => (net.view = 'table')}
				>
					<IconTable class="size-4" aria-hidden="true" /><span class="word"
						>{m.nmNetTableShort()}</span
					>
				</button>
			</div>
			<button
				type="button"
				class="tool square"
				aria-label={m.nmNetCopy()}
				title={m.nmNetCopy()}
				onclick={copyLink}
			>
				<IconLink class="size-4" aria-hidden="true" />
			</button>
			{#if possible}
				<button
					type="button"
					class="tool square full"
					aria-pressed={fullscreen}
					aria-label={m.nmNetFullscreen()}
					title="{m.nmNetFullscreen()} (F)"
					onclick={toggleFullscreen}
				>
					{#if fullscreen}
						<IconMinimize class="size-4" aria-hidden="true" />
					{:else}
						<IconMaximize class="size-4" aria-hidden="true" />
					{/if}
				</button>
			{/if}
		</div>

		{#if chips.length}
			<div class="chips" role="group" aria-label={m.nmFilterTitle()}>
				{#each chips as chip (chip.key)}
					<button
						type="button"
						aria-label={m.nmFilterRemove({ name: chip.label })}
						onclick={chip.clear}
					>
						{chip.label}
						<IconX class="size-3.5" aria-hidden="true" />
					</button>
				{/each}
				<button type="button" class="reset" onclick={resetFilters}>{m.nmFilterReset()}</button>
			</div>
		{/if}

		<div
			bind:this={body}
			class={['body', showPanel && 'beside']}
			bind:clientWidth={bodyWidth}
			bind:clientHeight={bodyHeight}
			style:--head={headHeight ? `${headHeight}px` : undefined}
			style:--seen={headHeight ? `${seen}px` : undefined}
			style:--tall={bodyHeight ? `${heights.high}px` : undefined}
		>
			<div class="picture">
				{#if net.view === 'map'}
					<NetworkCanvas bind:this={canvas} {net} {covered} alone={fullscreen} />
					{#if legend.length}
						<ul class="legend" aria-label={m.nmNetColor()} bind:clientHeight={legendHeight}>
							{#each legend as entry (entry.label)}
								<li><i style:--c={entry.color} aria-hidden="true"></i>{entry.label}</li>
							{/each}
						</ul>
					{/if}
					<p class="scale">
						<span>
							{m.nmFilterShowing({ shown: n(net.shown.length), total: n(net.nodes.length) })}
						</span>
						<span>
							{m.nmNetBubbleSize({
								metric: net.size === 'subscribers' ? m.nmSubscribers() : m.nmNetInfluence()
							})}
						</span>
					</p>
					{#if !net.shown.length}
						<div class="none">
							<p>{m.nmAskFiltered()}</p>
							<button type="button" onclick={resetFilters}>{m.nmFilterReset()}</button>
						</div>
					{/if}
				{:else}
					<NetworkTable {net} />
				{/if}
			</div>

			{#if showPanel}
				<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
				<section
					bind:this={panel}
					class={['panel', held !== null && 'held', snap === 'low' && !docked && 'low']}
					bind:clientWidth={panelWidth}
					aria-label={m.nmNetPanel()}
					onfocusout={(event) => {
						// A removed button leaves without a next one: then the keyboard is still here.
						if (event.relatedTarget) inside = panel!.contains(event.relatedTarget as Node);
					}}
					onfocusin={(event) => {
						inside = true;
						// Tabbing into what the lowered sheet hides brings it up.
						if (docked || snap !== 'low' || !(event.target as Element).matches(':focus-visible'))
							return;
						if (!(event.target as Element).closest('[data-grip], [data-lead]')) snap = 'half';
					}}
				>
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<div class="grip" data-grip onpointerdown={grip}>
						<button
							type="button"
							class="handle"
							aria-expanded={snap !== 'low'}
							aria-label={snap === 'low' ? m.nmNetPanelOpen() : m.nmNetPanelClose()}
							onclick={toggleSheet}
						></button>
						{#if !net.picked && net.page !== 'filters'}
							<div
								class="pages"
								role="group"
								aria-label={m.nmNetPanel()}
								{...{ focusgroup: 'toolbar' }}
								{@attach roving()}
							>
								{#each pages as { id, label } (id)}
									<button type="button" aria-pressed={net.page === id} onclick={() => open(id)}>
										{label}
									</button>
								{/each}
							</div>
						{/if}
					</div>
					<div bind:this={scroller} class="scroller">
						<div id={net.page === 'filters' ? 'nm-network-filters' : undefined} class="content">
							{#if net.page === 'filters'}
								<NetworkFilterPanel {net} onclose={toggleFilters} />
							{:else if net.picked}
								<NetworkChannelPanel {net} node={net.picked} {member} />
							{:else if net.page === 'chain'}
								<NetworkChain {net} />
							{:else if net.page === 'groups'}
								<NetworkCommunities {net} />
							{:else}
								<NetworkAnswers {net} />
							{/if}
						</div>
					</div>
				</section>
			{/if}
		</div>
	</section>
</div>

<style>
	.network {
		/* Wide windows give the map more than the width of a text. */
		--wide: 100%;
		width: var(--wide);
		margin-inline: calc((100% - var(--wide)) / 2);
		container: network / inline-size;
	}
	@media (width >= 80rem) {
		.network {
			--wide: clamp(100%, calc(100vw - var(--rail-width) - 5rem), 100rem);
		}
	}
	.stage {
		display: grid;
		height: max(30rem, calc(100dvh - var(--site-header, 4rem) - 12.5rem));
		max-height: 66rem;
		grid-template-rows: auto auto minmax(0, 1fr);
		grid-template-columns: minmax(0, 1fr);
		overflow: clip;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
	}
	/* A phone has a shorter heading, and the bar of the section at its lower edge. */
	@media (width < 40rem) {
		.stage {
			height: max(30rem, calc(100dvh - var(--site-header, 4rem) - 8.25rem));
		}
	}
	.stage:fullscreen {
		width: 100vw;
		height: 100dvh;
		max-height: none;
		border: 0;
		border-radius: 0;
	}

	.tools {
		z-index: 3;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		border-bottom: 1px solid var(--line);
		padding: 0.6rem;
	}
	.tool,
	.switch button {
		display: inline-flex;
		min-width: 2.75rem;
		height: 2.75rem;
		flex: none;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		padding: 0 0.85rem;
		font-size: 0.85rem;
		font-weight: 650;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			background-color 150ms ease,
			color 150ms ease;
	}
	.tool:hover {
		border-color: var(--accent);
	}
	.tool[aria-expanded='true'],
	.tool.on {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.square {
		padding: 0;
	}
	.number {
		min-width: 1.25rem;
		border-radius: 999px;
		background: var(--accent);
		padding: 0 0.35rem;
		font-size: 0.72rem;
		font-weight: 800;
		line-height: 1.25rem;
		text-align: center;
		color: var(--accent-ink);
	}
	.switch {
		display: flex;
		flex: none;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		padding: 2px;
	}
	.switch button {
		position: relative;
		height: calc(2.75rem - 6px);
		border: 0;
		border-radius: 0.75rem;
		color: var(--muted);
	}
	/* As tall for a thumb as the buttons beside it. */
	.switch button::after {
		content: '';
		position: absolute;
		inset: -3px 0;
	}
	.switch button:hover {
		color: var(--strong);
	}
	.switch button[aria-pressed='true'] {
		background: var(--accent);
		color: var(--accent-ink);
	}
	@container network (width < 44rem) {
		.tools {
			gap: 0.35rem;
			padding: 0.5rem;
		}
		.word,
		.full {
			display: none;
		}
		.tool {
			padding: 0 0.6rem;
		}
		.switch button {
			min-width: 2.4rem;
			padding: 0;
		}
	}
	@container network (width < 24rem) {
		/* The address bar of the phone has the link as well. */
		.square {
			display: none;
		}
	}

	.chips {
		grid-row: 2;
		display: flex;
		gap: 0.4rem;
		overflow-x: auto;
		border-bottom: 1px solid var(--line);
		padding: 0.4rem 0.6rem;
		scrollbar-width: none;
	}
	.chips button {
		display: inline-flex;
		min-height: 2rem;
		flex: none;
		align-items: center;
		gap: 0.35rem;
		border-radius: 999px;
		background: var(--accent-soft);
		padding: 0 0.6rem 0 0.8rem;
		font-size: 0.8rem;
		font-weight: 650;
		color: var(--strong);
	}
	@media (pointer: coarse) {
		.chips button {
			min-height: 2.75rem;
		}
	}
	.chips button:hover {
		background: var(--ring);
	}
	.chips .reset {
		background: none;
		color: var(--accent);
	}

	.body {
		position: relative;
		grid-row: 3;
		min-height: 0;
		overflow: clip;
	}
	.picture {
		position: absolute;
		inset: 0;
	}
	.beside .picture {
		/* The round corners of the sheet lie on the map. */
		--lap: 1rem;
		bottom: calc(var(--head, 9.25rem) - var(--lap));
	}
	.legend {
		position: absolute;
		top: 0.75rem;
		left: 0.75rem;
		display: grid;
		gap: 0.15rem;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		background: color-mix(in srgb, var(--card) 88%, transparent);
		padding: 0.5rem 0.75rem;
		font-size: 0.78rem;
		pointer-events: none;
	}
	.legend li {
		display: flex;
		align-items: center;
		gap: 0.45rem;
	}
	@container network (width < 44rem) {
		.legend {
			inset: 0 0 auto;
			display: flex;
			flex-wrap: wrap;
			justify-content: center;
			gap: 0.1rem 0.8rem;
			border-width: 0 0 1px;
			border-radius: 0;
		}
	}
	i {
		width: 0.65rem;
		height: 0.65rem;
		border-radius: 999px;
		background: var(--c);
	}
	.scale {
		position: absolute;
		right: 0.75rem;
		bottom: calc(0.7rem + var(--lap, 0rem));
		display: grid;
		font-size: 0.72rem;
		line-height: 1.4;
		text-align: right;
		color: var(--muted);
		pointer-events: none;
	}
	.none {
		position: absolute;
		inset: 0;
		display: grid;
		align-content: center;
		justify-items: center;
		gap: 0.75rem;
		padding: 1.5rem;
		text-align: center;
	}
	.none button {
		min-height: 2.75rem;
		border-radius: 999px;
		background: var(--accent);
		padding: 0 1.25rem;
		font-weight: 650;
		color: var(--accent-ink);
	}

	/* On a narrow stage the panel is a sheet: its first lines always show, a finger or a tap
	   brings up the rest. */
	.panel {
		position: absolute;
		z-index: 2;
		inset: auto 0 0;
		display: flex;
		height: 92%;
		flex-direction: column;
		border-top: 1px solid var(--line);
		border-radius: 1.1rem 1.1rem 0 0;
		background: var(--card);
		box-shadow: 0 -10px 30px -18px rgb(0 0 0 / 0.5);
		translate: 0 calc(100% - var(--seen, 9.25rem));
		transition: translate 280ms cubic-bezier(0.2, 0.8, 0.3, 1);
	}
	.panel.held {
		transition: none;
	}
	.grip {
		position: relative;
		flex: none;
		padding: 1.1rem 0.6rem 0;
		touch-action: none;
	}
	.handle {
		position: absolute;
		inset: 0 0 auto;
		height: 1.5rem;
		cursor: grab;
	}
	.handle::before {
		content: '';
		position: absolute;
		top: 0.45rem;
		left: 50%;
		width: 2.5rem;
		height: 0.28rem;
		border-radius: 999px;
		background: color-mix(in srgb, var(--muted) 45%, transparent);
		translate: -50% 0;
	}
	.pages {
		display: flex;
		gap: 0.25rem;
		border-radius: 0.9rem;
		background: color-mix(in srgb, var(--bg-2) 65%, transparent);
		padding: 0.2rem;
	}
	.pages button {
		min-width: 0;
		min-height: 2.5rem;
		flex: 1 1 auto;
		overflow: hidden;
		border-radius: 0.75rem;
		padding: 0 0.6rem;
		font-size: 0.82rem;
		font-weight: 650;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--muted);
		transition:
			background-color 150ms ease,
			color 150ms ease;
	}
	@media (pointer: coarse) {
		.pages button {
			min-height: 2.75rem;
		}
	}
	/* Three long words side by side on the narrowest phones. */
	@media (max-width: 22.5rem) {
		.pages {
			gap: 0.1rem;
		}
		.pages button {
			padding: 0 0.2rem;
			font-size: 0.78rem;
		}
	}
	.pages button:hover {
		color: var(--strong);
	}
	.pages button[aria-pressed='true'] {
		background: var(--card);
		box-shadow: 0 1px 3px rgb(0 0 0 / 0.18);
		color: var(--strong);
	}
	.scroller {
		min-height: 0;
		flex: 1;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-width: thin;
	}
	.low .scroller {
		overflow: hidden;
	}
	.content {
		/* The end stays within reach while the sheet is only half up. */
		padding: 0 0.6rem calc(var(--tall, 40rem) - var(--seen, 9.25rem) + 1.25rem);
	}
	/* Every page of the panel starts with a heading and one sentence. */
	.content :global(.lead) {
		padding: 0.7rem 0.5rem 0.4rem;
	}
	.content :global(.lead:not(.flex)) {
		display: flow-root;
	}
	.content :global(.lead h2) {
		font-size: 1.05rem;
		font-weight: 800;
		line-height: 1.25;
		color: var(--strong);
	}
	.content :global(.lead p) {
		margin-top: 0.2rem;
		font-size: 0.875rem;
		line-height: 1.4;
		color: var(--ink);
	}
	/* The text flows around the arrows: beside them the heading, below them the full width. */
	.content :global(.turn) {
		display: flex;
		float: right;
		margin: -0.65rem -0.4rem -0.35rem 0.25rem;
	}
	.content :global(.turn button) {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		place-items: center;
		border-radius: 999px;
		color: var(--accent);
		transition: background-color 150ms ease;
	}
	.content :global(.turn button + button) {
		margin-left: -0.35rem;
	}
	.content :global(.turn button:hover) {
		background: var(--accent-soft);
	}

	/* With room it stands beside the map, and so it does on a phone held sideways. */
	.body {
		--side: 22rem;
	}
	@container network (width >= 54rem) {
		.beside .picture {
			--lap: 0rem;
			inset: 0 var(--side) 0 0;
		}
		.panel {
			inset: 0 0 0 auto;
			width: var(--side);
			height: auto;
			border-top: 0;
			border-left: 1px solid var(--line);
			border-radius: 0;
			box-shadow: none;
			translate: none;
			transition: none;
		}
		.grip {
			padding-top: 0.6rem;
			touch-action: auto;
		}
		.handle {
			display: none;
		}
		.low .scroller {
			overflow-y: auto;
		}
		.content {
			padding-bottom: 1.25rem;
		}
	}
	@media (width >= 40rem) and (height < 30rem) {
		.body {
			--side: 18.5rem;
		}
		.beside .picture {
			--lap: 0rem;
			inset: 0 var(--side) 0 0;
		}
		.panel {
			inset: 0 0 0 auto;
			width: var(--side);
			height: auto;
			border-top: 0;
			border-left: 1px solid var(--line);
			border-radius: 0;
			box-shadow: none;
			translate: none;
			transition: none;
		}
		.grip {
			padding-top: 0.6rem;
			touch-action: auto;
		}
		.handle {
			display: none;
		}
		.low .scroller {
			overflow-y: auto;
		}
		.content {
			padding-bottom: 1.25rem;
		}
	}

	button:focus-visible,
	.content :global(.turn button:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.handle:focus-visible::before {
		outline: 2px solid var(--accent);
		outline-offset: 3px;
	}

	@media (prefers-reduced-motion: reduce) {
		.panel {
			transition: none;
		}
	}
</style>
