<script lang="ts">
	/** Geo: draw on a map, find out where a photo was taken and turn the map into a picture. */
	import { onMount, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
	import SeoHead from '#lib/SeoHead.svelte';
	import { isTyping, modKey, pageKey, shortcuts } from '#lib/shortcuts.svelte.js';
	import { toasts } from '#lib/toast.svelte.js';
	import IconHide from '~icons/lucide/chevron-right';
	import IconShow from '~icons/lucide/chevron-left';
	import { discard, takePlaces } from './actions.js';
	import Beside from './Beside.svelte';
	import { fromDrawLink } from './board.js';
	import FindPanel from './FindPanel.svelte';
	import HintBar from './HintBar.svelte';
	import LayersPanel from './LayersPanel.svelte';
	import { live } from './live.svelte.js';
	import MapButtons from './MapButtons.svelte';
	import { maps } from './maps.svelte.js';
	import MapView from './MapView.svelte';
	import PanelTabs from './PanelTabs.svelte';
	import { photo } from './photo.svelte.js';
	import PictureFrame from './PictureFrame.svelte';
	import PicturePanel from './PicturePanel.svelte';
	import PlaceSearch from './PlaceSearch.svelte';
	import PointsPanel from './PointsPanel.svelte';
	import QuickBar from './QuickBar.svelte';
	import { decodeMap } from './share.js';
	import { stage, type Tool } from './stage.svelte.js';
	import StatusChip from './StatusChip.svelte';
	import ToolStrip from './ToolStrip.svelte';

	/* ---------- Start ---------- */

	/** The view to start with is known, so the map can be made. */
	let ready = $state(false);
	/** Nothing says where to look yet: show everything that is on the map. */
	let showAll = false;

	onMount(() => {
		maps.load();
		const known = stage.recall();
		showAll = !known && maps.doc.items.length > 0;
		// On phones the panel covers half the map, so only a newcomer finds it open.
		if (!wide) stage.panel = !known && !maps.doc.items.length;
		openLink().finally(() => (ready = true));
		const flush = () => maps.flush();
		window.addEventListener('pagehide', flush);
		return () => {
			window.removeEventListener('pagehide', flush);
			maps.flush();
			live.stop();
			photo.close();
			stage.leave();
		};
	});

	/** A shared map opens as a new one; the reader's own stay in the list. */
	async function openLink() {
		const code = location.hash.startsWith('#m=') ? location.hash.slice(3) : '';
		const draw = page.url.searchParams.get('draw');
		if (!code && !draw) return;
		const shared = code ? await decodeMap(code) : fromDrawLink(draw!);
		if (shared) {
			const isNew = maps.receive(shared.board);
			if (shared.view) stage.start = shared.view;
			else showAll = true;
			if (isNew) toasts.show(m.geoLinkOpened(), { tone: 'info' });
		} else toasts.show(m.geoLinkBad(), { tone: 'error' });
		const url = new URL(location.href);
		url.hash = '';
		url.searchParams.delete('draw');
		void goto(url, { state: page.state, shallow: true, replace: true });
	}

	$effect(() => {
		if (!ready) return;
		void [stage.camera, stage.base, stage.format, stage.panel, stage.picture];
		const timer = setTimeout(() => stage.remember(), 400);
		return () => clearTimeout(timer);
	});

	const heat = $derived(live.showsHeat);
	$effect(() => {
		void stage.camera;
		if (!heat) return;
		const timer = setTimeout(() => live.loadHeat(), 350);
		return () => clearTimeout(timer);
	});

	/* ---------- Layout ---------- */

	let w = $state(0);
	let h = $state(0);
	let topHeight = $state(0);
	let footHeight = $state(0);
	let toolsHeight = $state(0);
	/** The same limits as in the styles below. */
	const wide = $derived(w >= 640);
	const low = $derived(h < 512);
	const side = $derived(w >= 1000 ? 368 : 320);

	/** Notices and the back-to-top button clear the measured bottom bar and tool strip. */
	$effect(() => {
		if (!w || wide) return;
		const height = (footHeight || 56) + (stage.map && !stage.panel ? toolsHeight + 4 : 0);
		const root = document.documentElement.style;
		root.setProperty('--dock-height', `${height}px`);
		return () => root.removeProperty('--dock-height');
	});

	let full = $state(false);
	/** Height of the sheet while a finger moves it. */
	let pulled = $state<number | null>(null);
	const tallest = $derived(Math.max(200, h - footHeight - 8));
	const sheet = $derived(
		pulled ?? (!stage.panel ? 0 : full ? tallest : Math.min(tallest, Math.round(h * 0.5)))
	);
	const framing = $derived(stage.panel && stage.tab === 'picture');

	$effect(() => {
		if (!w || !h) return;
		const top = !wide && framing ? 8 : topHeight + 20;
		if (wide) {
			const left = low ? 12 : 70;
			const right = (stage.panel ? side : 0) + 66;
			stage.free = {
				x: left,
				y: top,
				w: Math.max(80, w - left - right),
				h: Math.max(80, h - top - 52)
			};
			return;
		}
		// While the sheet is dragged the map stays where it is.
		if (pulled !== null) return;
		const below = footHeight + (stage.panel ? Math.min(sheet, Math.round(h * 0.5)) : 0) + 8;
		stage.free = { x: 8, y: top, w: w - 16, h: Math.max(80, h - top - below) };
	});

	let grip: { y: number; from: number; moved: boolean } | null = null;
	function pull(event: PointerEvent) {
		(event.currentTarget as Element).setPointerCapture(event.pointerId);
		grip = { y: event.clientY, from: sheet, moved: false };
	}
	function pulling(event: PointerEvent) {
		if (!grip) return;
		const way = grip.y - event.clientY;
		if (Math.abs(way) > 5) grip.moved = true;
		if (grip.moved) pulled = Math.max(0, Math.min(tallest, grip.from + way));
	}
	function letGo() {
		if (!grip) return;
		if (grip.moved && pulled !== null) {
			const half = h * 0.5;
			if (pulled < half * 0.6) stage.panel = false;
			full = pulled > (half + tallest) / 2;
		} else full = !full;
		pulled = null;
		grip = null;
	}

	/** Once opened, the tools for finding stay: what they draw belongs to the map. */
	let finding = $state(false);
	$effect(() => {
		if (stage.tab === 'find') finding = true;
	});
	let body = $state<HTMLElement>();
	$effect(() => {
		void stage.tab;
		body?.scrollTo(0, 0);
	});

	/** An item picked on the map opens in the list, unless another panel is being used. */
	$effect(() => {
		const { selected } = stage;
		untrack(() => {
			if (!selected || !wide || !stage.panel) return;
			if (stage.tab === 'layers' || (stage.tab === 'find' && !stage.finder)) stage.tab = 'points';
		});
	});
	/** On phones there is no room for a sheet and something next to the map. */
	$effect(() => {
		if (stage.beside) untrack(() => !wide && (stage.panel = false));
	});

	let frame = $state<PictureFrame>();

	/* ---------- Keys, files and pasted places ---------- */

	const TOOL_KEYS: Record<string, Tool> = {
		v: 'select',
		p: 'point',
		l: 'line',
		a: 'arrow',
		f: 'area',
		c: 'circle'
	};
	$effect(() =>
		shortcuts.register([
			{ keys: ['P'], label: m.geoToolPoint },
			{ keys: ['L'], label: m.geoToolLine },
			{ keys: ['A'], label: m.geoToolArrow },
			{ keys: ['F'], label: m.geoToolArea },
			{ keys: ['C'], label: m.geoToolCircle },
			{ keys: ['V'], label: m.geoToolSelect },
			{ keys: ['Enter'], label: m.geoDone },
			{ keys: ['Esc'], label: m.geoCancel },
			{ keys: ['Del'], label: m.geoDelete },
			{ keys: [modKey(), 'Z'], label: m.toastUndo }
		])
	);

	function onkeydown(event: KeyboardEvent) {
		if ((event.metaKey || event.ctrlKey) && !event.altKey && !isTyping(event.target)) {
			const key = event.key.toLowerCase();
			if (key !== 'z' && key !== 'y') return;
			event.preventDefault();
			if (key === 'y' || event.shiftKey) maps.redo();
			else maps.undo();
			return;
		}
		const key = pageKey(event);
		if (!key) return;
		const onButton = (event.target as HTMLElement).closest?.('button, a, summary');
		if (key in TOOL_KEYS) stage.take(TOOL_KEYS[key]);
		else if (key === 'escape') {
			if (stage.cancel()) event.preventDefault();
		} else if (key === 'enter' && !onButton && stage.draft.length) stage.finish();
		else if (key === 'backspace' && stage.draft.length) stage.draft = stage.draft.slice(0, -1);
		else if ((key === 'delete' || key === 'backspace') && stage.item) discard(stage.item.id);
	}

	let dropping = $state(false);
	async function open(file: File | undefined) {
		if (!file) return;
		if (/^(image|video)\//.test(file.type)) {
			stage.tab = 'find';
			stage.finder = 'photo';
			stage.panel = true;
			if (file.type.startsWith('image/') && !(await photo.open(file, file.name)))
				toasts.show(m.geoPhotoBad(), { tone: 'error' });
		} else if (!takePlaces(await file.text())) toasts.show(m.geoNoPlaces(), { tone: 'error' });
	}
	function onpaste(event: ClipboardEvent) {
		if (isTyping(event.target)) return;
		const [file] = event.clipboardData?.files ?? [];
		if (file) {
			// The photo tool takes pictures itself while it is open.
			if (!(stage.finder === 'photo' || stage.finder === 'ai')) void open(file);
			return;
		}
		const text = event.clipboardData?.getData('text') ?? '';
		if (text.trim() && takePlaces(text)) event.preventDefault();
	}
</script>

<svelte:window
	{onkeydown}
	{onpaste}
	onstorage={() => maps.refresh()}
	ondragover={(event) => {
		if (!event.dataTransfer?.types.includes('Files')) return;
		event.preventDefault();
		dropping = true;
	}}
	ondragleave={(event) => {
		if (!event.relatedTarget) dropping = false;
	}}
	ondrop={(event) => {
		dropping = false;
		if (event.defaultPrevented || !event.dataTransfer?.files.length) return;
		event.preventDefault();
		void open(event.dataTransfer.files[0]);
	}}
/>

<SeoHead title={m.geoPageTitle()} description={m.geoPageDescription()} path="/geo" />

<main class={['geo', stage.beside && 'split']}>
	<h1 class="sr-only">{m.geoPageTitle()}</h1>
	{#if stage.beside}<div class="beside"><Beside /></div>{/if}
	<div
		class={['field', ready && 'ready', stage.panel && 'open', pulled !== null && 'pulled']}
		style:--side="{side}px"
		style:--sheet="{sheet}px"
		style:--foot="{footHeight}px"
		bind:clientWidth={w}
		bind:clientHeight={h}
	>
		{#if stage.failed}
			<div class="failed" role="alert">
				<strong>{m.geoFailed()}</strong>
				<p>{m.geoFailedText()}</p>
				<button type="button" onclick={() => location.reload()}>{m.errorRetry()}</button>
			</div>
		{:else if ready}
			<MapView onready={() => showAll && stage.show()} />
			{#if stage.crop && stage.map}
				<PictureFrame bind:this={frame} crop={stage.crop} />
			{/if}
		{/if}
		{#if !stage.map && !stage.failed}
			<span
				class="loading loading-spinner loading-lg waiting"
				role="status"
				aria-label={m.geoLoading()}
			></span>
		{/if}

		<div class={['top', !wide && framing && 'away']} bind:clientHeight={topHeight}>
			<PlaceSearch />
		</div>
		<div class="hints"><HintBar /></div>

		{#if stage.map}
			<div class="tools" bind:clientHeight={toolsHeight}><ToolStrip vertical={wide && !low} /></div>
			<div class="more"><MapButtons /></div>
			<div class="where"><StatusChip /></div>
			{#if stage.item && !stage.panel}<div class="chosen"><QuickBar /></div>{/if}
			{#if !stage.crop}<p class="credit">{stage.credit}</p>{/if}
		{/if}

		<button
			type="button"
			class="fold"
			aria-expanded={stage.panel}
			aria-controls="geo-panel"
			aria-label={stage.panel ? m.geoPanelHide() : m.geoPanelShow()}
			title={stage.panel ? m.geoPanelHide() : m.geoPanelShow()}
			onclick={() => (stage.panel = !stage.panel)}
		>
			{#if stage.panel}<IconHide aria-hidden="true" />{:else}<IconShow aria-hidden="true" />{/if}
		</button>
		<div class="tabbar" bind:clientHeight={footHeight}><PanelTabs closes={!wide} /></div>
		<div class="panel" inert={!stage.panel}>
			<button
				type="button"
				class="pull"
				aria-label={full ? m.geoSheetSmaller() : m.geoSheetLarger()}
				onpointerdown={pull}
				onpointermove={pulling}
				onpointerup={letGo}
				onpointercancel={letGo}
				onkeydown={(event) => {
					if (event.key !== 'Enter' && event.key !== ' ') return;
					event.preventDefault();
					full = !full;
				}}
			>
				<i></i>
			</button>
			<div
				class="body"
				id="geo-panel"
				role="tabpanel"
				aria-labelledby="geo-tab-{stage.tab}"
				bind:this={body}
			>
				{#if stage.tab === 'points'}<PointsPanel />
				{:else if stage.tab === 'layers'}<LayersPanel />
				{:else if stage.tab === 'picture'}<PicturePanel {frame} />{/if}
				{#if finding}<div hidden={stage.tab !== 'find'}><FindPanel /></div>{/if}
			</div>
		</div>
		{#if dropping}<div class="drop" aria-hidden="true"><strong>{m.geoDrop()}</strong></div>{/if}
	</div>
</main>

<style>
	.geo {
		position: relative;
		display: flex;
		min-height: 0;
		flex: 1;
		overflow: clip;
	}
	.beside {
		width: 42%;
		min-width: 0;
		border-right: 1px solid var(--line);
		animation: open 200ms ease-out;
	}
	@keyframes open {
		from {
			opacity: 0;
		}
	}
	.field {
		--gap: 0.75rem;
		position: relative;
		min-width: 0;
		flex: 1;
		/* Not `hidden`: that could still be scrolled towards the closed panel beside it. */
		overflow: clip;
		background: #101f36;
		container: field / size;
	}
	@media (width < 40rem) and (orientation: portrait) {
		.geo {
			flex-direction: column;
		}
		.beside {
			width: auto;
			height: 44%;
			border-right: 0;
			border-bottom: 1px solid var(--line);
		}
	}

	/* Phones first: the panel is a sheet above a bar of tabs. */
	.top,
	.hints,
	.tools,
	.more,
	.where,
	.chosen,
	.credit,
	.waiting,
	.fold {
		position: absolute;
		z-index: 4;
	}
	.top {
		top: var(--gap);
		right: var(--gap);
		left: var(--gap);
		z-index: 7;
	}
	.top.away {
		display: none;
	}
	.hints {
		top: calc(var(--gap) + 3.4rem);
		right: var(--gap);
		left: var(--gap);
		display: flex;
		justify-content: center;
		pointer-events: none;
	}
	.tools {
		right: 0;
		bottom: calc(var(--foot) + 1.15rem);
		left: 0;
		display: flex;
		justify-content: center;
		pointer-events: none;
	}
	.tools > :global(*) {
		pointer-events: auto;
	}
	.more {
		right: var(--gap);
		bottom: calc(var(--foot) + 5.1rem);
	}
	.where {
		bottom: calc(var(--foot) + 5.1rem);
		left: var(--gap);
	}
	.chosen {
		right: 4.4rem;
		bottom: calc(var(--foot) + 7.9rem);
		left: var(--gap);
	}
	.credit {
		right: 0.4rem;
		bottom: calc(var(--foot) + 0.1rem);
		left: 0.4rem;
		z-index: 3;
		overflow: hidden;
		color: #ffffff;
		font-size: 0.6rem;
		line-height: 1rem;
		text-align: center;
		text-overflow: ellipsis;
		text-shadow:
			0 0 3px #06142a,
			0 0 3px #06142a;
		white-space: nowrap;
		pointer-events: none;
	}
	.open :is(.tools, .more, .where) {
		display: none;
	}
	.open .credit {
		bottom: calc(var(--foot) + var(--sheet));
	}
	.waiting {
		top: 38%;
		left: calc(50% - 1rem);
		color: #ffffff;
	}
	.fold {
		display: none;
	}
	.tabbar {
		position: absolute;
		right: 0;
		bottom: 0;
		left: 0;
		z-index: 9;
		padding-bottom: env(safe-area-inset-bottom);
		border-top: 1px solid var(--line);
		background: var(--card);
	}
	.panel {
		position: absolute;
		right: 0;
		bottom: var(--foot);
		left: 0;
		z-index: 8;
		display: flex;
		height: var(--sheet);
		flex-direction: column;
		border-radius: 1.2rem 1.2rem 0 0;
		background: var(--card);
		color: var(--ink);
		box-shadow: 0 -10px 30px rgb(3 12 26 / 0.3);
		transition: height 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.pulled .panel {
		transition: none;
	}
	.field:not(.ready) .panel {
		display: none;
	}
	.pull {
		display: grid;
		width: 100%;
		height: 1.6rem;
		flex: none;
		place-items: center;
		cursor: grab;
		touch-action: none;
	}
	.pull i {
		width: 2.6rem;
		height: 4px;
		border-radius: 999px;
		background: var(--line);
	}
	.pull:focus-visible i {
		background: var(--accent);
	}
	.body {
		min-height: 0;
		flex: 1;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0.1rem 1rem 1.2rem;
	}

	/* Room for a panel beside the map; also phones held sideways. */
	@container field (min-width: 640px) {
		.top {
			right: auto;
			width: min(24rem, calc(100cqw - var(--side) - 5rem));
		}
		.hints {
			right: 5rem;
			left: 5rem;
		}
		.open .hints {
			right: calc(var(--side) + 1rem);
		}
		.tools,
		.open .tools {
			top: calc(var(--gap) + 3.6rem);
			right: auto;
			bottom: auto;
			left: var(--gap);
			display: flex;
		}
		.more,
		.open .more {
			right: var(--gap);
			bottom: var(--gap);
			display: block;
		}
		.open .more {
			right: calc(var(--side) + var(--gap));
		}
		.where,
		.open .where {
			bottom: var(--gap);
			display: block;
		}
		.chosen {
			right: 5rem;
			bottom: 3.8rem;
			left: 5rem;
			display: flex;
			justify-content: center;
			pointer-events: none;
		}
		.credit,
		.open .credit {
			right: 4.4rem;
			bottom: 0.2rem;
			left: auto;
			max-width: 40cqw;
			text-align: right;
		}
		.open .credit {
			right: calc(var(--side) + 4.4rem);
		}
		.fold {
			top: calc(50% - 2rem);
			right: 0;
			z-index: 8;
			display: grid;
			width: 1.5rem;
			height: 4rem;
			place-items: center;
			border: 1px solid var(--line);
			border-right: 0;
			border-radius: 0.8rem 0 0 0.8rem;
			background: var(--card);
			color: var(--muted);
		}
		.fold:hover {
			color: var(--strong);
		}
		.fold:focus-visible {
			outline: 2px solid var(--accent);
		}
		.open .fold {
			right: var(--side);
		}
		.tabbar,
		.panel {
			left: auto;
			width: var(--side);
			border-left: 1px solid var(--line);
			transition: transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
		}
		.tabbar {
			top: 0;
			bottom: auto;
			padding: 0;
			border-top: 0;
			border-bottom: 1px solid var(--line);
		}
		.panel {
			top: var(--foot);
			bottom: 0;
			height: auto;
			border-radius: 0;
			box-shadow: none;
		}
		.field:not(.ready) .panel {
			display: flex;
		}
		.field:not(.open) :is(.tabbar, .panel) {
			visibility: hidden;
			transform: translateX(100%);
		}
		.pull {
			display: none;
		}
		.body {
			padding-top: 1rem;
		}
	}
	/* Too low for a column of tools: they lie along the lower edge. */
	@container field (min-width: 640px) and (max-height: 511.98px) {
		.tools,
		.open .tools {
			top: auto;
			bottom: var(--gap);
		}
		/* The buttons of the map reach up to the middle. */
		.fold {
			top: var(--gap);
			height: 3rem;
		}
		.where,
		.open .where,
		.credit,
		.open .credit {
			display: none;
		}
	}

	.failed {
		position: absolute;
		inset: 4rem 0 var(--foot);
		display: grid;
		align-content: center;
		justify-items: center;
		gap: 0.4rem;
		padding: 1rem 2rem;
		color: #ffffff;
		text-align: center;
	}
	.open .failed {
		bottom: calc(var(--foot) + var(--sheet));
	}
	.failed p {
		max-width: 28rem;
		color: #b9cbe0;
	}
	.failed button {
		min-height: 2.75rem;
		margin-top: 0.7rem;
		padding: 0 1.3rem;
		border-radius: 999px;
		background: #ffffff;
		color: #0b1b33;
		font-weight: 700;
		transition: background-color 150ms;
	}
	.failed button:hover {
		background: #dbe9fb;
	}
	.failed button:focus-visible {
		outline: 2px solid #8fc1ff;
		outline-offset: 2px;
	}
	@container field (min-width: 640px) {
		.failed,
		.open .failed {
			bottom: 0;
		}
		.open .failed {
			right: var(--side);
		}
		.open .waiting {
			left: calc((100% - var(--side)) / 2 - 1rem);
		}
	}
	.drop {
		position: absolute;
		inset: 0.6rem;
		z-index: 20;
		display: grid;
		place-items: center;
		border: 3px dashed #8fc1ff;
		border-radius: 1.4rem;
		background: rgb(6 20 42 / 0.75);
		color: #ffffff;
		pointer-events: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.beside {
			animation: none;
		}
		.field :is(.tabbar, .panel) {
			transition: none;
		}
	}

	/* What all panels use. */
	.body :global {
		section + section,
		section + .files {
			margin-top: 1.35rem;
			padding-top: 1.35rem;
			border-top: 1px solid var(--line);
		}
		section > h3 {
			margin-bottom: 0.6rem;
			font-family: var(--font-display);
			font-size: 0.95rem;
			font-weight: 700;
		}
		.quiet {
			color: var(--muted);
			font-size: 0.8rem;
			line-height: 1.45;
		}
		.ghost {
			display: inline-flex;
			min-height: 2.5rem;
			align-items: center;
			justify-content: center;
			gap: 0.45rem;
			padding-inline: 0.8rem;
			border: 1px solid var(--line);
			border-radius: 0.75rem;
			background: var(--card);
			color: var(--ink);
			font-size: 0.82rem;
			font-weight: 700;
			cursor: pointer;
			transition:
				background-color 150ms,
				border-color 150ms,
				transform 150ms;
		}
		.ghost:hover {
			border-color: var(--accent);
			background: var(--accent-soft);
		}
		.ghost:active {
			transform: scale(0.97);
		}
		.ghost:is(:focus-visible, :focus-within) {
			outline: 2px solid var(--accent);
			outline-offset: 1px;
		}
		.ghost b {
			padding: 0 0.45rem;
			border-radius: 999px;
			background: var(--accent-soft);
			font-size: 0.74rem;
		}
		.ghost.main {
			border-color: transparent;
			background: var(--accent);
			color: var(--accent-ink);
		}
		.ghost:is(:disabled, [aria-disabled='true']) {
			opacity: 0.55;
			cursor: default;
		}
	}
	@media (pointer: coarse) {
		.body :global(.ghost) {
			min-height: 2.75rem;
		}
	}
</style>
