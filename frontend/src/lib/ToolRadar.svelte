<script lang="ts">
	/** Every tool as a signal on a radar. The beam turns slowly and names the signal it
	 *  passes; pointing at one, or a hit in the task search, swings it there. */
	import { untrack } from 'svelte';
	import LoadingImage from './LoadingImage.svelte';
	import { m } from './paraglide/messages.js';
	import { followProject } from './projectLink.js';
	import type { Lang, Project } from './projects.js';

	let {
		projects,
		lang,
		focus = null
	}: {
		projects: readonly Project[];
		lang: Lang;
		/** Id of the tool the beam should point at; without one it keeps turning. */
		focus?: string | null;
	} = $props();

	/** One full turn, slow enough to read every name on the way. */
	const TURN = 26_000;
	/** Distance from the centre in percent; neighbours never share a ring. */
	const RINGS = [41, 28.5, 37, 30];

	const step = $derived(360 / projects.length);
	const nodes = $derived(
		projects.map((project, i) => {
			const angle = i * step + step / 2;
			const radians = ((angle - 90) * Math.PI) / 180;
			const r = RINGS[i % RINGS.length];
			return {
				project,
				angle,
				x: 50 + Math.cos(radians) * r,
				y: 50 + Math.sin(radians) * r
			};
		})
	);

	/** The signal the free beam passed last. */
	let passed = $state(0);
	/** The signal under the pointer or the keyboard. */
	let held = $state<number | null>(null);
	/** One tab stop for the whole radar; the arrow keys move between the signals. */
	let stop = $state(0);
	let list = $state<HTMLElement>();

	const target = $derived.by(() => {
		if (held !== null) return held;
		const index = focus ? projects.findIndex((project) => project.id === focus) : -1;
		return index === -1 ? null : index;
	});
	const current = $derived(target ?? passed);

	/** Drives the beam: a slow turn, or a quick swing to the chosen signal. */
	function drive(beam: HTMLElement) {
		const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		let turn: Animation | undefined;
		let from = 0;
		let to = 0;
		const angle = () => from + (to - from) * (turn?.effect?.getComputedTiming().progress ?? 1);

		function rotate(end: number, timing: KeyframeAnimationOptions) {
			const start = angle();
			turn?.cancel();
			from = start;
			to = end;
			turn = beam.animate(
				[{ transform: `rotate(${start}deg)` }, { transform: `rotate(${end}deg)` }],
				timing
			);
		}

		$effect(() => {
			const index = target;
			untrack(() => {
				if (index === null) {
					if (!still) rotate(angle() + 360, { duration: TURN, iterations: Infinity });
					return;
				}
				const now = angle();
				// The short way round.
				const way = ((((nodes[index].angle - now) % 360) + 540) % 360) - 180;
				rotate(now + way, {
					duration: still ? 0 : 450,
					easing: 'cubic-bezier(0.3, 1.25, 0.5, 1)',
					fill: 'forwards'
				});
			});
		});

		const clock = setInterval(() => {
			if (untrack(() => target) !== null || still) return;
			const behind = (((angle() - step / 2) % 360) + 360) % 360;
			passed = Math.floor(behind / step) % nodes.length;
		}, 200);

		// Nobody sees the beam below the fold, so it does not have to move there.
		const watcher = new IntersectionObserver(([entry]) => {
			if (entry.isIntersecting) turn?.play();
			else turn?.pause();
		});
		watcher.observe(beam);

		return () => {
			clearInterval(clock);
			watcher.disconnect();
			turn?.cancel();
		};
	}

	function onkeydown(event: KeyboardEvent) {
		const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown';
		if (!forward && event.key !== 'ArrowLeft' && event.key !== 'ArrowUp') return;
		event.preventDefault();
		stop = (stop + (forward ? 1 : -1) + nodes.length) % nodes.length;
		list?.querySelectorAll('a')[stop]?.focus();
	}
</script>

