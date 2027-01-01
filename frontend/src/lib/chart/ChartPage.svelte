<script lang="ts">
	/** The chart tool: the finished picture always in view, everything that shapes it beside it. */
	import { onMount } from 'svelte';
	import { browser } from '$app/env';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import {
		DEFAULT_CHART_WATERMARK,
		normalizeChartWatermark,
		watermarkAspect,
		watermarkSrc
	} from '#lib/brandWatermark.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { canvasMeasure, loadPictureFonts, roughMeasure } from '#lib/pictureText.js';
	import SeoHead from '#lib/SeoHead.svelte';
	import { isTyping, modKey, pageKey, shortcuts } from '#lib/shortcuts.svelte.js';
	import { toasts } from '#lib/toast.svelte.js';
	import IconCheck from '~icons/lucide/circle-check';
	import IconGallery from '~icons/lucide/gallery-vertical-end';
	import IconLook from '~icons/lucide/palette';
	import IconPlay from '~icons/lucide/play';
	import IconPlus from '~icons/lucide/plus';
	import IconRedo from '~icons/lucide/redo-2';
	import IconTable from '~icons/lucide/table';
	import IconText from '~icons/lucide/type';
	import IconTip from '~icons/lucide/lightbulb';
	import IconType from '~icons/lucide/chart-column-big';
	import IconUndo from '~icons/lucide/undo-2';
	import IconX from '~icons/lucide/x';
	import ChartFigure from './ChartFigure.svelte';
	import ChartsDialog from './ChartsDialog.svelte';
	import DataPanel from './DataPanel.svelte';
	import ExportMenu from './ExportMenu.svelte';
	import LookPanel from './LookPanel.svelte';
	import TextPanel from './TextPanel.svelte';
	import TypePicker from './TypePicker.svelte';
	import { charts, usualFormat } from './charts.svelte.js';
	import {
		FORMATS,
		advise,
		hasData,
		newDoc,
		parseTable,
		recommend,
		rowsOf,
		sameColumns,
		seriesOf,
		type Advice,
		type ChartDoc,
		type Table
	} from './model.js';
	import { layoutScene } from './scene.js';
	import { chartFromHash, decodeChart } from './share.js';
	import { adviceText, describe, naming } from './wording.js';

	let { canSvgExport = true }: { canSvgExport?: boolean } = $props();

	const doc = $derived(charts.doc);
	const change = (patch: Partial<ChartDoc>, key = '') => charts.change(patch, key);
	const ghostClass =
		'enabled:hover:border-accent enabled:hover:bg-accent-soft enabled:active:scale-95 motion-reduce:enabled:active:scale-100 disabled:opacity-45';

	// ── Watermark ──
	const brand = $derived(
		page.data?.watermark ? normalizeChartWatermark(page.data.watermark) : DEFAULT_CHART_WATERMARK
	);
	const brandSrc = $derived(watermarkSrc(brand.asset, 'tight'));
	const watermark = $derived(brandSrc ? { src: brandSrc, opacity: brand.opacity } : null);

	// ── The picture ──
	let drawn = $state(false);
	let fonts = $state(0);
	let replays = $state(0);
	const scene = $derived.by(() => {
		// Text is measured, so the layout is made again once the picture's fonts are there.
		void fonts;
		return layoutScene(doc, {
			measure: browser ? canvasMeasure : roughMeasure,
			locale: localeState.value,
			names: naming(),
			watermark: brandSrc
				? { corners: brand.positions, aspect: watermarkAspect(brand.asset, 'tight') }
				: null
		});
	});
	const label = $derived(drawn ? describe(doc, localeState.value) : m.chWorking());

	onMount(() => {
		charts.load();
		void openFromLink();
		const waiting = setTimeout(() => (drawn = true), 1200);
		loadPictureFonts().then(() => {
			clearTimeout(waiting);
			fonts++;
			drawn = true;
		});
		const flush = () => charts.flush();
		window.addEventListener('pagehide', flush);
		return () => {
			clearTimeout(waiting);
			window.removeEventListener('pagehide', flush);
			charts.flush();
		};
	});

	/** A shared chart opens as a new one; the reader's own stay in the list. */
	async function openFromLink() {
		const code = chartFromHash(location.hash);
		if (!code) return;
		const shared = await decodeChart(code);
		if (shared && hasData(shared)) {
			if (charts.receive(shared)) toasts.show(m.chLinkOpened(), { tone: 'info' });
		} else toasts.show(m.chLinkBad(), { tone: 'error' });
		const url = new URL(location.href);
		url.hash = '';
		void goto(url, { state: page.state, shallow: true, replace: true });
	}

	// ── Highlight ──
	const focusName = $derived.by(() => {
		if (!doc.focus) return '';
		const [kind, index] = doc.focus.split(':');
		const series = seriesOf(doc, naming());
		if (kind === 'series') return series.find((one) => one.column === Number(index))?.name ?? '';
		return rowsOf(doc, series, naming()).find((row) => row.index === Number(index))?.name ?? '';
	});
	const highlight = (focus: string) => change({ focus: doc.focus === focus ? null : focus });

	// ── Advice ──
	const tips = $derived(drawn && hasData(doc) ? advise(doc, naming()).slice(0, 3) : []);
	async function follow(tip: Advice) {
		if (tip.fix) {
			change(tip.fix);
			return;
		}
		tab = tip.id === 'noTitle' || tip.id === 'noSource' ? 'text' : 'data';
		await Promise.resolve();
		requestAnimationFrame(() => {
			const field =
				tab === 'text'
					? document.getElementById(tip.id === 'noTitle' ? 'chart-title' : 'chart-source')
					: document.querySelector<HTMLElement>('.sheet .is-bad, .sheet [data-cell="0 0"]');
			field?.focus({ preventScroll: false });
		});
	}

	// ── Tabs ──
	const TABS = [
		{ id: 'type', icon: IconType, label: m.chTabType },
		{ id: 'data', icon: IconTable, label: m.chTabData },
		{ id: 'text', icon: IconText, label: m.chTabText },
		{ id: 'look', icon: IconLook, label: m.chTabLook }
	] as const;
	type Tab = (typeof TABS)[number]['id'];
	let tab = $state<Tab>('type');
	let stageHeight = $state(0);
	let underHeight = $state(0);
	let tabrowHeight = $state(0);

	function onTabKey(event: KeyboardEvent) {
		const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
		if (!step) return;
		event.preventDefault();
		const index = TABS.findIndex((item) => item.id === tab);
		tab = TABS[(index + step + TABS.length) % TABS.length].id;
		document.getElementById(`chart-tab-${tab}`)?.focus();
	}

	// ── Files ──
	let dropping = $state(false);
	async function openFile(file: File) {
		const table = file.size < 2_000_000 ? parseTable(await file.text()) : null;
		if (!table) {
			toasts.show(m.chPasteEmpty(), { tone: 'error' });
			return;
		}
		takeTable(table);
	}
	/** Newer figures for the same columns update the chart; anything else becomes a new one, so
	 *  an old title never stands above figures it does not describe. */
	function takeTable(table: Table) {
		tab = 'data';
		const rows = table.rows.length;
		const update = !hasData(doc) || sameColumns(doc.table, table);
		if (update) {
			const type = hasData(doc) ? doc.type : recommend(table)[0];
			change({ table, type, focus: null });
			toasts.show(m.chPasted({ rows }), {
				action: { label: m.toastUndo(), run: () => charts.undo() }
			});
			return;
		}
		const before = charts.openId;
		charts.start(newDoc({ table, type: recommend(table)[0], format: doc.format }));
		const kept = charts.list.some((item) => item.id === before);
		toasts.show(kept ? m.chNewFromTable({ rows }) : m.chPasted({ rows }));
	}
	const carriesFile = (event: DragEvent) => event.dataTransfer?.types.includes('Files');
	function ondragover(event: DragEvent) {
		if (!carriesFile(event)) return;
		event.preventDefault();
		dropping = true;
	}
	function ondrop(event: DragEvent) {
		if (!carriesFile(event)) return;
		event.preventDefault();
		dropping = false;
		const file = event.dataTransfer?.files[0];
		if (file) void openFile(file);
	}

	// ── Keys ──
	let shelf = $state(false);
	let exporter = $state<ReturnType<typeof ExportMenu>>();
	$effect(() =>
		shortcuts.register([
			{ keys: [modKey(), 'Z'], label: m.toastUndo },
			{ keys: [modKey(), '⇧', 'Z'], label: m.chRedo },
			{ keys: ['S'], label: m.chSave },
			{ keys: ['R'], label: m.chReplay },
			{ keys: ['M'], label: m.chMine }
		])
	);
	function onkeydown(event: KeyboardEvent) {
		if ((event.metaKey || event.ctrlKey) && !event.altKey && !isTyping(event.target)) {
			const key = event.key.toLowerCase();
			if (key !== 'z' && key !== 'y') return;
			event.preventDefault();
			if (key === 'y' || event.shiftKey) charts.redo();
			else charts.undo();
			return;
		}
		const key = pageKey(event);
		if (key === 's') void exporter?.savePicture();
		else if (key === 'r') replays++;
		else if (key === 'm') shelf = true;
	}
