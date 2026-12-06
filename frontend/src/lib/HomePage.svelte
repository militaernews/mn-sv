<script lang="ts">
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconBook from '~icons/lucide/book-open';
	import IconLayoutGrid from '~icons/lucide/layout-grid';
	import IconShuffle from '~icons/lucide/shuffle';
	import IconX from '~icons/lucide/x';
	import ProjectCard from './ProjectCard.svelte';
	import SeoHead from './SeoHead.svelte';
	import SiteFooter from './SiteFooter.svelte';
	import { reveal } from './reveal.js';
	import { tilt } from './tilt.js';
	import { magnetic } from './magnetic.js';
	import { countup } from './countup.js';
	import { m } from './paraglide/messages.js';
	import { localeState } from './locale.svelte.js';
	import { prefs } from './prefs.svelte.js';
	import { PROJECTS } from './projects.js';
	import { DOCS } from './docs.js';
	import { featuredFirst } from './toolGroups.js';
	import { CHANGELOG } from './changelog.js';
	import { formatDate } from './date.js';
	import { recentTools } from './recent.svelte.js';
	import { favorites } from './favorites.svelte.js';
	import { openHref } from './navigate.js';
	import { onMount } from 'svelte';
	import { flip } from 'svelte/animate';

	const lang = $derived(localeState.value);
	const inTg = $derived(prefs.telegram);

	/** The three tools most people come for; everything else is one click away on /tools. */
	const FEATURED = ['newsmix', 'viz', 'geo'];
	const MORE_SHOWN = 5;
	const listed = PROJECTS.filter((project) => project.kind !== 'guide');
	const { featured, rest } = featuredFirst(listed, FEATURED);
	let showAllMore = $state(false);
	const more = $derived(showAllMore ? rest : rest.slice(0, MORE_SHOWN));
	const latest = CHANGELOG[0];
	const latestItems = latest?.changes.slice(0, 3) ?? [];
	const botCount = PROJECTS.filter((p) => p.kind === 'bot').length;
	const docCount = DOCS.length;
	onMount(() => {
		recentTools.ensureLoaded();
		favorites.ensureLoaded();
	});
	const recentProjects = $derived(
		recentTools.ids
			.map((id) => PROJECTS.find((p) => p.id === id))
			.filter((p): p is (typeof PROJECTS)[number] => !!p)
			.slice(0, 4)
	);
	const favoriteProjects = $derived(
		favorites.ids
			.map((id) => PROJECTS.find((p) => p.id === id))
			.filter((p): p is (typeof PROJECTS)[number] => !!p)
			.slice(0, 4)
	);
	/** Rows glide down when the "show more" list expands. */
	const flipOptions = () =>
		typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
			? { duration: 0 }
			: { duration: 240, easing: (t: number) => 1 - Math.pow(1 - t, 3) };
</script>

