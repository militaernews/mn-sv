<script lang="ts">
	/** The picture being searched. Whatever part of it is marked goes to the search as soon as
	 *  the pointer lets go. A new picture needs a new stage (`{#key picture.id}`). */
	import { onMount, untrack } from 'svelte';
	import IconPicture from '~icons/lucide/image-up';
	import IconWhole from '~icons/lucide/maximize';
	import IconRestart from '~icons/lucide/rotate-ccw';
	import FilterChips from '#lib/FilterChips.svelte';
	import Slider from '#lib/Slider.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		GRIPS,
		WHOLE,
		between,
		dragged,
		equal,
		isWhole,
		keyed,
		type Area,
		type Grip
	} from '../area.js';
	import { desk, type Picture } from '../desk.svelte.js';

	interface Props {
		picture: Picture;
		places: { id: string; label: string }[];
	}
	let { picture, places }: Props = $props();

	const area = $derived(desk.area);
	const whole = $derived(isWhole(area));
	const gripClass: Record<string, string> = {
		nw: "corner nw absolute h-[calc(var(--reach)*2)] w-[calc(var(--reach)*2)] cursor-nwse-resize touch-none after:absolute after:size-[1.15rem] after:border-solid after:border-white after:content-[''] after:drop-shadow-[0_1px_2px_rgb(0_0_0/0.55)] after:transition-transform after:duration-150 hover:after:scale-[1.18] motion-reduce:after:transition-none [--reach:1.1rem] [@media(hover:none)]:[--reach:1.4rem] after:[top:calc(var(--reach)*0.7_-_2px)] after:[left:calc(var(--reach)*0.7_-_2px)] after:[border-width:4px_0_0_4px] after:[border-top-left-radius:0.6rem] top-[calc(var(--reach)*-0.7)] left-[calc(var(--reach)*-0.7)]",
		ne: "corner ne absolute h-[calc(var(--reach)*2)] w-[calc(var(--reach)*2)] cursor-nesw-resize touch-none after:absolute after:size-[1.15rem] after:border-solid after:border-white after:content-[''] after:drop-shadow-[0_1px_2px_rgb(0_0_0/0.55)] after:transition-transform after:duration-150 hover:after:scale-[1.18] motion-reduce:after:transition-none [--reach:1.1rem] [@media(hover:none)]:[--reach:1.4rem] after:[top:calc(var(--reach)*0.7_-_2px)] after:[right:calc(var(--reach)*0.7_-_2px)] after:[border-width:4px_4px_0_0] after:[border-top-right-radius:0.6rem] top-[calc(var(--reach)*-0.7)] right-[calc(var(--reach)*-0.7)]",
		sw: "corner sw absolute h-[calc(var(--reach)*2)] w-[calc(var(--reach)*2)] cursor-nesw-resize touch-none after:absolute after:size-[1.15rem] after:border-solid after:border-white after:content-[''] after:drop-shadow-[0_1px_2px_rgb(0_0_0/0.55)] after:transition-transform after:duration-150 hover:after:scale-[1.18] motion-reduce:after:transition-none [--reach:1.1rem] [@media(hover:none)]:[--reach:1.4rem] after:[bottom:calc(var(--reach)*0.7_-_2px)] after:[left:calc(var(--reach)*0.7_-_2px)] after:[border-width:0_0_4px_4px] after:[border-bottom-left-radius:0.6rem] bottom-[calc(var(--reach)*-0.7)] left-[calc(var(--reach)*-0.7)]",
		se: "corner se absolute h-[calc(var(--reach)*2)] w-[calc(var(--reach)*2)] cursor-nwse-resize touch-none after:absolute after:size-[1.15rem] after:border-solid after:border-white after:content-[''] after:drop-shadow-[0_1px_2px_rgb(0_0_0/0.55)] after:transition-transform after:duration-150 hover:after:scale-[1.18] motion-reduce:after:transition-none [--reach:1.1rem] [@media(hover:none)]:[--reach:1.4rem] after:[right:calc(var(--reach)*0.7_-_2px)] after:[bottom:calc(var(--reach)*0.7_-_2px)] after:[border-width:0_4px_4px_0] after:[border-bottom-right-radius:0.6rem] right-[calc(var(--reach)*-0.7)] bottom-[calc(var(--reach)*-0.7)]",
		n: 'side n absolute h-[0.9rem] cursor-ns-resize touch-none [--reach:1.1rem] [@media(hover:none)]:[--reach:1.4rem] right-[var(--reach)] left-[var(--reach)] -top-[0.45rem]',
		s: 'side s absolute h-[0.9rem] cursor-ns-resize touch-none [--reach:1.1rem] [@media(hover:none)]:[--reach:1.4rem] right-[var(--reach)] left-[var(--reach)] -bottom-[0.45rem]',
		e: 'side e absolute w-[0.9rem] cursor-ew-resize touch-none [--reach:1.1rem] [@media(hover:none)]:[--reach:1.4rem] top-[var(--reach)] bottom-[var(--reach)] -right-[0.45rem]',
		w: 'side w absolute w-[0.9rem] cursor-ew-resize touch-none [--reach:1.1rem] [@media(hover:none)]:[--reach:1.4rem] top-[var(--reach)] bottom-[var(--reach)] -left-[0.45rem]'
	};
	const percent = $derived(
		new Intl.NumberFormat(localeState.value, { style: 'percent', maximumFractionDigits: 0 })
	);

	let file = $state<HTMLInputElement>();
	let frame = $state<HTMLElement>();
	let image = $state<HTMLImageElement>();
	let ratio = $state(1.5);
	let shown = $state(false);

	/* The marked part. */
	let held: { grip: Grip | 'new'; x: number; y: number; from: Area } | null = null;
	let holding = $state(false);

	function spot(event: PointerEvent) {
		const box = frame!.getBoundingClientRect();
		return {
			x: (event.clientX - box.left) / box.width,
			y: (event.clientY - box.top) / box.height
		};
	}

	function down(event: PointerEvent) {
		if (event.button || !frame || !shown) return;
		const grip = (event.target as Element).closest<HTMLElement>('[data-grip]')?.dataset.grip;
		// A finger on the picture scrolls the page. It moves the marked part and its corners,
		// a mouse also draws a new one.
		if (!grip && event.pointerType === 'touch') return;
		event.preventDefault();
		frame.setPointerCapture(event.pointerId);
		held = { grip: (grip as Grip | undefined) ?? 'new', ...spot(event), from: area };
	}

	function move(event: PointerEvent) {
		if (!held) return;
		const { x, y } = spot(event);
		holding = true;
		desk.area =
			held.grip === 'new'
				? between(held.x, held.y, x, y)
				: dragged(held.from, held.grip, x - held.x, y - held.y);
	}

	function up() {
		if (!held) return;
		const changed = !equal(held.from, desk.area);
		held = null;
		holding = false;
		if (changed) void desk.look();
	}

	let later: ReturnType<typeof setTimeout> | undefined;
	function key(event: KeyboardEvent) {
		const next = event.key === 'Escape' && !whole ? WHOLE : keyed(area, event.key, event.shiftKey);
		if (!next || equal(next, area)) return;
		event.preventDefault();
		desk.area = next;
		clearTimeout(later);
		later = setTimeout(() => void desk.look(), 600);
	}
	onMount(() => () => clearTimeout(later));

	function all() {
		desk.area = WHOLE;
		void desk.look();
	}

	/* A video: the moment that is searched. */
	let video = $state<HTMLVideoElement>();
	let length = $state(0);
	let moment = $state(0);
	/** A short clip also needs the tenths. */
	const clock = $derived.by(() => {
		const tenths = Math.round(moment * 10);
		const seconds = String(Math.floor(tenths / 10) % 60).padStart(2, '0');
		return `${Math.floor(tenths / 600)}:${seconds}${length < 60 ? `.${tenths % 10}` : ''}`;
	});

	function measured(width: number, height: number) {
		if (width && height) ratio = width / height;
	}

	function loaded(event: Event & { currentTarget: HTMLVideoElement }) {
		const film = event.currentTarget;
		measured(film.videoWidth, film.videoHeight);
		length = Number.isFinite(film.duration) ? film.duration : 0;
		// The first frame is often black.
		moment = untrack(() => moment) || Math.min(1, length / 4);
		film.currentTime = moment;
	}

	/** The new moment can be seen now. While the slider moves, only the last one is searched. */
	function sought() {
		clearTimeout(later);
		if (!video) return;
		if (shown) later = setTimeout(() => void desk.look(), 250);
		else desk.ready(video);
		shown = true;
	}