<div class="radar">
	<svg viewBox="0 0 100 100" aria-hidden="true">
		{#each [18, 28.5, 39, 49.5] as r (r)}<circle cx="50" cy="50" {r} />{/each}
		{#each [0, 45, 90, 135] as turn (turn)}
			<path d="M50 0.5V32M50 68V99.5" transform="rotate({turn} 50 50)" />
		{/each}
		{#each Array(72) as _, i (i)}
			<path class="tick" d="M50 0.5V{i % 6 === 0 ? 3.4 : 1.9}" transform="rotate({i * 5} 50 50)" />
		{/each}
	</svg>
	<div class="dish" aria-hidden="true"><div class="beam" {@attach drive}></div></div>

	<!-- Screen readers get the names from the links; this is the display in the middle. -->
	<div class="readout" aria-hidden="true">
		{#key current}
			{const project = $derived(nodes[current].project)}
			<div class="readout-in">
				<strong style:font-family={project.font === 'baloo' ? 'var(--font-ww3)' : undefined}>
					{project.text[lang].name}
				</strong>
				<span>{project.text[lang].tagline}</span>
			</div>
		{/key}
	</div>

	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<ul bind:this={list} aria-label={m.homeRadarLabel()} {onkeydown}>
		{#each nodes as { project, x, y }, i (project.id)}
			<li style:left="{x}%" style:top="{y}%" style:--i={i}>
				<a
					href={project.href}
					class={['signal', current === i && 'is-on']}
					aria-label="{project.text[lang].name}: {project.text[lang].tagline}"
					tabindex={i === stop ? 0 : -1}
					rel={project.href.startsWith('/') ? undefined : 'noopener'}
					onpointerenter={(event) => {
						if (event.pointerType !== 'touch') held = i;
					}}
					onpointerleave={() => (held = null)}
					onfocus={() => {
						stop = i;
						held = i;
					}}
					onblur={() => (held = null)}
					onclick={(event) => followProject(event, project)}
				>
					{#if project.image}
						<LoadingImage
							src={project.image}
							alt=""
							width="40"
							height="40"
							class="size-10 rounded-full object-cover"
						/>
					{:else if project.icon}
						<project.icon class="size-5" aria-hidden="true" />
					{/if}
				</a>
			</li>
		{/each}
	</ul>
</div>

<style>
	.radar {
		position: relative;
		width: min(100%, 27rem);
		aspect-ratio: 1;
		margin-inline: auto;
		container-type: inline-size;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			color-mix(in srgb, var(--accent) 13%, transparent),
			color-mix(in srgb, var(--accent) 3%, transparent) 70%
		);
	}
	/* The corners of the turning beam would widen the page. */
	.dish {
		overflow: hidden;
		border-radius: 50%;
	}
	svg,
	.dish,
	.beam {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	circle,
	path {
		fill: none;
		stroke: color-mix(in srgb, var(--accent) 26%, transparent);
		stroke-width: 0.28;
	}
	.tick {
		stroke: color-mix(in srgb, var(--accent) 55%, transparent);
	}
	.beam {
		background: conic-gradient(
			transparent 0 76%,
			color-mix(in srgb, var(--accent) 34%, transparent)
		);
		/* The name in the middle stays readable. */
		mask-image: radial-gradient(circle closest-side, transparent 36%, #000 40%);
	}
	.beam::after {
		content: '';
		position: absolute;
		inset: 0 auto 50% calc(50% - 1px);
		width: 2px;
		background: var(--accent);
		opacity: 0.75;
	}
	.readout {
		position: absolute;
		inset: 32%;
		display: grid;
		place-items: center;
		text-align: center;
	}
	.readout-in {
		display: grid;
		gap: 0.2rem;
	}
	.readout strong {
		font-family: var(--font-display);
		font-size: clamp(0.95rem, 4.6cqi, 1.25rem);
		line-height: 1.1;
		color: var(--strong);
	}
	.readout span {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		font-size: 0.7rem;
		line-height: 1.3;
		color: var(--muted);
	}
	li {
		position: absolute;
		width: 0;
		height: 0;
	}
	.signal {
		position: absolute;
		display: grid;
		place-items: center;
		width: 2.875rem;
		height: 2.875rem;
		margin: -1.4375rem;
		border: 1px solid color-mix(in srgb, var(--accent) 35%, var(--line));
		border-radius: 50%;
		background: var(--card);
		color: var(--accent);
		transition:
			transform 220ms cubic-bezier(0.2, 1.4, 0.4, 1),
			border-color 160ms ease,
			box-shadow 160ms ease;
	}
	.signal::before {
		content: '';
		position: absolute;
		inset: -1px;
		border-radius: inherit;
		border: 2px solid var(--accent);
		opacity: 0;
		pointer-events: none;
	}
	.signal.is-on {
		z-index: 1;
		border-color: var(--accent);
		box-shadow: 0 0 0 4px var(--ring);
		transform: scale(1.14);
	}
	@media (prefers-reduced-motion: no-preference) {
		.signal.is-on::before {
			animation: ping 900ms ease-out;
		}
		.readout-in {
			animation: name-in 260ms ease-out both;
		}
		li {
			animation: signal-in 420ms cubic-bezier(0.2, 1.3, 0.4, 1) calc(120ms + var(--i) * 45ms) both;
		}
	}
	@keyframes ping {
		from {
			opacity: 0.8;
		}
		to {
			opacity: 0;
			transform: scale(1.9);
		}
	}
	@keyframes name-in {
		from {
			opacity: 0;
			transform: translateY(5px);
		}
	}
	@keyframes signal-in {
		from {
			opacity: 0;
			transform: scale(0.3);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.signal {
			transition: none;
		}
	}
</style>