</script>

<svelte:window
	{onkeydown}
	{ondragover}
	{ondrop}
	ondragleave={(event) => {
		if (!event.relatedTarget) dropping = false;
	}}
	onstorage={() => charts.refresh()}
/>

<SeoHead title={m.chTitle()} description={m.chDescription()} path="/chart" />

<main
	class="tool mx-auto w-full max-w-wide min-w-0 px-[var(--page-gutter)] pt-[var(--page-top)] pb-[calc(var(--page-bottom)_+_var(--dock-height,0px))] [--chart-fit:calc(100dvh_-_var(--sticky-top)_-_var(--chart-under,3.5rem)_-_var(--sticky-gap))]"
	style:--stage-height="{stageHeight}px"
	style:--chart-under={underHeight > 0 ? `${underHeight}px` : undefined}
	style:--tabrow-height={tabrowHeight > 0 ? `${tabrowHeight}px` : undefined}
>
	<header
		class="bar mb-3 flex items-center gap-[0.6rem] max-[47.99rem]:mb-[0.35rem] max-[47.99rem]:gap-[0.4rem]"
	>
		<h1
			class="mr-2 font-display text-[clamp(1.35rem,2.2vw,1.75rem)] leading-[1.2] max-[47.99rem]:absolute max-[47.99rem]:h-px max-[47.99rem]:w-px max-[47.99rem]:overflow-hidden max-[47.99rem]:[clip-path:inset(50%)]"
		>
			{m.chTitle()}
		</h1>
		<button
			type="button"
			class="ghost inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-[0.8rem] border border-line bg-card px-[0.9rem] text-sm font-bold whitespace-nowrap text-strong transition-[border-color,background-color,transform,translate,scale] duration-150 ease-out [&>svg]:flex-none {ghostClass}"
			onclick={() => (shelf = true)}
		>
			<IconGallery class="size-4" aria-hidden="true" />
			<span
				class="long max-[26rem]:absolute max-[26rem]:h-px max-[26rem]:w-px max-[26rem]:overflow-hidden max-[26rem]:[clip-path:inset(50%)]"
				>{m.chMine()}</span
			>
			{#if charts.list.length}
				{#key charts.list.length}<span
						class="amount rounded-full bg-accent-soft px-[0.45rem] text-xs tabular-nums text-accent motion-safe:animate-[panel-in_240ms_ease-out] max-[21.5rem]:hidden"
						>{charts.list.length}</span
					>{/key}
			{/if}
		</button>
		<button
			type="button"
			class="ghost is-icon inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-[0.8rem] border border-line bg-card p-0 text-sm font-bold whitespace-nowrap text-strong transition-[border-color,background-color,transform,translate,scale] duration-150 ease-out [&>svg]:flex-none {ghostClass}"
			aria-label={m.chNew()}
			title={m.chNew()}
			onclick={() => {
				charts.start(newDoc({ format: usualFormat() }));
				tab = 'data';
			}}
		>
			<IconPlus class="size-4" aria-hidden="true" />
		</button>
		<span class="spacer flex-1"></span>
		<ExportMenu bind:this={exporter} {doc} {scene} {watermark} {canSvgExport} />
	</header>

	<div
		class="work grid grid-cols-[minmax(0,1fr)_minmax(21rem,27rem)] items-start gap-5 [@media(max-width:63.99rem)_and_(orientation:portrait)]:flex [@media(max-width:63.99rem)_and_(orientation:portrait)]:flex-col [@media(max-width:63.99rem)_and_(orientation:portrait)]:items-stretch [@media(max-width:63.99rem)_and_(orientation:portrait)]:gap-[0.9rem] [@media(max-width:47.99rem)_and_(min-height:30rem)]:flex [@media(max-width:47.99rem)_and_(min-height:30rem)]:flex-col [@media(max-width:47.99rem)_and_(min-height:30rem)]:items-stretch [@media(max-width:47.99rem)_and_(min-height:30rem)]:gap-[0.9rem] [@media(max-height:29.99rem)_and_(orientation:landscape)]:grid-cols-[minmax(0,1fr)_minmax(17rem,45%)] [@media(max-height:29.99rem)_and_(orientation:landscape)]:gap-3"
	>
		<div
			class="left sticky top-[var(--sticky-top)] min-w-0 [@media(max-width:63.99rem)_and_(orientation:portrait)]:contents [@media(max-width:47.99rem)_and_(min-height:30rem)]:contents"
		>
			<section
				class="stage [@media(max-width:63.99rem)_and_(orientation:portrait)]:sticky [@media(max-width:63.99rem)_and_(orientation:portrait)]:top-[var(--sticky-top)] [@media(max-width:63.99rem)_and_(orientation:portrait)]:z-[6] [@media(max-width:63.99rem)_and_(orientation:portrait)]:mx-[calc(-1*var(--page-gutter))] [@media(max-width:63.99rem)_and_(orientation:portrait)]:bg-page [@media(max-width:63.99rem)_and_(orientation:portrait)]:px-[var(--page-gutter)] [@media(max-width:63.99rem)_and_(orientation:portrait)]:pt-[0.4rem] [@media(max-width:63.99rem)_and_(orientation:portrait)]:pb-[0.5rem] [@media(max-width:47.99rem)_and_(min-height:30rem)]:sticky [@media(max-width:47.99rem)_and_(min-height:30rem)]:top-[var(--sticky-top)] [@media(max-width:47.99rem)_and_(min-height:30rem)]:z-[6] [@media(max-width:47.99rem)_and_(min-height:30rem)]:mx-[calc(-1*var(--page-gutter))] [@media(max-width:47.99rem)_and_(min-height:30rem)]:bg-page [@media(max-width:47.99rem)_and_(min-height:30rem)]:px-[var(--page-gutter)] [@media(max-width:47.99rem)_and_(min-height:30rem)]:pt-[0.4rem] [@media(max-width:47.99rem)_and_(min-height:30rem)]:pb-[0.5rem]"
				bind:offsetHeight={stageHeight}
			>
				<div
					class="frame relative mx-auto w-[min(100%,calc(var(--chart-fit)*var(--ratio)))] min-w-[min(100%,18rem)] [@media(max-width:63.99rem)_and_(orientation:portrait)]:w-[min(100%,calc(42dvh*var(--ratio)))] [@media(max-width:63.99rem)_and_(orientation:portrait)]:min-w-0 [@media(max-width:47.99rem)_and_(min-height:30rem)]:w-[min(100%,calc(42dvh*var(--ratio)))] [@media(max-width:47.99rem)_and_(min-height:30rem)]:min-w-0 [@media(max-height:29.99rem)_and_(orientation:landscape)]:min-w-0"
					style:--ratio={FORMATS[doc.format].width / FORMATS[doc.format].height}
				>
					<ChartFigure
						{scene}
						{watermark}
						corners={brand.asset}
						{label}
						ready={drawn}
						{replays}
						onpick={highlight}
					/>
					{#if drawn && scene.empty}
						<div
							class="empty pointer-events-none absolute inset-0 grid content-center justify-items-center gap-[0.4rem] p-4 text-center text-sm text-[#c9dceb] max-[21.5rem]:gap-[0.2rem] max-[21.5rem]:p-2 max-[21.5rem]:text-[0.8rem]"
						>
							<strong class="text-lg text-white max-[21.5rem]:text-base">{m.chEmptyTitle()}</strong>
							<span>{m.chEmptyText()}</span>
							<div class="mt-2 flex flex-wrap justify-center gap-2">
								<button
									type="button"
									class="pointer-events-auto inline-flex min-h-11 items-center gap-[0.45rem] rounded-xl border border-[#2c5488] bg-[#0d2648] px-[0.95rem] font-bold text-[#9be7ff] hover:border-[#2ec5ff] max-[21.5rem]:first:hidden"
									onclick={() => (tab = 'data')}
								>
									<IconTable class="size-4" aria-hidden="true" />{m.chTabData()}
								</button>
								<button
									type="button"
									class="pointer-events-auto inline-flex min-h-11 items-center gap-[0.45rem] rounded-xl border border-[#2c5488] bg-[#0d2648] px-[0.95rem] font-bold text-[#9be7ff] hover:border-[#2ec5ff] max-[21.5rem]:first:hidden"
									onclick={() => (shelf = true)}
								>
									<IconGallery class="size-4" aria-hidden="true" />{m.chExamples()}
								</button>
							</div>
						</div>
					{/if}
				</div>
				<div
					class="under mt-[0.7rem] flex items-center gap-2 [@media(max-width:63.99rem)_and_(orientation:portrait)]:mt-[0.45rem] [@media(max-width:47.99rem)_and_(min-height:30rem)]:mt-[0.45rem]"
					bind:clientHeight={underHeight}
				>
					<button
						type="button"
						class="ghost is-icon inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-[0.8rem] border border-line bg-card p-0 text-sm font-bold whitespace-nowrap text-strong transition-[border-color,background-color,transform,translate,scale] duration-150 ease-out [&>svg]:flex-none {ghostClass}"
						disabled={!charts.canUndo}
						aria-label={m.toastUndo()}
						title={m.toastUndo()}
						onclick={() => charts.undo()}
					>
						<IconUndo class="size-4" aria-hidden="true" />
					</button>
					<button
						type="button"
						class="ghost is-icon inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-[0.8rem] border border-line bg-card p-0 text-sm font-bold whitespace-nowrap text-strong transition-[border-color,background-color,transform,translate,scale] duration-150 ease-out [&>svg]:flex-none {ghostClass}"
						disabled={!charts.canRedo}
						aria-label={m.chRedo()}
						title={m.chRedo()}
						onclick={() => charts.redo()}
					>
						<IconRedo class="size-4" aria-hidden="true" />
					</button>
					<button
						type="button"
						class="ghost is-icon inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-[0.8rem] border border-line bg-card p-0 text-sm font-bold whitespace-nowrap text-strong transition-[border-color,background-color,transform,translate,scale] duration-150 ease-out [&>svg]:flex-none {ghostClass}"
						disabled={scene.empty}
						aria-label={m.chReplay()}
						title={m.chReplay()}
						onclick={() => replays++}
					>
						<IconPlay class="size-4" aria-hidden="true" />
					</button>
					<p
						class="ml-[0.4rem] min-w-0 text-[0.8125rem] leading-[1.4] text-muted"
						aria-live="polite"
					>
						{#if focusName}
							<button
								type="button"
								class="focus inline-flex min-h-11 items-center gap-[0.45rem] rounded-full bg-accent-soft px-[0.8rem] text-left font-bold text-accent"
								onclick={() => change({ focus: null })}
							>
								{m.chFocusOn({ name: focusName })}
								<IconX class="size-3.5" aria-hidden="true" />
								<span class="sr-only">{m.chFocusOff()}</span>
							</button>
						{:else if !scene.empty}
							{m.chFocusHint()}
						{/if}
					</p>
				</div>
			</section>

			{#if drawn && !scene.empty}
				<section
					class="tips mt-[0.9rem] rounded-2xl border border-line bg-card px-4 py-[0.8rem] [@media(max-width:63.99rem)_and_(orientation:portrait)]:order-2 [@media(max-width:63.99rem)_and_(orientation:portrait)]:mt-0 [@media(max-width:47.99rem)_and_(min-height:30rem)]:order-2 [@media(max-width:47.99rem)_and_(min-height:30rem)]:mt-0"
					aria-labelledby="chart-tips"
				>
					<h2
						id="chart-tips"
						class="flex items-center gap-[0.45rem] text-[0.8125rem] font-bold text-muted"
					>
						<IconTip class="size-4" aria-hidden="true" />{m.chTipsTitle()}
					</h2>
					{#if tips.length}
						<ul>
							{#each tips as tip (tip.id)}
								<li class="flex items-center gap-3 pt-[0.45rem] text-[0.9rem] leading-[1.45]">
									<span class="flex-1">{adviceText(tip)}</span>
									<button
										type="button"
										class="min-h-11 flex-none rounded-[0.7rem] bg-accent-soft px-[0.9rem] text-[0.8125rem] font-bold text-accent transition-colors duration-150 hover:bg-accent hover:text-accent-ink"
										onclick={() => follow(tip)}
									>
										{tip.fix
											? m.chFix()
											: tip.id === 'notNumbers' || tip.id === 'manySeries'
												? m.chShow()
												: m.chAdd()}
									</button>
								</li>
							{/each}
						</ul>
					{:else}
						<p
							class="flex items-center gap-3 pt-[0.45rem] text-[0.9rem] leading-[1.45] text-strong"
						>
							<IconCheck class="size-4 shrink-0" aria-hidden="true" />{m.chTipsDone()}
						</p>
					{/if}
				</section>
			{/if}
		</div>

		<section
			class="side min-w-0 rounded-[1.15rem] border border-line bg-page-2 [@media(max-width:63.99rem)_and_(orientation:portrait)]:order-1 [@media(max-width:47.99rem)_and_(min-height:30rem)]:order-1"
			aria-label={m.chTabs()}
		>
			<!-- The tabs handle the arrow keys, not the row around them. -->
			<div
				class="tabrow sticky top-[var(--sticky-top)] z-[5] grid grid-cols-4 gap-1 rounded-t-[1.15rem] border-b border-line bg-page-2 p-[0.4rem] [@media(max-width:63.99rem)_and_(orientation:portrait)]:top-[calc(var(--sticky-top)_+_var(--stage-height,0px))] [@media(max-width:47.99rem)_and_(min-height:30rem)]:top-[calc(var(--sticky-top)_+_var(--stage-height,0px))]"
				role="tablist"
				tabindex="-1"
				aria-label={m.chTabs()}
				onkeydown={onTabKey}
				bind:clientHeight={tabrowHeight}
			>
				{#each TABS as item (item.id)}
					<button
						type="button"
						role="tab"
						id="chart-tab-{item.id}"
						aria-selected={tab === item.id}
						aria-controls="chart-panel"
						tabindex={tab === item.id ? 0 : -1}
						class="flex min-h-11 items-center justify-center gap-[0.4rem] rounded-[0.8rem] text-sm font-bold text-muted transition-colors duration-150 hover:text-accent aria-selected:bg-accent aria-selected:text-accent-ink aria-selected:hover:text-accent-ink"
						onclick={() => (tab = item.id)}
					>
						<item.icon class="size-4" aria-hidden="true" />{item.label()}
					</button>
				{/each}
			</div>
			<div
				class="panel p-[1.1rem] motion-safe:animate-[panel-in_180ms_ease-out] max-[26rem]:px-[0.7rem] max-[26rem]:py-[0.85rem]"
				id="chart-panel"
				role="tabpanel"
				aria-labelledby="chart-tab-{tab}"
			>
				{#if tab === 'type'}
					<TypePicker {doc} onpick={(type) => change({ type })} />
				{:else if tab === 'data'}
					<DataPanel
						{doc}
						{change}
						onundo={() => charts.undo()}
						onfile={openFile}
						ontable={takeTable}
					/>
				{:else if tab === 'text'}
					<TextPanel {doc} {change} />
				{:else}
					<LookPanel {doc} {change} />
				{/if}
			</div>
		</section>
	</div>

	<ChartsDialog
		bind:open={shelf}
		onopened={(next) => {
			if (next) tab = next;
			replays++;
		}}
	/>

	{#if dropping}
		<div
			class="dropping fixed inset-4 z-[60] grid place-content-center justify-items-center gap-3 rounded-3xl border-[3px] border-dashed border-accent bg-[color-mix(in_srgb,var(--bg)_88%,transparent)] text-[1.1rem] font-bold text-accent pointer-events-none"
			aria-hidden="true"
		>
			<IconTable class="size-8" />{m.chDrop()}
		</div>
	{/if}
</main>

<style>
	@keyframes -global-panel-in {
		from {
			opacity: 0;
			transform: translateY(5px);
		}
	}
</style>