</script>

<section
	class="stage min-w-0 rounded-[1.4rem] border border-line bg-card p-3 outline-none [container-type:inline-size] [--most:42dvh] min-[64rem]:p-4 min-[64rem]:[--most:min(30rem,52dvh)] [@media(orientation:landscape)_and_(height_<_30rem)]:[--most:62dvh]!"
	aria-label={m.vizPicture()}
	tabindex="-1"
>
	<div
		class="board grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-3 [@container_(width_>=_36rem)]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] [@container_(width_>=_36rem)]:items-center [@container_(width_>=_36rem)]:gap-5"
	>
		<!-- The keyboard way to the same thing is the marked part itself, which is a button. -->
		<div
			bind:this={frame}
			class={[
				'frame relative mx-auto w-[min(100%,calc(var(--most)*var(--ratio)))] rounded-[0.8rem] bg-page-2 select-none [aspect-ratio:var(--ratio)]',
				shown && 'shown',
				holding && 'holding'
			]}
			style:--ratio={ratio}
			role="presentation"
			onpointerdown={down}
			onpointermove={move}
			onpointerup={up}
			onpointercancel={up}
		>
			{#if picture.kind === 'video'}
				<!-- svelte-ignore a11y_media_has_caption (it is never played, only looked at) -->
				<video
					bind:this={video}
					class={[
						'h-full w-full rounded-[inherit] transition-opacity duration-[220ms] ease-out motion-reduce:transition-none',
						shown ? 'opacity-100' : 'opacity-0'
					]}
					src={picture.url}
					muted
					playsinline
					preload="auto"
					onloadedmetadata={loaded}
					onseeked={sought}
					onerror={() => desk.unreadable()}
				></video>
			{:else}
				<img
					bind:this={image}
					class={[
						'h-full w-full rounded-[inherit] transition-opacity duration-[220ms] ease-out motion-reduce:transition-none',
						shown ? 'opacity-100' : 'opacity-0'
					]}
					src={picture.url}
					alt={m.vizPicture()}
					draggable="false"
					onload={() => {
						if (!image) return;
						measured(image.naturalWidth, image.naturalHeight);
						shown = true;
						desk.ready(image);
					}}
					onerror={() => desk.unreadable()}
				/>
			{/if}
			{#if shown}
				<div
					class="dim absolute inset-0"
					style:--x="{area.x * 100}%"
					style:--y="{area.y * 100}%"
					style:--w="{area.w * 100}%"
					style:--h="{area.h * 100}%"
				>
					<div
						class={[
							'clip pointer-events-none absolute inset-0 overflow-clip rounded-[0.8rem] transition-opacity duration-[180ms] motion-reduce:transition-none',
							!whole ? 'on opacity-100' : 'opacity-0'
						]}
					>
						<span
							class="absolute top-[var(--y)] left-[var(--x)] h-[var(--h)] w-[var(--w)] rounded-lg shadow-[0_0_0_200vmax_rgb(4_10_20/0.58)]"
						></span>
					</div>
					<div
						class={[
							'mark absolute top-[var(--y)] left-[var(--x)] h-[var(--h)] w-[var(--w)]',
							whole ? 'whole cursor-crosshair touch-auto' : 'cursor-move touch-none'
						]}
						data-grip={whole ? undefined : 'move'}
					>
						{#if desk.busy}<span
								class="scan pointer-events-none absolute inset-0 rounded-lg [background-image:linear-gradient(to_right,var(--accent)_2px,transparent_2px),linear-gradient(to_bottom,var(--accent)_2px,transparent_2px),linear-gradient(color-mix(in_srgb,var(--accent)_28%,transparent)_0_0)] [background-size:12.5%_12.5%,12.5%_12.5%,auto] [mask-image:linear-gradient(105deg,transparent_35%,#000_50%,transparent_65%)] [mask-size:300%_100%] motion-safe:animate-[scan_1.3s_linear_infinite] motion-reduce:opacity-35 motion-reduce:[mask-image:none]"
								aria-hidden="true"
							></span>{/if}
						<button
							type="button"
							class={[
								'absolute inset-0 cursor-[inherit] rounded-lg transition-colors duration-150 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none',
								whole
									? 'border border-transparent shadow-none'
									: 'border border-[rgb(255_255_255/0.75)] shadow-[0_0_0_1px_rgb(4_10_20/0.35)]'
							]}
							aria-label={m.vizArea({
								width: percent.format(area.w),
								height: percent.format(area.h)
							})}
							aria-describedby="viz-area-keys"
							onkeydown={key}
						></button>
						{#each GRIPS as grip (grip)}
							<span class={['grip', gripClass[grip]]} data-grip={grip}></span>
						{/each}
					</div>
				</div>
			{/if}
		</div>
		<p id="viz-area-keys" class="sr-only">{m.vizAreaKeys()}</p>

		<div class="tools grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-3">
			{#if length}
				<label class="moment grid px-1 text-sm font-semibold text-ink">
					<span>{m.vizMoment()} <b class="text-strong tabular-nums">{clock}</b></span>
					<Slider
						bind:value={moment}
						max={length}
						step={Math.min(0.1, length / 100)}
						label={m.vizMoment()}
						valuetext={clock}
						oninput={() => {
							if (video) video.currentTime = moment;
						}}
					/>
				</label>
			{/if}

			<p class="hint text-[0.85rem] leading-[1.45] text-muted">
				{#if whole}
					<span class="mouse [@media(hover:none)]:hidden">{m.vizAreaHint()}</span>
					<span class="finger hidden [@media(hover:none)]:inline">{m.vizAreaHintTouch()}</span>
				{:else}
					{m.vizSearchedPart()}
				{/if}
			</p>

			<div class="acts flex flex-wrap gap-2">
				{#if !whole}
					<button
						type="button"
						class="inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-line px-[0.95rem] text-sm font-bold text-strong transition-[border-color,transform,translate,scale] duration-150 hover:border-accent active:scale-[0.97] motion-reduce:transition-none"
						onclick={all}
					>
						<IconWhole class="size-4" aria-hidden="true" />{m.vizWhole()}
					</button>
				{/if}
				<button
					type="button"
					class="inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-line px-[0.95rem] text-sm font-bold text-strong transition-[border-color,transform,translate,scale] duration-150 hover:border-accent active:scale-[0.97] motion-reduce:transition-none"
					onclick={() => file?.click()}
				>
					<IconPicture class="size-4" aria-hidden="true" />{m.vizOther()}
				</button>
				<button
					type="button"
					class="inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-line px-[0.95rem] text-sm font-bold text-strong transition-[border-color,transform,translate,scale] duration-150 hover:border-accent active:scale-[0.97] motion-reduce:transition-none"
					onclick={() => desk.clear()}
				>
					<IconRestart class="size-4" aria-hidden="true" />{m.vizStartOver()}
				</button>
			</div>
			<input
				bind:this={file}
				type="file"
				accept="image/*,video/*"
				hidden
				onchange={(event) => {
					const [chosen] = event.currentTarget.files ?? [];
					event.currentTarget.value = '';
					if (chosen) desk.open(chosen, chosen.name);
				}}
			/>

			{#if places.length > 1}
				<div class="where min-w-0 border-t border-line pt-3">
					<FilterChips
						options={places}
						bind:value={desk.within}
						label={m.vizWhere()}
						small
						onpick={() => void desk.again()}
					/>
				</div>
			{/if}
		</div>
	</div>
</section>

<style>
	@keyframes -global-scan {
		from {
			mask-position: 100% 0;
		}
		to {
			mask-position: 0 0;
		}
	}
</style>
