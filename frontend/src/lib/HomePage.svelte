<script lang="ts">
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconLayoutGrid from '~icons/lucide/layout-grid';
	import ProjectCard from './ProjectCard.svelte';
	import SeoHead from './SeoHead.svelte';
	import SiteFooter from './SiteFooter.svelte';
	import { reveal } from './reveal.js';
	import { magnetic } from './magnetic.js';
	import { countup } from './countup.js';
	import { pauseOffscreen } from './offscreen.js';
	import { m } from './paraglide/messages.js';
	import { contentLang, localeState } from './locale.svelte.js';
	import { prefs } from './prefs.svelte.js';
	import { PROJECTS } from './projects.js';
	import { featuredFirst } from './toolGroups.js';
	import { page } from '$app/state';

	const lang = $derived(contentLang(localeState.value));
	const inTg = $derived(prefs.telegram);

	/** The three tools most people come for; the rest keeps its catalogue order. */
	const FEATURED = ['newsmix', 'viz', 'geo'];
	const ofKind = (kind: string) => PROJECTS.filter((project) => project.kind === kind);
	const tools = featuredFirst(ofKind('tool'), FEATURED).featured.concat(
		featuredFirst(ofKind('tool'), FEATURED).rest
	);
	const bots = ofKind('bot');
	const games = ofKind('game');
	const docCount = $derived(page.data.docCount ?? 0);

	const stats = $derived([
		{ value: tools.length, label: m.navTools() },
		{ value: bots.length, label: m.uiBotsTitle() },
		{ value: games.length, label: m.homeGamesTitle() },
		{ value: docCount, label: m.navDocs() }
	]);
</script>

