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

	const low = $derived(snap === 'low' && !docked);
	const controlBase =
		'inline-flex h-11 min-w-11 flex-none items-center justify-center gap-[0.45rem] text-[0.85rem] font-[650] text-strong transition-[border-color,background-color,color] duration-150 ease-[ease] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1 motion-reduce:transition-none';
	const tool = `${controlBase} rounded-[0.9rem] border border-line px-[0.85rem] hover:border-accent aria-expanded:border-accent aria-expanded:bg-accent-soft @max-[44rem]/network:px-[0.6rem]`;
	const toolSquare = `${controlBase} rounded-[0.9rem] border border-line px-0 hover:border-accent @max-[44rem]/network:px-[0.6rem]`;
	const switchButton = `${controlBase} relative h-[calc(2.75rem-6px)] rounded-[0.75rem] border-0 px-[0.85rem] text-muted hover:text-strong aria-pressed:bg-accent aria-pressed:text-accent-ink after:absolute after:inset-x-0 after:-inset-y-[3px] after:content-[''] @max-[44rem]/network:min-w-[2.4rem] @max-[44rem]/network:px-0`;
	const chipBase =
		'inline-flex min-h-8 flex-none items-center gap-[0.35rem] rounded-full pr-[0.6rem] pl-[0.8rem] text-[0.8rem] font-[650] text-strong transition-colors hover:bg-[var(--ring)] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1 pointer-coarse:min-h-11 motion-reduce:transition-none';
	const chipButton = `${chipBase} bg-accent-soft`;
	const chipReset = `${chipBase} bg-transparent text-accent`;
	const pageButton =
		'min-w-0 min-h-10 flex-[1_1_auto] overflow-hidden rounded-[0.75rem] px-[0.6rem] text-[0.82rem] font-[650] text-ellipsis whitespace-nowrap text-muted transition-[background-color,color] duration-150 ease-[ease] hover:text-strong aria-pressed:bg-card aria-pressed:text-strong aria-pressed:shadow-[0_1px_3px_rgb(0_0_0/0.18)] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1 pointer-coarse:min-h-11 motion-reduce:transition-none max-[22.5rem]:px-[0.2rem] max-[22.5rem]:text-[0.78rem]';
	const dockSide = `[@media(width>=40rem)_and_(height<30rem)]:inset-y-0 [@media(width>=40rem)_and_(height<30rem)]:right-0 [@media(width>=40rem)_and_(height<30rem)]:left-auto [@media(width>=40rem)_and_(height<30rem)]:h-auto [@media(width>=40rem)_and_(height<30rem)]:w-[var(--side)] [@media(width>=40rem)_and_(height<30rem)]:border-t-0 [@media(width>=40rem)_and_(height<30rem)]:border-l [@media(width>=40rem)_and_(height<30rem)]:border-line [@media(width>=40rem)_and_(height<30rem)]:rounded-none [@media(width>=40rem)_and_(height<30rem)]:shadow-none [@media(width>=40rem)_and_(height<30rem)]:[translate:none] [@media(width>=40rem)_and_(height<30rem)]:transition-none`;
	const dockWide =
		'@min-[54rem]/network:inset-y-0 @min-[54rem]/network:right-0 @min-[54rem]/network:left-auto @min-[54rem]/network:h-auto @min-[54rem]/network:w-[var(--side)] @min-[54rem]/network:border-t-0 @min-[54rem]/network:border-l @min-[54rem]/network:border-line @min-[54rem]/network:rounded-none @min-[54rem]/network:shadow-none @min-[54rem]/network:[translate:none] @min-[54rem]/network:transition-none';
	const pictureBeside = `bottom-[calc(var(--head,9.25rem)-var(--lap))] [--lap:1rem] @min-[54rem]/network:bottom-0 @min-[54rem]/network:right-[var(--side)] @min-[54rem]/network:[--lap:0rem] [@media(width>=40rem)_and_(height<30rem)]:bottom-0 [@media(width>=40rem)_and_(height<30rem)]:right-[var(--side)] [@media(width>=40rem)_and_(height<30rem)]:[--lap:0rem]`;
	const gripDock = `@min-[54rem]/network:pt-[0.6rem] @min-[54rem]/network:touch-auto [@media(width>=40rem)_and_(height<30rem)]:pt-[0.6rem] [@media(width>=40rem)_and_(height<30rem)]:touch-auto`;
	const handleDock = '@min-[54rem]/network:hidden [@media(width>=40rem)_and_(height<30rem)]:hidden';
	const contentDock = `@min-[54rem]/network:pb-5 [@media(width>=40rem)_and_(height<30rem)]:pb-5`;