{#key localeState.value}
	<SeoHead title={m.uiTitle()} description={m.uiDescription()} path="/" />

	<main class="mx-auto w-full max-w-6xl min-w-0 px-4 sm:px-6 {inTg ? 'pb-8' : 'pb-16'}">
		<header class="intro {inTg ? 'py-6' : 'py-10 sm:py-16'}">
			<div class="hero-glow" aria-hidden="true"></div>
			<svg class="radar" viewBox="0 0 400 400" aria-hidden="true">
				{#each [60, 110, 160, 196] as r (r)}
					<circle cx="200" cy="200" {r} />
				{/each}
				<path class="sweep" d="M200 200 L200 4 A196 196 0 0 1 339 61 Z" />
				<circle cx="200" cy="200" r="5" class="radar-dot" />
				<g class="blips">
					<circle cx="278" cy="122" r="3.5" class="blip" style="--d: 0s" />
					<circle cx="278" cy="122" r="3.5" class="blip-ring" style="--d: 0s" />
					<circle cx="86" cy="132" r="3" class="blip" style="--d: 2.2s" />
					<circle cx="86" cy="132" r="3" class="blip-ring" style="--d: 2.2s" />
					<circle cx="238" cy="318" r="3" class="blip" style="--d: 4.6s" />
					<circle cx="238" cy="318" r="3" class="blip-ring" style="--d: 4.6s" />
				</g>
			</svg>
			<div class="relative max-w-2xl">
				<h1
					use:reveal={{ y: 24, delay: 0 }}
					class="text-3xl font-extrabold tracking-tight text-[var(--strong)] {inTg
						? 'sm:text-4xl'
						: 'sm:text-5xl'}"
				>
					{m.uiTitle()}
				</h1>
				<p
					use:reveal={{ y: 20, delay: 80 }}
					class="mt-4 text-base leading-relaxed text-[var(--muted)] sm:text-lg"
				>
					{m.uiLead()}
				</p>
				<div use:reveal={{ y: 16, delay: 160 }} class="mt-6 flex flex-wrap gap-3">
					<a href="/tools" class="cta" use:magnetic={{ strength: 5 }}>
						{m.uiAllTools({ count: String(listed.length) })}
						<IconArrowRight class="size-4" aria-hidden="true" />
					</a>
					<a href="/about" class="cta-quiet" use:magnetic={{ strength: 4 }}>
						<IconBook class="size-4" aria-hidden="true" />
						{m.uiAboutCta()}
					</a>
					<button
						type="button"
						class="cta-quiet"
						use:magnetic={{ strength: 4 }}
						onclick={() => {
							const pick = listed[Math.floor(Math.random() * listed.length)];
							if (pick) void openHref(pick.href);
						}}
					>
						<IconShuffle class="size-4" aria-hidden="true" />
						{m.toolsRandom()}
					</button>
				</div>
				<div class="mt-8 grid max-w-md grid-cols-3 gap-4" use:reveal={{ y: 14, delay: 220 }}>
					<div>
						<p class="stat-num" use:countup={{ value: listed.length }}>0</p>
						<p class="stat-label">{m.navTools()}</p>
					</div>
					<div>
						<p class="stat-num" use:countup={{ value: botCount }}>0</p>
						<p class="stat-label">{m.uiBotsTitle()}</p>
					</div>
					<div>
						<p class="stat-num" use:countup={{ value: docCount }}>0</p>
						<p class="stat-label">{m.navDocs()}</p>
					</div>
				</div>
			</div>
		</header>

		{#if latest}
			<a href="/changelog" class="whats-new group" use:reveal={{ y: 16, delay: 40 }}>
				<div class="min-w-0 flex-1">
					<p
						class="flex items-center gap-2 text-xs font-bold tracking-widest text-[var(--accent)] uppercase"
					>
						<span class="pulse-dot" aria-hidden="true"></span>
						{m.whatsNew()}
						<span class="font-semibold tracking-normal text-[var(--muted)] normal-case"
							>{formatDate(latest.date)}</span
						>
					</p>
					<ul class="mt-2 space-y-1.5">
						{#each latestItems as item, i (item.text)}
							<li
								class="flex items-start gap-2 text-sm text-[var(--muted)]"
								style:animation-delay="{i * 60}ms"
							>
								<span
									class="mt-1.5 size-1.5 shrink-0 rounded-full bg-[var(--accent)]/70"
									aria-hidden="true"
								></span>
								<span class="min-w-0">{item.text}</span>
							</li>
						{/each}
					</ul>
				</div>
				<span class="whats-new-link self-center">
					{m.whatsNewAll()}
					<IconArrowRight
						class="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
						aria-hidden="true"
					/>
				</span>
			</a>
		{/if}

		{#if favoriteProjects.length > 0}
			<section aria-labelledby="favorites-title" class="mt-10 scroll-mt-24">
				<div class="section-head" use:reveal={{ y: 16 }}>
					<h2 id="favorites-title">{m.toolsFavorites()}</h2>
					<p>{m.homeFavoritesText()}</p>
				</div>
				<ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
					{#each favoriteProjects as project, i (project.id)}
						<li use:reveal={{ y: 20, delay: i * 70, scale: 0.985 }}>
							<ProjectCard {project} {lang} />
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if recentProjects.length > 0}
			<section aria-labelledby="recent-title" class="mt-10 scroll-mt-24">
				<div
					class="section-head flex flex-wrap items-end justify-between gap-3"
					use:reveal={{ y: 16 }}
				>
					<div>
						<h2 id="recent-title">{m.homeRecentTitle()}</h2>
						<p>{m.homeRecentText()}</p>
					</div>
					<button
						type="button"
						class="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--card)] px-3 py-1.5 text-xs font-semibold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
						onclick={() => recentTools.clear()}
					>
						<IconX class="size-3.5" aria-hidden="true" />
						{m.homeRecentClear()}
					</button>
				</div>
				<ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
					{#each recentProjects as project, i (project.id)}
						<li use:reveal={{ y: 20, delay: i * 70, scale: 0.985 }}>
							<ProjectCard {project} {lang} />
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		<section id="tools" aria-labelledby="tools-title" class="scroll-mt-24">
			<div class="section-head" use:reveal={{ y: 16 }}>
				<h2 id="tools-title">{m.uiFeaturedTitle()}</h2>
				<p>{m.uiFeaturedText()}</p>
			</div>
			<ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{#each featured as project, i (project.id)}
					<li use:reveal={{ y: 24, delay: i * 90, scale: 0.985 }}>
						<ProjectCard {project} {lang} />
					</li>
				{/each}
			</ul>
		</section>

		<section aria-labelledby="more-title" class="mt-12 sm:mt-16">
			<div
				class="section-head flex flex-wrap items-end justify-between gap-x-4 gap-y-1"
				use:reveal={{ y: 16 }}
			>
				<div>
					<h2 id="more-title">{m.uiMoreToolsTitle()}</h2>
					<p>{m.uiMoreToolsText()}</p>
				</div>
				<div class="flex flex-wrap items-center gap-3">
					{#if rest.length > MORE_SHOWN}
						<button type="button" class="all-link" onclick={() => (showAllMore = !showAllMore)}>
							{showAllMore ? m.showLess() : m.uiShowMore()}
						</button>
					{/if}
					<a href="/tools" class="all-link">
						{m.uiAllTools({ count: String(listed.length) })}
						<IconArrowRight class="size-4" aria-hidden="true" />
					</a>
				</div>
			</div>
			<ul class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
				{#each more as project, i (project.id)}
					<li animate:flip={flipOptions()} use:reveal={{ y: 18, delay: i * 55 }}>
						<ProjectCard {project} {lang} variant="row" />
					</li>
				{/each}
				<li use:reveal={{ y: 18, delay: more.length * 55 }}>
					<a href="/tools" class="all-tile group" use:tilt={{ max: 4, scale: 1.01 }}>
						<IconLayoutGrid class="size-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
						<span class="min-w-0 flex-1">
							<span class="block font-bold text-[var(--strong)]">
								{m.uiAllTools({ count: String(listed.length) })}
							</span>
							<span class="block truncate text-sm text-[var(--muted)]">{m.toolsLead()}</span>
						</span>
						<IconArrowRight class="all-arrow" aria-hidden="true" />
					</a>
				</li>
			</ul>
		</section>

		<section
			aria-labelledby="about-title"
			use:reveal={{ y: 20 }}
			class="about-cta mt-12 flex flex-col items-start gap-4 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 sm:mt-16 sm:flex-row sm:items-center sm:p-8"
		>
			<div class="flex-1">
				<h2 id="about-title" class="text-xl font-extrabold text-[var(--strong)]">
					{m.uiAboutTitle()}
				</h2>
				<p class="mt-1 text-[var(--muted)]">{m.uiAboutText()}</p>
			</div>
			<a href="/about" class="cta" use:magnetic={{ strength: 5 }}>
				{m.uiAboutCta()}
				<IconArrowRight class="size-4" aria-hidden="true" />
			</a>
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
		right: 0;
		top: 50%;
		width: min(20rem, 70vw);
		transform: translateY(-50%);
		pointer-events: none;
		opacity: 0.55;
	}
	.radar circle {
		fill: none;
		stroke: var(--ring);
		stroke-width: 1.5;
	}
	.radar .sweep {
		fill: var(--ring);
		transform-origin: 200px 200px;
		animation: sweep 8s linear infinite;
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
			transform-origin: 200px 200px;
			transform: scale(1);
		}
		50% {
			opacity: 1;
			transform-origin: 200px 200px;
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
	@media (max-width: 640px) {
		.radar {
			opacity: 0.25;
			right: -6rem;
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
	.all-link {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		min-height: 2.75rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent);
	}
	.all-link:hover {
		text-decoration: underline;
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
	.all-tile::before {
		content: '';
		position: absolute;
		inset: 0;
		background: radial-gradient(
			360px circle at var(--px, 50%) var(--py, 50%),
			color-mix(in srgb, var(--accent) 14%, transparent),
			transparent 60%
		);
		opacity: 0;
		transition: opacity 180ms ease;
		pointer-events: none;
	}
	.all-tile:hover::before,
	.all-tile:focus-visible::before,
	.all-tile:global([data-tilt])::before {
		opacity: 1;
	}
	.all-tile:not(:global([data-tilt])):hover,
	.all-tile:not(:global([data-tilt])):focus-visible {
		border-style: solid;
		border-color: var(--accent);
		transform: translateY(-2px);
	}
	.all-tile:global([data-tilt]) {
		border-style: solid;
		border-color: var(--accent);
		box-shadow: 0 12px 32px color-mix(in srgb, var(--accent) 12%, transparent);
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
	.cta,
	.cta-quiet {
		position: relative;
		overflow: hidden;
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		border-radius: 999px;
		padding: 0.625rem 1.125rem;
		font-size: 0.875rem;
		font-weight: 700;
		transition:
			filter 150ms ease,
			border-color 150ms ease,
			color 150ms ease,
			box-shadow 200ms ease;
	}
	.cta {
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
	.cta-quiet {
		border: 1px solid var(--line);
		background: var(--card);
		color: var(--strong);
	}
	.cta-quiet:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.about-cta {
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease;
	}
	.about-cta:hover {
		border-color: color-mix(in srgb, var(--accent) 45%, var(--line));
		box-shadow: 0 8px 30px color-mix(in srgb, var(--accent) 10%, transparent);
	}
	.whats-new {
		display: flex;
		align-items: center;
		gap: 1rem;
		margin-top: 1.25rem;
		padding: 0.9rem 1rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: color-mix(in srgb, var(--card) 85%, transparent);
		text-decoration: none;
		transition:
			border-color 180ms ease,
			transform 180ms ease,
			box-shadow 180ms ease;
	}
	.whats-new:hover {
		border-color: color-mix(in srgb, var(--accent) 35%, var(--line));
		transform: translateY(-1px);
		box-shadow: 0 8px 24px color-mix(in srgb, var(--bg) 30%, transparent);
	}
	.whats-new-link {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		flex-shrink: 0;
		font-size: 0.8125rem;
		font-weight: 700;
		color: var(--accent);
	}
	.pulse-dot {
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 999px;
		background: var(--accent);
		box-shadow: 0 0 0 0 color-mix(in srgb, var(--accent) 45%, transparent);
		animation: pulse-dot 2s ease-out infinite;
		flex-shrink: 0;
	}
	@keyframes pulse-dot {
		0% {
			box-shadow: 0 0 0 0 color-mix(in srgb, var(--accent) 45%, transparent);
		}
		70% {
			box-shadow: 0 0 0 7px transparent;
		}
		100% {
			box-shadow: 0 0 0 0 transparent;
		}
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
		.blip-ring,
		.pulse-dot {
			animation: none;
		}
		.blip,
		.blip-ring {
			opacity: 0;
		}
		.all-tile,
		.all-tile::before,
		.all-tile :global(.all-arrow),
		.about-cta,
		.cta,
		.cta-quiet,
		.cta::after,
		.whats-new {
			transition: none;
		}
		.whats-new:hover {
			transform: none;
		}
		.cta:hover::after {
			transform: translateX(-120%);
		}
		.all-tile:hover {
			transform: none;
		}
	}
</style>
