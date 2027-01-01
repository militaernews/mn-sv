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
	class="tool page-shell page-shell--wide"
	style:--stage-height="{stageHeight}px"
	style:--chart-under={underHeight > 0 ? `${underHeight}px` : undefined}
	style:--tabrow-height={tabrowHeight > 0 ? `${tabrowHeight}px` : undefined}
>
	<header class="bar">
		<h1>{m.chTitle()}</h1>
		<button type="button" class="ghost" onclick={() => (shelf = true)}>
			<IconGallery class="size-4" aria-hidden="true" />
			<span class="long">{m.chMine()}</span>
			{#if charts.list.length}
				{#key charts.list.length}<span class="amount">{charts.list.length}</span>{/key}
			{/if}
		</button>
		<button
			type="button"
			class="ghost is-icon"
			aria-label={m.chNew()}
			title={m.chNew()}
			onclick={() => {
				charts.start(newDoc({ format: usualFormat() }));
				tab = 'data';
			}}
		>
			<IconPlus class="size-4" aria-hidden="true" />
		</button>
		<span class="spacer"></span>
		<ExportMenu bind:this={exporter} {doc} {scene} {watermark} {canSvgExport} />
	</header>

	<div class="work">
		<div class="left">
			<section class="stage" bind:offsetHeight={stageHeight}>
				<div class="frame" style:--ratio={FORMATS[doc.format].width / FORMATS[doc.format].height}>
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
						<div class="empty">
							<strong>{m.chEmptyTitle()}</strong>
							<span>{m.chEmptyText()}</span>
							<div>
								<button type="button" onclick={() => (tab = 'data')}>
									<IconTable class="size-4" aria-hidden="true" />{m.chTabData()}
								</button>
								<button type="button" onclick={() => (shelf = true)}>
									<IconGallery class="size-4" aria-hidden="true" />{m.chExamples()}
								</button>
							</div>
						</div>
					{/if}
				</div>
				<div class="under" bind:clientHeight={underHeight}>
					<button
						type="button"
						class="ghost is-icon"
						disabled={!charts.canUndo}
						aria-label={m.toastUndo()}
						title={m.toastUndo()}
						onclick={() => charts.undo()}
					>
						<IconUndo class="size-4" aria-hidden="true" />
					</button>
					<button
						type="button"
						class="ghost is-icon"
						disabled={!charts.canRedo}
						aria-label={m.chRedo()}
						title={m.chRedo()}
						onclick={() => charts.redo()}
					>
						<IconRedo class="size-4" aria-hidden="true" />
					</button>
					<button
						type="button"
						class="ghost is-icon"
						disabled={scene.empty}
						aria-label={m.chReplay()}
						title={m.chReplay()}
						onclick={() => replays++}
					>
						<IconPlay class="size-4" aria-hidden="true" />
					</button>
					<p aria-live="polite">
						{#if focusName}
							<button type="button" class="focus" onclick={() => change({ focus: null })}>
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
				<section class="tips" aria-labelledby="chart-tips">
					<h2 id="chart-tips">
						<IconTip class="size-4" aria-hidden="true" />{m.chTipsTitle()}
					</h2>
					{#if tips.length}
						<ul>
							{#each tips as tip (tip.id)}
								<li>
									<span>{adviceText(tip)}</span>
									<button type="button" onclick={() => follow(tip)}>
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
						<p><IconCheck class="size-4 shrink-0" aria-hidden="true" />{m.chTipsDone()}</p>
					{/if}
				</section>
			{/if}
		</div>

		<section class="side" aria-label={m.chTabs()}>
			<!-- The tabs handle the arrow keys, not the row around them. -->
			<div
				class="tabrow"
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
						onclick={() => (tab = item.id)}
					>
						<item.icon class="size-4" aria-hidden="true" />{item.label()}
					</button>
				{/each}
			</div>
			<div class="panel" id="chart-panel" role="tabpanel" aria-labelledby="chart-tab-{tab}">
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
		<div class="dropping" aria-hidden="true">
			<IconTable class="size-8" />{m.chDrop()}
		</div>
	{/if}
</main>

<style>
	.tool {
		max-width: var(--page-wide);
		margin-inline: auto;
		padding: var(--page-top) var(--page-gutter) calc(var(--page-bottom) + var(--dock-height, 0px));
		--chart-fit: calc(100dvh - var(--sticky-top) - var(--chart-under, 3.5rem) - var(--sticky-gap));
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		margin-bottom: 0.75rem;
	}
	h1 {
		margin-right: 0.5rem;
		font-family: var(--font-display);
		font-size: clamp(1.35rem, 2.2vw, 1.75rem);
		line-height: 1.2;
	}
	.spacer {
		flex: 1;
	}
	.ghost {
		display: inline-flex;
		min-width: 2.75rem;
		min-height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		background: var(--card);
		padding: 0 0.9rem;
		font-size: 0.875rem;
		font-weight: 700;
		white-space: nowrap;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			background-color 150ms ease,
			transform 150ms ease;
	}
	.ghost > :global(svg) {
		flex: none;
	}
	.is-icon {
		padding: 0;
	}
	.ghost:hover:not(:disabled) {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.ghost:active:not(:disabled) {
		transform: scale(0.95);
	}
	.ghost:disabled {
		opacity: 0.45;
	}
	.amount {
		border-radius: 999px;
		background: var(--accent-soft);
		padding: 0 0.45rem;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--accent);
	}
	.work {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(21rem, 27rem);
		align-items: start;
		gap: 1.25rem;
	}
	.left {
		position: sticky;
		top: var(--sticky-top);
		min-width: 0;
	}
	.frame {
		position: relative;
		width: min(100%, calc(var(--chart-fit) * var(--ratio)));
		min-width: min(100%, 18rem);
		margin-inline: auto;
	}
	.under {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-top: 0.7rem;
	}
	.under p {
		min-width: 0;
		margin-left: 0.4rem;
		font-size: 0.8125rem;
		line-height: 1.4;
		color: var(--muted);
	}
	.focus {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border-radius: 999px;
		background: var(--accent-soft);
		padding: 0 0.8rem;
		text-align: left;
		font-weight: 700;
		color: var(--accent);
	}
	.empty {
		position: absolute;
		inset: 0;
		display: grid;
		align-content: center;
		justify-items: center;
		gap: 0.4rem;
		padding: 1rem;
		text-align: center;
		font-size: 0.875rem;
		color: #c9dceb;
		pointer-events: none;
	}
	.empty strong {
		font-size: 1.125rem;
		color: #fff;
	}
	.empty div {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
		margin-top: 0.5rem;
	}
	.empty button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid #2c5488;
		border-radius: 0.75rem;
		background: #0d2648;
		padding: 0 0.95rem;
		font-weight: 700;
		color: #9be7ff;
		pointer-events: auto;
	}
	.empty button:hover {
		border-color: #2ec5ff;
	}
	.tips {
		margin-top: 0.9rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.8rem 1rem;
	}
	h2 {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		font-size: 0.8125rem;
		font-weight: 700;
		color: var(--muted);
	}
	.tips li,
	.tips p {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding-top: 0.45rem;
		font-size: 0.9rem;
		line-height: 1.45;
	}
	.tips p {
		color: var(--strong);
	}
	.tips li span {
		flex: 1;
	}
	.tips li button {
		flex: none;
		min-height: 2.75rem;
		border-radius: 0.7rem;
		background: var(--accent-soft);
		padding: 0 0.9rem;
		font-size: 0.8125rem;
		font-weight: 700;
		color: var(--accent);
		transition: background-color 150ms ease;
	}
	.tips li button:hover {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.side {
		min-width: 0;
		border: 1px solid var(--line);
		border-radius: 1.15rem;
		background: var(--bg-2);
	}
	.tabrow {
		position: sticky;
		top: var(--sticky-top);
		z-index: 5;
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.25rem;
		border-bottom: 1px solid var(--line);
		border-radius: 1.15rem 1.15rem 0 0;
		background: var(--bg-2);
		padding: 0.4rem;
	}
	.tabrow button {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		border-radius: 0.8rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--muted);
		transition:
			background-color 150ms ease,
			color 150ms ease;
	}
	.tabrow button:hover {
		color: var(--accent);
	}
	.tabrow [aria-selected='true'] {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.tabrow [aria-selected='true']:hover {
		color: var(--accent-ink);
	}
	.panel {
		padding: 1.1rem;
	}
	.dropping {
		position: fixed;
		inset: 1rem;
		z-index: 60;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 0.75rem;
		border: 3px dashed var(--accent);
		border-radius: 1.5rem;
		background: color-mix(in srgb, var(--bg) 88%, transparent);
		font-size: 1.1rem;
		font-weight: 700;
		color: var(--accent);
		pointer-events: none;
	}

	/* Phones and small tablets: the picture stays on top while the settings scroll below. */
	@media (max-width: 63.99rem) and (orientation: portrait),
		(max-width: 47.99rem) and (min-height: 30rem) {
		.work {
			display: flex;
			flex-direction: column;
			align-items: stretch;
			gap: 0.9rem;
		}
		.left {
			display: contents;
		}
		.stage {
			position: sticky;
			top: var(--sticky-top);
			z-index: 6;
			margin-inline: calc(-1 * var(--page-gutter));
			background: var(--bg);
			padding: 0.4rem var(--page-gutter) 0.5rem;
		}
		.frame {
			width: min(100%, calc(42dvh * var(--ratio)));
			min-width: 0;
		}
		.under {
			margin-top: 0.45rem;
		}
		.side {
			order: 1;
		}
		.tips {
			order: 2;
			margin-top: 0;
		}
		.tabrow {
			top: calc(var(--sticky-top) + var(--stage-height, 0px));
		}
	}
	/* Phones on their side: picture left, settings right. */
	@media (max-height: 29.99rem) and (orientation: landscape) {
		.work {
			grid-template-columns: minmax(0, 1fr) minmax(17rem, 45%);
			gap: 0.75rem;
		}
		.frame {
			width: min(100%, calc(var(--chart-fit) * var(--ratio)));
			min-width: 0;
		}
	}
	@media (max-width: 47.99rem) {
		h1 {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
		.bar {
			gap: 0.4rem;
			margin-bottom: 0.35rem;
		}
	}
	@media (max-width: 21.5rem) {
		.amount,
		/* The tab for the table is right below. */
		.empty button:first-child {
			display: none;
		}
		.empty {
			gap: 0.2rem;
			padding: 0.5rem;
			font-size: 0.8rem;
		}
		.empty strong {
			font-size: 1rem;
		}
	}
	@media (max-width: 26rem) {
		.long {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
		.panel {
			padding: 0.85rem 0.7rem;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.panel {
			animation: panel-in 180ms ease-out;
		}
		.amount {
			animation: panel-in 240ms ease-out;
		}
	}
	@keyframes panel-in {
		from {
			opacity: 0;
			transform: translateY(5px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ghost:active:not(:disabled) {
			transform: none;
		}
	}
</style>
