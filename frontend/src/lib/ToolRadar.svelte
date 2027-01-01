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

<div
	class="relative mx-auto aspect-square w-[min(100%,27rem)] [container-type:inline-size] rounded-full [background:radial-gradient(circle,color-mix(in_srgb,var(--accent)_13%,transparent),color-mix(in_srgb,var(--accent)_3%,transparent)_70%)]"
>
	<svg
		viewBox="0 0 100 100"
		aria-hidden="true"
		class="absolute inset-0 size-full fill-none [stroke:color-mix(in_srgb,var(--accent)_26%,transparent)] [stroke-width:0.28]"
	>
		{#each [18, 28.5, 39, 49.5] as r (r)}<circle cx="50" cy="50" {r} />{/each}
		{#each [0, 45, 90, 135] as turn (turn)}
			<path d="M50 0.5V32M50 68V99.5" transform="rotate({turn} 50 50)" />
		{/each}
		{#each Array(72) as _, i (i)}
			<path
				class="[stroke:color-mix(in_srgb,var(--accent)_55%,transparent)]"
				d="M50 0.5V{i % 6 === 0 ? 3.4 : 1.9}"
				transform="rotate({i * 5} 50 50)"
			/>
		{/each}
	</svg>
	<div class="absolute inset-0 size-full overflow-hidden rounded-full" aria-hidden="true">
		<div
			class="absolute inset-0 size-full [background:conic-gradient(transparent_0_76%,color-mix(in_srgb,var(--accent)_34%,transparent))] [mask-image:radial-gradient(circle_closest-side,transparent_36%,#000_40%)] after:absolute after:inset-[0_auto_50%_calc(50%_-_1px)] after:w-0.5 after:bg-accent after:opacity-75 after:content-['']"
			{@attach drive}
		></div>
	</div>

	<!-- Screen readers get the names from the links; this is the display in the middle. -->
	<div class="absolute inset-[32%] grid place-items-center text-center" aria-hidden="true">
		{#key current}
			{const project = $derived(nodes[current].project)}
			<div class="grid gap-[0.2rem] motion-safe:animate-[radar-name-in_260ms_ease-out_both]">
				<strong
					class="text-[clamp(0.95rem,4.6cqi,1.25rem)] leading-[1.1] text-strong [font-family:var(--font-display)]"
					style:font-family={project.font === 'baloo' ? 'var(--font-ww3)' : undefined}
				>
					{project.text[lang].name}
				</strong>
				<span class="line-clamp-3 text-[0.7rem] leading-[1.3] text-muted"
					>{project.text[lang].tagline}</span
				>
			</div>
		{/key}
	</div>

	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<ul bind:this={list} aria-label={m.homeRadarLabel()} {onkeydown}>
		{#each nodes as { project, x, y }, i (project.id)}
			<li
				class="absolute size-0 motion-safe:animate-[radar-signal-in_420ms_cubic-bezier(0.2,1.3,0.4,1)_calc(120ms_+_var(--i)*45ms)_both]"
				style:left="{x}%"
				style:top="{y}%"
				style:--i={i}
			>
				<a
					href={project.href}
					class={[
						"absolute grid size-[2.875rem] place-items-center -m-[1.4375rem] rounded-full border bg-card text-accent before:pointer-events-none before:absolute before:inset-[-1px] before:rounded-[inherit] before:border-2 before:border-accent before:opacity-0 before:content-[''] [transition:transform_220ms_cubic-bezier(0.2,1.4,0.4,1),border-color_160ms_ease,box-shadow_160ms_ease] motion-reduce:[transition:none]",
						current === i
							? 'z-[1] border-accent shadow-[0_0_0_4px_var(--ring)] [transform:scale(1.14)] motion-safe:before:animate-[radar-ping_900ms_ease-out]'
							: 'border-[color-mix(in_srgb,var(--accent)_35%,var(--line))]'
					]}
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
	@keyframes -global-radar-ping {
		from {
			opacity: 0.8;
		}
		to {
			opacity: 0;
			transform: scale(1.9);
		}
	}
	@keyframes -global-radar-name-in {
		from {
			opacity: 0;
			transform: translateY(5px);
		}
	}
	@keyframes -global-radar-signal-in {
		from {
			opacity: 0;
			transform: scale(0.3);
		}
	}
</style>
