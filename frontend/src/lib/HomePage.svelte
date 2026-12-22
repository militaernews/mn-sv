<script lang="ts">
	/** The start page: what MilitärNews is, the way to the right tool, and what is new. */
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconBook from '~icons/lucide/book-open';
	import IconFlask from '~icons/lucide/flask-conical';
	import IconLayoutGrid from '~icons/lucide/layout-grid';
	import IconScroll from '~icons/lucide/scroll-text';
	import CountUp from './CountUp.svelte';
	import JumpBackIn from './JumpBackIn.svelte';
	import ProjectCard from './ProjectCard.svelte';
	import SeoHead from './SeoHead.svelte';
	import SiteFooter from './SiteFooter.svelte';
	import TaskFinder from './TaskFinder.svelte';
	import ToolRadar from './ToolRadar.svelte';
	import { revealing } from './reveal.js';
	import { m } from './paraglide/messages.js';
	import { contentLang, localeState } from './locale.svelte.js';
	import { formatDate } from './date.js';
	import { prefs } from './prefs.svelte.js';
	import { PROJECTS } from './projects.js';
	import { featuredFirst } from './toolGroups.js';
	import { whatsNew } from './whatsNew.svelte.js';

	let {
		docCount,
		releases
	}: {
		docCount: number;
		/** The changelog in figures, newest day first. */
		releases: readonly { date: string; added: number; fixed: number }[];
	} = $props();

	const lang = $derived(contentLang(localeState.value));
	const inTg = $derived(prefs.telegram);

	/** The three tools most people come for; the rest keeps its catalogue order. */
	const FEATURED = ['newsmix', 'viz', 'geo'];
	const ofKind = (kind: string) => PROJECTS.filter((project) => project.kind === kind);
	const { featured, rest } = featuredFirst(ofKind('tool'), FEATURED);
	const toolCount = featured.length + rest.length;
	const bots = ofKind('bot');
	const games = ofKind('game');

	/** The tool the task search is at; the radar points there. */
	let focus = $state<string | null>(null);

	const stats = $derived([
		{ value: toolCount, label: m.navTools(), href: '/tools?group=site' },
		{ value: bots.length, label: m.uiBotsTitle(), href: '/tools?group=bots' },
		{ value: games.length, label: m.homeGamesTitle(), href: '/tools?group=games' },
		{ value: docCount, label: m.navDocs(), href: '/docs' }
	]);

	/** The days since the last visit, or just the newest one for a first visit. */
	const update = $derived.by(() => {
		const since = whatsNew.fresh ? whatsNew.since : null;
		const days = since ? releases.filter((day) => day.date > since) : releases.slice(0, 1);
		return {
			date: releases[0]?.date,
			added: days.reduce((sum, day) => sum + day.added, 0),
			fixed: days.reduce((sum, day) => sum + day.fixed, 0)
		};
	});
</script>