{#key localeState.value}
	<SeoHead title={m.uiTitle()} description={m.uiDescription()} path="/" />

	<main class="mx-auto w-full max-w-6xl min-w-0 px-4 sm:px-6 {inTg ? 'pb-8' : 'pb-16'}">
		<!-- 1. The showcase: what MilitärNews is, and the way to the about page. -->
		<header class="intro {inTg ? 'py-6' : 'py-10 sm:py-14'}">
			<div class="hero-glow" aria-hidden="true"></div>
			<svg
				use:pauseOffscreen
				class="radar"
				viewBox="0 0 800 800"
				preserveAspectRatio="xMidYMid slice"
				aria-hidden="true"
			>
				<g class="grid">
					{#each [100, 200, 300, 396] as r (r)}
						<circle cx="400" cy="400" {r} />
					{/each}
					<line x1="4" y1="400" x2="796" y2="400" />
					<line x1="400" y1="4" x2="400" y2="796" />
					{#each [45, 135] as angle (angle)}
						<line x1="400" y1="4" x2="400" y2="796" transform="rotate({angle} 400 400)" />
					{/each}
					{#each Array(36) as _, i (i)}
						<line
							x1="400"
							y1="10"
							x2="400"
							y2={i % 3 === 0 ? 28 : 18}
							transform="rotate({i * 10} 400 400)"
						/>
					{/each}
				</g>
				<g class="sweep">
					<path class="beam-outer" d="M400 400 L202 57 A396 396 0 0 1 400 4 Z" />
					<path class="beam-inner" d="M400 400 L304 16 A396 396 0 0 1 400 4 Z" />
					<line class="beam-edge" x1="400" y1="400" x2="400" y2="4" />
				</g>
				<circle cx="400" cy="400" r="5" class="radar-dot" />
				<g class="blips">
					<circle cx="556" cy="244" r="4" class="blip" style="--d: 0s" />
					<circle cx="556" cy="244" r="4" class="blip-ring" style="--d: 0s" />
					<circle cx="172" cy="264" r="3.5" class="blip" style="--d: 2.2s" />
					<circle cx="172" cy="264" r="3.5" class="blip-ring" style="--d: 2.2s" />
					<circle cx="476" cy="636" r="3.5" class="blip" style="--d: 4.6s" />
					<circle cx="476" cy="636" r="3.5" class="blip-ring" style="--d: 4.6s" />
					<circle cx="300" cy="520" r="3" class="blip" style="--d: 1.4s" />
					<circle cx="300" cy="520" r="3" class="blip-ring" style="--d: 1.4s" />
					<circle cx="620" cy="470" r="3" class="blip" style="--d: 3.4s" />
					<circle cx="620" cy="470" r="3" class="blip-ring" style="--d: 3.4s" />
				</g>
			</svg>
			<div class="intro-body">
				<p class="eyebrow" use:reveal={{ y: 12 }}>{m.homeEyebrow()}</p>
				<h1
					use:reveal={{ y: 24, delay: 0 }}
					class="mt-2 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-5xl"
				>
					{m.homeTitle()}
				</h1>
				<p
					use:reveal={{ y: 20, delay: 80 }}
					class="mt-4 max-w-2xl text-base leading-relaxed text-[var(--muted)] sm:text-lg"
				>
					{m.homeLead()}
				</p>
				<div use:reveal={{ y: 16, delay: 160 }} class="mt-6 flex flex-wrap gap-3">
					<a href="/about" class="cta" use:magnetic={{ strength: 5 }}>
						{m.uiAboutCta()}
						<IconArrowRight class="size-4 shrink-0" aria-hidden="true" />
					</a>
				</div>
				<dl
					class="mt-8 grid max-w-lg grid-cols-2 gap-4 sm:grid-cols-4"
					use:reveal={{ y: 14, delay: 220 }}
				>
					{#each stats as stat (stat.label)}
						<div class="min-w-0">
							<dd class="stat-num" use:countup={{ value: stat.value }}>{stat.value}</dd>
							<dt class="stat-label truncate">{stat.label}</dt>
						</div>
					{/each}
				</dl>
			</div>
		</header>

		<!-- 2. The tools we built over the years. -->
		<section id="tools" aria-labelledby="tools-title" class="scroll-mt-24">
			<div class="section-head" use:reveal={{ y: 16 }}>
				<h2 id="tools-title">{m.homeToolsTitle()}</h2>
				<p class="max-w-2xl">{m.homeToolsIntro()}</p>
			</div>
			<ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{#each tools as project, i (project.id)}
					<li use:reveal={{ y: 24, delay: i * 70, scale: 0.985 }}>
						<ProjectCard {project} {lang} />
					</li>
				{/each}
				<li use:reveal={{ y: 24, delay: tools.length * 70 }}>
					<a href="/tools" class="all-tile group">
						<IconLayoutGrid class="size-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
						<span class="min-w-0 flex-1">
							<span class="block font-bold text-[var(--strong)]"
								>{m.uiAllTools({ count: String(tools.length + bots.length + games.length) })}</span
							>
							<span class="block truncate text-sm text-[var(--muted)]">{m.toolsLead()}</span>
						</span>
						<IconArrowRight class="all-arrow" aria-hidden="true" />
					</a>
				</li>
			</ul>
		</section>

		<!-- 3. The bots. -->
		<section aria-labelledby="bots-title" class="mt-12 sm:mt-16">
			<div class="section-head" use:reveal={{ y: 16 }}>
				<h2 id="bots-title">{m.uiBotsTitle()}</h2>
				<p class="max-w-2xl">{m.homeBotsText()}</p>
			</div>
			<ul class="grid grid-cols-1 gap-3 sm:grid-cols-2">
				{#each bots as project, i (project.id)}
					<li use:reveal={{ y: 20, delay: i * 80 }}>
						<ProjectCard {project} {lang} />
					</li>
				{/each}
			</ul>
		</section>

		<!-- 4. Games: the creative side. -->
		<section aria-labelledby="games-title" class="mt-12 sm:mt-16">
			<div class="section-head" use:reveal={{ y: 16 }}>
				<h2 id="games-title">{m.homeGamesTitle()}</h2>
				<p class="max-w-2xl">{m.homeGamesText()}</p>
			</div>
			<ul class="grid grid-cols-1 gap-3 sm:grid-cols-2">
				{#each games as project, i (project.id)}
					<li use:reveal={{ y: 20, delay: i * 80 }}>
						<ProjectCard {project} {lang} />
					</li>
				{/each}
			</ul>
		</section>

		<SiteFooter />
	</main>
{/key}

<style>
	.intro {
		position: relative;
		overflow: clip;
	}
	.hero-glow {
		position: absolute;
		inset: -20% -10% auto auto;
		width: min(38rem, 80vw);
		height: min(28rem, 60vw);
		background: radial-gradient(
			ellipse at 60% 40%,
			color-mix(in srgb, var(--accent) 18%, transparent),
			transparent 68%
		);
		pointer-events: none;
		filter: blur(2px);
	}
	.radar {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
		opacity: 0.55;
	}
	.radar .grid circle,
	.radar .grid line {
		fill: none;
		stroke: var(--ring);
		stroke-width: 1.5;
	}
	.radar .grid line {
		stroke-width: 1;
	}
	.radar .sweep {
		transform-origin: 400px 400px;
		animation: sweep 8s linear infinite;
	}
	.beam-outer {
		fill: var(--accent);
		opacity: 0.05;
	}
	.beam-inner {
		fill: var(--accent);
		opacity: 0.08;
	}
	.beam-edge {
		stroke: var(--accent);
		stroke-width: 2;
		opacity: 0.35;
	}
	.radar-dot {
		fill: var(--accent);
		stroke: none;
		opacity: 0.9;
		filter: drop-shadow(0 0 6px color-mix(in srgb, var(--accent) 80%, transparent));
		animation: radar-pulse 2.4s ease-in-out infinite;
	}
	@keyframes sweep {
		to {
			transform: rotate(360deg);
		}
	}
	@keyframes radar-pulse {
		0%,
		100% {
			opacity: 0.55;
			transform-origin: 400px 400px;
			transform: scale(1);
		}
		50% {
			opacity: 1;
			transform-origin: 400px 400px;
			transform: scale(1.6);
		}
	}
	.blip {
		fill: var(--accent);
		opacity: 0;
		animation: blip-appear 6.5s ease-out infinite;
		animation-delay: var(--d, 0s);
	}
	.blip-ring {
		fill: none;
		stroke: var(--accent);
		stroke-width: 1.5;
		opacity: 0;
		transform-box: fill-box;
		transform-origin: center;
		animation: blip-ring 6.5s ease-out infinite;
		animation-delay: var(--d, 0s);
	}
	@keyframes blip-appear {
		0%,
		8% {
			opacity: 0;
		}
		14%,
		45% {
			opacity: 0.9;
		}
		70%,
		100% {
			opacity: 0;
		}
	}
	@keyframes blip-ring {
		0%,
		8% {
			opacity: 0;
			transform: scale(0.5);
		}
		14% {
			opacity: 0.7;
			transform: scale(1);
		}
		55% {
			opacity: 0;
			transform: scale(3.2);
		}
		100% {
			opacity: 0;
			transform: scale(3.2);
		}
	}
	/* The text column stays clear of the decorative radar and never overflows. */
	.intro-body {
		position: relative;
		max-width: 42rem;
		min-width: 0;
	}
	.eyebrow {
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--accent);
	}
	@media (max-width: 640px) {
		.radar {
			opacity: 0.4;
		}
		.hero-glow {
			opacity: 0.7;
		}
	}
	.section-head {
		margin-bottom: 1rem;
	}
	.section-head h2 {
		font-size: 1.5rem;
		font-weight: 800;
		letter-spacing: -0.02em;
		color: var(--strong);
	}
	.section-head p {
		margin-top: 0.25rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.all-tile {
		position: relative;
		overflow: hidden;
		display: flex;
		height: 100%;
		align-items: center;
		gap: 0.75rem;
		border: 1px dashed color-mix(in srgb, var(--accent) 55%, var(--line));
		border-radius: 1rem;
		background: color-mix(in srgb, var(--accent) 6%, var(--card));
		padding: 0.75rem 1rem;
		transition:
			border-color 150ms ease,
			transform 150ms ease;
	}
	.all-tile:hover,
	.all-tile:focus-visible {
		border-style: solid;
		border-color: var(--accent);
		transform: translateY(-2px);
	}
	.all-tile :global(.all-arrow) {
		width: 1.125rem;
		height: 1.125rem;
		flex-shrink: 0;
		color: var(--accent);
		transition: transform 150ms ease;
	}
	.all-tile:hover :global(.all-arrow) {
		transform: translateX(2px);
	}
	.cta {
		position: relative;
		overflow: hidden;
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		border-radius: 999px;
		padding: 0.625rem 1.125rem;
		font-size: 0.875rem;
		font-weight: 700;
		/* The label never wraps or gets clipped by the pill's overflow. */
		white-space: nowrap;
		max-width: 100%;
		transition:
			filter 150ms ease,
			box-shadow 200ms ease;
		background: var(--accent);
		color: var(--accent-ink);
	}
	.cta::after {
		content: '';
		position: absolute;
		inset: 0;
		background: linear-gradient(
			105deg,
			transparent 35%,
			color-mix(in srgb, white 35%, transparent) 50%,
			transparent 65%
		);
		transform: translateX(-120%);
		transition: transform 500ms ease;
		pointer-events: none;
	}
	.cta:hover {
		filter: brightness(1.08);
		box-shadow: 0 4px 20px color-mix(in srgb, var(--accent) 30%, transparent);
	}
	.cta:hover::after {
		transform: translateX(120%);
	}
	.stat-num {
		font-size: clamp(1.5rem, 4vw, 2rem);
		font-weight: 900;
		line-height: 1;
		letter-spacing: -0.02em;
		color: var(--strong);
		font-variant-numeric: tabular-nums;
	}
	.stat-label {
		margin-top: 0.35rem;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--muted);
	}
	@media (prefers-reduced-motion: reduce) {
		.radar .sweep,
		.radar-dot,
		.blip,
		.blip-ring {
			animation: none;
		}
		.blip,
		.blip-ring {
			opacity: 0;
		}
		.all-tile,
		.all-tile :global(.all-arrow),
		.cta,
		.cta::after,
		.cta:hover::after {
			transition: none;
		}
	}
</style>