</script>

<svelte:window onkeydown={press} />

<div
	class="@container/network mx-[calc((100%_-_var(--wide))_/_2)] w-[var(--wide)] [--wide:100%] min-[80rem]:[--wide:clamp(100%,calc(100vw_-_var(--rail-width)_-_5rem),100rem)]"
>
	<section
		bind:this={stage}
		class="grid h-[max(30rem,calc(100dvh-var(--site-header)-12.5rem))] max-h-[66rem] grid-cols-[minmax(0,1fr)] grid-rows-[auto_auto_minmax(0,1fr)] overflow-clip rounded-[1.25rem] border border-line bg-card max-sm:h-[max(30rem,calc(100dvh-var(--site-header)-8.25rem))] [&:fullscreen]:h-dvh [&:fullscreen]:w-screen [&:fullscreen]:max-h-none [&:fullscreen]:rounded-none [&:fullscreen]:border-0"
		aria-label={m.nmNetworkTitle()}
	>
		<div
			class="z-3 flex items-center gap-2 border-b border-line p-[0.6rem] @max-[44rem]/network:gap-[0.35rem] @max-[44rem]/network:p-2"
		>
			<NetworkSearch {net} bind:input={search} />
			<button
				type="button"
				class={[tool, (net.filterCount || net.least > 1) && 'border-accent! bg-accent-soft!']}
				aria-expanded={net.page === 'filters'}
				aria-controls="nm-network-filters"
				title={m.nmFilterTitle()}
				onclick={toggleFilters}
			>
				<IconFilter class="size-4" aria-hidden="true" />
				<span class="word @max-[44rem]/network:hidden">{m.nmFilterTitle()}</span>
				{#if chips.length}
					<span
						class="min-w-5 rounded-full bg-accent px-[0.35rem] text-center text-[0.72rem] leading-5 font-extrabold text-accent-ink"
						>{n(chips.length)}</span
					>
				{/if}
			</button>
			<div
				class="flex flex-none rounded-[0.9rem] border border-line p-[2px]"
				role="group"
				aria-label={m.nmNetViewAs()}
				{...{ focusgroup: 'toolbar' }}
				{@attach roving()}
			>
				<button
					type="button"
					class={switchButton}
					aria-pressed={net.view === 'map'}
					title={m.nmNetMap()}
					onclick={() => (net.view = 'map')}
				>
					<IconMap class="size-4" aria-hidden="true" /><span
						class="word @max-[44rem]/network:hidden">{m.nmNetMap()}</span
					>
				</button>
				<button
					type="button"
					class={switchButton}
					aria-pressed={net.view === 'table'}
					title={m.nmNetTableShort()}
					onclick={() => (net.view = 'table')}
				>
					<IconTable class="size-4" aria-hidden="true" /><span
						class="word @max-[44rem]/network:hidden">{m.nmNetTableShort()}</span
					>
				</button>
			</div>
			<button
				type="button"
				class="{toolSquare} @max-[24rem]/network:hidden"
				aria-label={m.nmNetCopy()}
				title={m.nmNetCopy()}
				onclick={copyLink}
			>
				<IconLink class="size-4" aria-hidden="true" />
			</button>
			{#if possible}
				<button
					type="button"
					class="{toolSquare} @max-[44rem]/network:hidden @max-[24rem]/network:hidden"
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
			<div
				class="row-start-2 flex gap-[0.4rem] overflow-x-auto border-b border-line px-[0.6rem] py-[0.4rem] [scrollbar-width:none]"
				role="group"
				aria-label={m.nmFilterTitle()}
			>
				{#each chips as chip (chip.key)}
					<button
						type="button"
						class={chipButton}
						aria-label={m.nmFilterRemove({ name: chip.label })}
						onclick={chip.clear}
					>
						{chip.label}
						<IconX class="size-3.5" aria-hidden="true" />
					</button>
				{/each}
				<button type="button" class={chipReset} onclick={resetFilters}>{m.nmFilterReset()}</button>
			</div>
		{/if}

		<div
			bind:this={body}
			class="relative row-start-3 min-h-0 overflow-clip [--side:22rem] [@media(width>=40rem)_and_(height<30rem)]:[--side:18.5rem]"
			bind:clientWidth={bodyWidth}
			bind:clientHeight={bodyHeight}
			style:--head={headHeight ? `${headHeight}px` : undefined}
			style:--seen={headHeight ? `${seen}px` : undefined}
			style:--tall={bodyHeight ? `${heights.high}px` : undefined}
		>
			<div class="absolute inset-0 {showPanel ? pictureBeside : ''}">
				{#if net.view === 'map'}
					<NetworkCanvas bind:this={canvas} {net} {covered} alone={fullscreen} />
					{#if legend.length}
						<ul
							class="absolute top-3 left-3 grid gap-[0.15rem] rounded-[0.8rem] border border-line bg-[color-mix(in_srgb,var(--card)_88%,transparent)] px-3 py-2 text-[0.78rem] pointer-events-none @max-[44rem]/network:inset-x-0 @max-[44rem]/network:top-0 @max-[44rem]/network:bottom-auto @max-[44rem]/network:flex @max-[44rem]/network:flex-wrap @max-[44rem]/network:justify-center @max-[44rem]/network:gap-x-[0.8rem] @max-[44rem]/network:gap-y-[0.1rem] @max-[44rem]/network:rounded-none @max-[44rem]/network:border-x-0 @max-[44rem]/network:border-t-0 @max-[44rem]/network:border-b"
							aria-label={m.nmNetColor()}
							bind:clientHeight={legendHeight}
						>
							{#each legend as entry (entry.label)}
								<li class="flex items-center gap-[0.45rem]">
									<i
										class="size-[0.65rem] rounded-full bg-[var(--c)]"
										style:--c={entry.color}
										aria-hidden="true"
									></i>{entry.label}
								</li>
							{/each}
						</ul>
					{/if}
					<p
						class="absolute right-3 bottom-[calc(0.7rem+var(--lap,0rem))] grid text-right text-[0.72rem] leading-[1.4] text-muted pointer-events-none"
					>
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
						<div
							class="absolute inset-0 grid content-center justify-items-center gap-3 p-6 text-center"
						>
							<p>{m.nmAskFiltered()}</p>
							<button
								type="button"
								class="min-h-11 rounded-full bg-accent px-5 font-[650] text-accent-ink focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1"
								onclick={resetFilters}>{m.nmFilterReset()}</button
							>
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
					class={[
						'absolute inset-x-0 bottom-0 z-2 flex h-[92%] flex-col rounded-t-[1.1rem] border-t border-line bg-card shadow-[0_-10px_30px_-18px_rgb(0_0_0/0.5)] [translate:0_calc(100%-var(--seen,9.25rem))]',
						held !== null
							? '[transition:none]'
							: 'transition-[translate] duration-[280ms] ease-[cubic-bezier(0.2,0.8,0.3,1)] motion-reduce:transition-none',
						dockWide,
						dockSide
					]}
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
					<div
						class="relative flex-none px-[0.6rem] pt-[1.1rem] touch-none {gripDock}"
						data-grip
						onpointerdown={grip}
					>
						<button
							type="button"
							class="absolute inset-x-0 top-0 h-6 cursor-grab before:absolute before:top-[0.45rem] before:left-1/2 before:h-[0.28rem] before:w-10 before:rounded-full before:bg-[color-mix(in_srgb,var(--muted)_45%,transparent)] before:content-[''] before:[translate:-50%_0] focus-visible:before:outline-2 focus-visible:before:outline-accent focus-visible:before:outline-offset-[3px] {handleDock}"
							aria-expanded={snap !== 'low'}
							aria-label={snap === 'low' ? m.nmNetPanelOpen() : m.nmNetPanelClose()}
							onclick={toggleSheet}
						></button>
						{#if !net.picked && net.page !== 'filters'}
							<div
								class="flex gap-1 rounded-[0.9rem] bg-[color-mix(in_srgb,var(--bg-2)_65%,transparent)] p-[0.2rem] max-[22.5rem]:gap-[0.1rem]"
								role="group"
								aria-label={m.nmNetPanel()}
								{...{ focusgroup: 'toolbar' }}
								{@attach roving()}
							>
								{#each pages as { id, label } (id)}
									<button
										type="button"
										class={pageButton}
										aria-pressed={net.page === id}
										onclick={() => open(id)}
									>
										{label}
									</button>
								{/each}
							</div>
						{/if}
					</div>
					<div
						bind:this={scroller}
						class="min-h-0 flex-1 overscroll-contain [scrollbar-width:thin] {low
							? `overflow-hidden @min-[54rem]/network:overflow-y-auto [@media(width>=40rem)_and_(height<30rem)]:overflow-y-auto`
							: 'overflow-y-auto'}"
					>
						<div
							id={net.page === 'filters' ? 'nm-network-filters' : undefined}
							class="px-[0.6rem] pb-[calc(var(--tall,40rem)_-_var(--seen,9.25rem)_+_1.25rem)] {contentDock}"
						>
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