{#key localeState.value}
	<SeoHead title={m.uiTitle()} description={m.uiDescription()} path="/" />

	<main class="mx-auto w-full max-w-6xl min-w-0 px-4 sm:px-6 {inTg ? 'pb-8' : 'pb-16'}">
		<!-- 1. What MilitärNews is, and the way to the right tool. -->
		<header class={['intro', inTg && 'is-tight']}>
			<div class="hero-glow" aria-hidden="true"></div>
			<div class="intro-body">
				<p class="eyebrow" {@attach revealing({ y: 12 })}>{m.homeEyebrow()}</p>
				<h1
					{@attach revealing({ y: 24 })}
					class="mt-2 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-5xl"
				>
					{m.homeTitle()}
				</h1>
				<p
					{@attach revealing({ y: 20, delay: 80 })}
					class="mt-4 max-w-2xl text-base leading-relaxed text-[var(--muted)] sm:text-lg"
				>
					{m.homeLead()}
					<a href="/about" class="intro-about">
						{m.uiAboutCta()}
						<IconArrowRight class="size-4" aria-hidden="true" />
					</a>
				</p>
				<div class="mt-7" {@attach revealing({ y: 16, delay: 140 })}>
					<TaskFinder {lang} bind:focus />
				</div>
			</div>
			<div class="intro-radar" {@attach revealing({ y: 0, scale: 0.94, delay: 120 })}>
				<ToolRadar projects={PROJECTS} {lang} {focus} />
				<p class="radar-hint">{m.homeRadarHint()}</p>
			</div>
			<ul class="figures">
				{#each stats as stat (stat.href)}
					<li>
						<a href={stat.href}>
							<span class="stat-num"><CountUp value={stat.value} /></span>
							<span class="stat-label">{stat.label}</span>
						</a>
					</li>
				{/each}
			</ul>
		</header>

		<!-- 2. For people who have been here before. -->
		<JumpBackIn />

		<!-- 3. The tools we built over the years. -->
		<section id="tools" aria-labelledby="tools-title" class="scroll-mt-24">
			<div class="section-head" {@attach revealing({ y: 16 })}>
				<h2 id="tools-title">{m.homeToolsTitle()}</h2>
				<p class="max-w-2xl">{m.homeToolsIntro()}</p>
			</div>
			<ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{#each featured as project, i (project.id)}
					<li {@attach revealing({ y: 24, delay: i * 70, scale: 0.985 })}>
						<ProjectCard {project} {lang} />
					</li>
				{/each}
				{#each rest as project, i (project.id)}
					<li {@attach revealing({ y: 20, delay: i * 50 })}>
						<ProjectCard {project} {lang} variant="row" />
					</li>
				{/each}
				<li {@attach revealing({ y: 20, delay: rest.length * 50 })}>
					<a href="/tools" class="all-tile group">
						<IconLayoutGrid class="size-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
						<span class="min-w-0 flex-1">
							<span class="block font-bold text-[var(--strong)]"
								>{m.uiAllTools({ count: String(toolCount + bots.length + games.length) })}</span
							>
							<span class="block truncate text-sm text-[var(--muted)]">{m.toolsLead()}</span>
						</span>
						<IconArrowRight class="all-arrow" aria-hidden="true" />
					</a>
				</li>
			</ul>
		</section>

		<!-- 4. The bots, and beside them the games: the creative side. -->
		<div class="pair">
			<section aria-labelledby="bots-title">
				<div class="section-head" {@attach revealing({ y: 16 })}>
					<h2 id="bots-title">{m.uiBotsTitle()}</h2>
					<p class="max-w-2xl">{m.homeBotsText()}</p>
				</div>
				<ul class="grid grid-cols-1 gap-3 sm:grid-cols-2">
					{#each bots as project, i (project.id)}
						<li {@attach revealing({ y: 20, delay: i * 80 })}>
							<ProjectCard {project} {lang} />
						</li>
					{/each}
				</ul>
			</section>
			<section aria-labelledby="games-title">
				<div class="section-head" {@attach revealing({ y: 16, delay: 60 })}>
					<h2 id="games-title">{m.homeGamesTitle()}</h2>
					<p>{m.homeGamesText()}</p>
				</div>
				<ul class="grid grid-cols-1 gap-3">
					{#each games as project, i (project.id)}
						<li {@attach revealing({ y: 20, delay: 120 + i * 80 })}>
							<ProjectCard {project} {lang} />
						</li>
					{/each}
				</ul>
			</section>
		</div>

		<!-- 5. What is new, and where to read on. -->
		<ul class="further">
			<li {@attach revealing({ y: 20 })}>
				<a href="/changelog" class={['further-card', whatsNew.fresh && 'is-fresh']}>
					<IconScroll class="size-6 text-[var(--accent)]" aria-hidden="true" />
					<strong>
						{whatsNew.fresh
							? m.homeUpdateSince()
							: m.homeUpdateTitle({ date: formatDate(update.date) })}
					</strong>
					<span class="flex flex-wrap gap-1.5">
						{#if update.added}
							<span class="tag is-new">{m.homeUpdateNew({ count: update.added })}</span>
						{/if}
						{#if update.fixed}
							<span class="tag">{m.homeUpdateFixed({ count: update.fixed })}</span>
						{/if}
					</span>
					<span class="further-go">
						{m.homeUpdateCta()}
						<IconArrowRight class="size-4" aria-hidden="true" />
					</span>
				</a>
			</li>
			<li {@attach revealing({ y: 20, delay: 70 })}>
				<a href="/research" class="further-card">
					<IconFlask class="size-6 text-[var(--accent)]" aria-hidden="true" />
					<strong>{m.navResearch()}</strong>
					<span class="further-text">{m.researchText()}</span>
					<span class="further-go" aria-hidden="true"><IconArrowRight class="size-4" /></span>
				</a>
			</li>
			<li {@attach revealing({ y: 20, delay: 140 })}>
				<a href="/docs" class="further-card">
					<IconBook class="size-6 text-[var(--accent)]" aria-hidden="true" />
					<strong>{m.navDocs()}</strong>
					<span class="further-text">{m.docsDescription()}</span>
					<span class="further-go" aria-hidden="true"><IconArrowRight class="size-4" /></span>
				</a>
			</li>
		</ul>

		<SiteFooter />
	</main>
{/key}

<style>
	.intro {
		position: relative;
		display: grid;
		gap: 2rem 3rem;
		align-items: center;
		padding-block: 2.25rem 2.5rem;
	}
	.intro.is-tight {
		padding-block: 1.25rem 2rem;
	}
	.hero-glow {
		position: absolute;
		inset: -4% 0 auto auto;
		width: min(42rem, 100%);
		height: min(34rem, 80vw);
		background: radial-gradient(
			ellipse at 55% 45%,
			color-mix(in srgb, var(--accent) 16%, transparent),
			transparent 68%
		);
		pointer-events: none;
	}
	.intro-body,
	.intro-radar {
		position: relative;
		min-width: 0;
	}
	.intro-about {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		font-weight: 700;
		color: var(--accent);
		text-decoration: underline;
		text-decoration-color: color-mix(in srgb, var(--accent) 35%, transparent);
		text-underline-offset: 0.25em;
	}
	.intro-about:hover {
		text-decoration-color: currentColor;
	}
	.eyebrow {
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--accent);
	}
	.radar-hint {
		display: none;
		margin-top: 0.9rem;
		text-align: center;
		font-size: 0.8rem;
		color: var(--muted);
	}
	/* Touch has no pointing, so the hint would only confuse there. */
	@media (hover: hover) {
		.radar-hint {
			display: block;
		}
	}
	.figures {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: color-mix(in srgb, var(--card) 70%, transparent);
	}
	.figures li + li {
		border-left: 1px solid var(--line);
	}
	.figures a {
		display: grid;
		gap: 0.3rem;
		border-radius: 1.2rem;
		padding: 0.9rem 0.75rem;
		text-align: center;
		transition: background-color 150ms ease;
	}
	.figures a:hover {
		background: var(--accent-soft);
	}
	.stat-num {
		font-size: clamp(1.4rem, 4vw, 1.9rem);
		font-weight: 900;
		line-height: 1;
		letter-spacing: -0.02em;
		color: var(--strong);
		font-variant-numeric: tabular-nums;
	}
	.stat-label {
		overflow: hidden;
		text-overflow: ellipsis;
		font-size: 0.78rem;
		font-weight: 600;
		line-height: 1.25;
		color: var(--muted);
	}
	@media (width >= 60rem) {
		.intro {
			grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
			padding-block: 3rem 3rem;
		}
		.figures {
			grid-column: 1 / -1;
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
	/* Headings and cards of the two sections share their rows, so the cards line up. */
	.pair {
		display: grid;
		gap: 3rem 0.75rem;
		margin-top: 3rem;
	}
	@media (width >= 64rem) {
		.pair {
			grid-template-columns: 2fr 1fr;
			grid-template-rows: auto 1fr;
			row-gap: 0;
			margin-top: 4rem;
		}
		.pair section {
			display: grid;
			grid-row: span 2;
			grid-template-rows: subgrid;
		}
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
	.further {
		display: grid;
		gap: 0.75rem;
		margin-top: 3rem;
	}
	@media (width >= 48rem) {
		.further {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			margin-top: 4rem;
		}
	}
	.further-card {
		display: flex;
		height: 100%;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.55rem;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: linear-gradient(
			160deg,
			color-mix(in srgb, var(--accent) 9%, var(--card)),
			var(--card) 55%
		);
		padding: 1.25rem;
		transition:
			border-color 150ms ease,
			transform 150ms ease,
			box-shadow 150ms ease;
	}
	.further-card:hover,
	.further-card:focus-visible {
		border-color: color-mix(in srgb, var(--accent) 60%, transparent);
		box-shadow: 0 12px 36px #0002;
		transform: translateY(-2px);
	}
	.further-card.is-fresh {
		border-color: var(--accent);
	}
	.further-card strong {
		font-size: 1.05rem;
		font-weight: 800;
		letter-spacing: -0.01em;
		color: var(--strong);
	}
	.further-text {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.further-go {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		margin-top: auto;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent);
	}
	.further-go :global(svg) {
		transition: transform 150ms ease;
	}
	.further-card:hover .further-go :global(svg) {
		transform: translateX(3px);
	}
	.tag {
		border-radius: 999px;
		background: var(--bg-2);
		padding: 0.15rem 0.65rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--ink);
	}
	.tag.is-new {
		background: var(--accent-soft);
		color: var(--accent);
	}
	@media (prefers-reduced-motion: reduce) {
		.all-tile,
		.all-tile :global(.all-arrow),
		.further-card,
		.further-go :global(svg) {
			transition: none;
		}
		.all-tile:hover,
		.further-card:hover {
			transform: none;
		}
	}
</style>
