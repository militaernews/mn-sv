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

<main
	class={[
		'geo',
		'relative flex min-h-0 flex-1 overflow-clip [@media(width<40rem)_and_(orientation:portrait)]:flex-col',
		stage.beside && 'split'
	]}
>
	<h1 class="sr-only">{m.geoPageTitle()}</h1>
	{#if stage.beside}<div
			class="beside w-[42%] min-w-0 border-r border-line motion-safe:animate-[geo-open_200ms_ease-out] [@media(width<40rem)_and_(orientation:portrait)]:h-[44%] [@media(width<40rem)_and_(orientation:portrait)]:w-auto [@media(width<40rem)_and_(orientation:portrait)]:border-r-0 [@media(width<40rem)_and_(orientation:portrait)]:border-b [@media(width<40rem)_and_(orientation:portrait)]:border-b-line"
		>
			<Beside />
		</div>{/if}
	<div
		class={[
			'field',
			'relative min-w-0 flex-1 overflow-clip bg-[#101f36] [--gap:0.75rem] [container-name:field] [container-type:size]',
			ready && 'ready',
			stage.panel && 'open',
			pulled !== null && 'pulled'
		]}
		style:--side="{side}px"
		style:--sheet="{sheet}px"
		style:--foot="{footHeight}px"
		bind:clientWidth={w}
		bind:clientHeight={h}
	>
		{#if stage.failed}
			<div
				class={[
					'failed',
					'absolute inset-x-0 top-16 grid content-center justify-items-center gap-[0.4rem] px-8 py-4 text-center text-white',
					stage.panel ? 'bottom-[calc(var(--foot)+var(--sheet))]' : 'bottom-[var(--foot)]',
					'[@container_field_(min-width:640px)]:bottom-0',
					stage.panel && '[@container_field_(min-width:640px)]:right-[var(--side)]'
				]}
				role="alert"
			>
				<strong>{m.geoFailed()}</strong>
				<p class="max-w-[28rem] text-[#b9cbe0]">{m.geoFailedText()}</p>
				<button
					type="button"
					class="mt-[0.7rem] min-h-11 rounded-full bg-white px-[1.3rem] py-0 font-bold text-[#0b1b33] transition-colors duration-150 hover:bg-[#dbe9fb] focus-visible:outline-2 focus-visible:outline-[#8fc1ff] focus-visible:outline-offset-2"
					onclick={() => location.reload()}>{m.errorRetry()}</button
				>
			</div>
		{:else if ready}
			<MapView onready={() => showAll && stage.show()} />
			{#if stage.crop && stage.map}
				<PictureFrame bind:this={frame} crop={stage.crop} />
			{/if}
		{/if}
		{#if !stage.map && !stage.failed}
			<span
				class={[
					'loading loading-spinner loading-lg waiting',
					'absolute z-4 top-[38%] left-[calc(50%-1rem)] text-white',
					stage.panel &&
						'[@container_field_(min-width:640px)]:left-[calc((100%-var(--side))/2-1rem)]'
				]}
				role="status"
				aria-label={m.geoLoading()}
			></span>
		{/if}

		<div
			class={[
				'top',
				'absolute z-7 top-[var(--gap)] right-[var(--gap)] left-[var(--gap)] [@container_field_(min-width:640px)]:right-auto [@container_field_(min-width:640px)]:w-[min(24rem,calc(100cqw-var(--side)-5rem))]',
				!wide && framing && 'away hidden'
			]}
			bind:clientHeight={topHeight}
		>
			<PlaceSearch />
		</div>
		<div
			class={[
				'hints',
				'absolute z-4 top-[calc(var(--gap)+3.4rem)] right-[var(--gap)] left-[var(--gap)] flex justify-center pointer-events-none',
				stage.panel
					? '[@container_field_(min-width:640px)]:right-[calc(var(--side)+1rem)]'
					: '[@container_field_(min-width:640px)]:right-20',
				'[@container_field_(min-width:640px)]:left-20'
			]}
		>
			<HintBar />
		</div>

		{#if stage.map}
			<div
				class={[
					'tools',
					'absolute z-4 right-0 bottom-[calc(var(--foot)+1.15rem)] left-0 justify-center pointer-events-none [&>*]:pointer-events-auto',
					stage.panel ? 'hidden [@container_field_(min-width:640px)]:flex' : 'flex',
					'[@container_field_(min-width:640px)]:right-auto [@container_field_(min-width:640px)]:left-[var(--gap)]',
					'[@container_field_(min-width:640px)_and_(min-height:512px)]:top-[calc(var(--gap)+3.6rem)] [@container_field_(min-width:640px)_and_(min-height:512px)]:bottom-auto',
					'[@container_field_(min-width:640px)_and_(max-height:511.98px)]:bottom-[var(--gap)]'
				]}
				bind:clientHeight={toolsHeight}
			>
				<ToolStrip vertical={wide && !low} />
			</div>
			<div
				class={[
					'more',
					'absolute z-4 right-[var(--gap)] bottom-[calc(var(--foot)+5.1rem)]',
					stage.panel ? 'hidden [@container_field_(min-width:640px)]:block' : 'block',
					'[@container_field_(min-width:640px)]:bottom-[var(--gap)]',
					stage.panel
						? '[@container_field_(min-width:640px)]:right-[calc(var(--side)+var(--gap))]'
						: '[@container_field_(min-width:640px)]:right-[var(--gap)]'
				]}
			>
				<MapButtons />
			</div>
			<div
				class={[
					'where',
					'absolute z-4 bottom-[calc(var(--foot)+5.1rem)] left-[var(--gap)]',
					stage.panel ? 'hidden' : 'block',
					'[@container_field_(min-width:640px)_and_(min-height:512px)]:block',
					'[@container_field_(min-width:640px)_and_(max-height:511.98px)]:hidden',
					'[@container_field_(min-width:640px)]:bottom-[var(--gap)]'
				]}
			>
				<StatusChip />
			</div>
			{#if stage.item && !stage.panel}<div
					class="chosen absolute z-4 right-[4.4rem] bottom-[calc(var(--foot)+7.9rem)] left-[var(--gap)] [@container_field_(min-width:640px)]:right-20 [@container_field_(min-width:640px)]:bottom-[3.8rem] [@container_field_(min-width:640px)]:left-20 [@container_field_(min-width:640px)]:flex [@container_field_(min-width:640px)]:justify-center [@container_field_(min-width:640px)]:pointer-events-none"
				>
					<QuickBar />
				</div>{/if}
			{#if !stage.crop}<p
					class={[
						'credit',
						'absolute z-3 right-[0.4rem] left-[0.4rem] overflow-hidden text-[0.6rem] leading-4 text-center text-ellipsis text-white whitespace-nowrap pointer-events-none [text-shadow:0_0_3px_#06142a,0_0_3px_#06142a]',
						stage.panel
							? 'bottom-[calc(var(--foot)+var(--sheet))]'
							: 'bottom-[calc(var(--foot)+0.1rem)]',
						'[@container_field_(min-width:640px)]:bottom-[0.2rem] [@container_field_(min-width:640px)]:left-auto [@container_field_(min-width:640px)]:max-w-[40cqw] [@container_field_(min-width:640px)]:text-right',
						stage.panel
							? '[@container_field_(min-width:640px)]:right-[calc(var(--side)+4.4rem)]'
							: '[@container_field_(min-width:640px)]:right-[4.4rem]',
						'[@container_field_(min-width:640px)_and_(max-height:511.98px)]:hidden'
					]}
				>
					{stage.credit}
				</p>{/if}
		{/if}

		<button
			type="button"
			class={[
				'fold',
				'absolute z-4 hidden',
				'[@container_field_(min-width:640px)]:z-8 [@container_field_(min-width:640px)]:grid [@container_field_(min-width:640px)]:w-6 [@container_field_(min-width:640px)]:place-items-center [@container_field_(min-width:640px)]:border [@container_field_(min-width:640px)]:border-line [@container_field_(min-width:640px)]:border-r-0 [@container_field_(min-width:640px)]:rounded-l-[0.8rem] [@container_field_(min-width:640px)]:bg-card [@container_field_(min-width:640px)]:text-muted [@container_field_(min-width:640px)]:hover:text-strong [@container_field_(min-width:640px)]:focus-visible:outline-2 [@container_field_(min-width:640px)]:focus-visible:outline-accent',
				'[@container_field_(min-width:640px)_and_(min-height:512px)]:top-[calc(50%-2rem)] [@container_field_(min-width:640px)_and_(min-height:512px)]:h-16',
				'[@container_field_(min-width:640px)_and_(max-height:511.98px)]:top-[var(--gap)] [@container_field_(min-width:640px)_and_(max-height:511.98px)]:h-12',
				stage.panel
					? '[@container_field_(min-width:640px)]:right-[var(--side)]'
					: '[@container_field_(min-width:640px)]:right-0'
			]}
			aria-expanded={stage.panel}
			aria-controls="geo-panel"
			aria-label={stage.panel ? m.geoPanelHide() : m.geoPanelShow()}
			title={stage.panel ? m.geoPanelHide() : m.geoPanelShow()}
			onclick={() => (stage.panel = !stage.panel)}
		>
			{#if stage.panel}<IconHide aria-hidden="true" />{:else}<IconShow aria-hidden="true" />{/if}
		</button>
		<div
			class={[
				'tabbar',
				'absolute inset-x-0 bottom-0 z-9 border-t border-line bg-card pb-[env(safe-area-inset-bottom)]',
				'[@container_field_(min-width:640px)]:top-0 [@container_field_(min-width:640px)]:bottom-auto [@container_field_(min-width:640px)]:left-auto [@container_field_(min-width:640px)]:w-[var(--side)] [@container_field_(min-width:640px)]:border-l [@container_field_(min-width:640px)]:border-l-line [@container_field_(min-width:640px)]:border-t-0 [@container_field_(min-width:640px)]:border-b [@container_field_(min-width:640px)]:border-b-line [@container_field_(min-width:640px)]:p-0',
				'[@container_field_(min-width:640px)]:motion-safe:transition-transform [@container_field_(min-width:640px)]:motion-safe:duration-[220ms] [@container_field_(min-width:640px)]:motion-safe:ease-[cubic-bezier(0.2,0.8,0.2,1)]',
				!stage.panel &&
					'[@container_field_(min-width:640px)]:invisible [@container_field_(min-width:640px)]:translate-x-full'
			]}
			bind:clientHeight={footHeight}
		>
			<PanelTabs closes={!wide} />
		</div>
		<div
			class={[
				'panel',
				'absolute right-0 bottom-[var(--foot)] left-0 z-8 h-[var(--sheet)] flex-col rounded-t-[1.2rem] bg-card text-ink shadow-[0_-10px_30px_rgb(3_12_26/0.3)]',
				'[@container_field_(min-width:640px)]:top-[var(--foot)] [@container_field_(min-width:640px)]:bottom-0 [@container_field_(min-width:640px)]:left-auto [@container_field_(min-width:640px)]:h-auto [@container_field_(min-width:640px)]:w-[var(--side)] [@container_field_(min-width:640px)]:rounded-none [@container_field_(min-width:640px)]:border-l [@container_field_(min-width:640px)]:border-l-line [@container_field_(min-width:640px)]:shadow-none',
				!ready ? 'hidden [@container_field_(min-width:640px)]:flex' : 'flex',
				pulled !== null
					? 'transition-none'
					: 'motion-safe:transition-[height] motion-safe:duration-[220ms] motion-safe:ease-[cubic-bezier(0.2,0.8,0.2,1)] [@container_field_(min-width:640px)]:motion-safe:transition-[transform]',
				!stage.panel &&
					'[@container_field_(min-width:640px)]:invisible [@container_field_(min-width:640px)]:translate-x-full'
			]}
			inert={!stage.panel}
		>
			<button
				type="button"
				class="pull grid h-[1.6rem] w-full flex-none cursor-grab touch-none place-items-center [&:focus-visible_i]:bg-accent [@container_field_(min-width:640px)]:hidden"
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
				<i class="h-1 w-[2.6rem] rounded-full bg-line"></i>
			</button>
			<div
				class={[
					'body',
					'min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-[0.1rem] pb-[1.2rem] [@container_field_(min-width:640px)]:pt-4',
					'[&_section_+_section]:mt-[1.35rem] [&_section_+_section]:border-t [&_section_+_section]:border-line [&_section_+_section]:pt-[1.35rem]',
					'[&_section_+_.files]:mt-[1.35rem] [&_section_+_.files]:border-t [&_section_+_.files]:border-line [&_section_+_.files]:pt-[1.35rem]',
					'[&_section_>_h3]:mb-[0.6rem] [&_section_>_h3]:font-display [&_section_>_h3]:text-[0.95rem] [&_section_>_h3]:font-bold',
					'[&_.quiet]:text-muted [&_.quiet]:text-[0.8rem] [&_.quiet]:leading-[1.45]',
					'[&_.ghost]:inline-flex [&_.ghost]:min-h-10 [&_.ghost]:cursor-pointer [&_.ghost]:items-center [&_.ghost]:justify-center [&_.ghost]:gap-[0.45rem] [&_.ghost]:rounded-[0.75rem] [&_.ghost]:border [&_.ghost]:border-line [&_.ghost]:bg-card [&_.ghost]:px-[0.8rem] [&_.ghost]:text-[0.82rem] [&_.ghost]:font-bold [&_.ghost]:text-ink [&_.ghost]:transition-[background-color,border-color,transform] [&_.ghost]:duration-150',
					'[&_.ghost:hover]:border-accent [&_.ghost:hover]:bg-accent-soft',
					'[&_.ghost:active]:scale-[0.97]',
					'[&_.ghost:focus-visible]:outline-2 [&_.ghost:focus-visible]:outline-accent [&_.ghost:focus-visible]:outline-offset-1 [&_.ghost:focus-within]:outline-2 [&_.ghost:focus-within]:outline-accent [&_.ghost:focus-within]:outline-offset-1',
					'[&_.ghost_b]:rounded-full [&_.ghost_b]:bg-accent-soft [&_.ghost_b]:px-[0.45rem] [&_.ghost_b]:py-0 [&_.ghost_b]:text-[0.74rem]',
					'[&_.ghost.main]:border-transparent [&_.ghost.main]:bg-accent [&_.ghost.main]:text-accent-ink [&_.ghost.main:hover]:border-transparent [&_.ghost.main:hover]:bg-accent [&_.ghost.main:hover]:text-accent-ink',
					'[&_.ghost:disabled]:cursor-default [&_.ghost:disabled]:opacity-55 [&_.ghost[aria-disabled=true]]:cursor-default [&_.ghost[aria-disabled=true]]:opacity-55',
					'[@media(pointer:coarse)]:[&_.ghost]:min-h-11'
				]}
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
		{#if dropping}<div
				class="drop absolute inset-[0.6rem] z-20 grid place-items-center rounded-[1.4rem] border-[3px] border-dashed border-[#8fc1ff] bg-[rgb(6_20_42/0.75)] text-white pointer-events-none"
				aria-hidden="true"
			>
				<strong>{m.geoDrop()}</strong>
			</div>{/if}
	</div>
</main>

<style>
	@keyframes -global-geo-open {
		from {
			opacity: 0;
		}
	}
</style>
