<script lang="ts">
	/** The start page: what MilitärNews is, the way to the right tool, and what is new. */
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconBook from '~icons/lucide/book-open';
	import IconFlask from '~icons/lucide/flask-conical';
	import IconLayoutGrid from '~icons/lucide/layout-grid';
	import IconScroll from '~icons/lucide/scroll-text';
	import CountUp from './CountUp.svelte';
	import PageShell from './PageShell.svelte';
	import JumpBackIn from './JumpBackIn.svelte';
	import ProjectCard from './ProjectCard.svelte';
	import SeoHead from './SeoHead.svelte';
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

	<PageShell style={inTg ? 'padding-bottom: 2rem' : undefined}>
		<!-- 1. What MilitärNews is, and the way to the right tool. -->
		<header
			class={[
				'relative grid items-center gap-x-12 gap-y-8 min-[960px]:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]',
				inTg ? 'pt-5 pb-8' : 'pt-9 pb-10 min-[960px]:py-12'
			]}
		>
			<div
				class="pointer-events-none absolute -top-[4%] right-0 h-[min(34rem,80vw)] w-[min(42rem,100%)] bg-[radial-gradient(ellipse_at_55%_45%,color-mix(in_srgb,var(--accent)_16%,transparent),transparent_68%)]"
				aria-hidden="true"
			></div>
			<div class="relative min-w-0">
				<p
					class="text-xs font-bold tracking-[0.14em] text-accent uppercase"
					{@attach revealing({ y: 12 })}
				>
					{m.homeEyebrow()}
				</p>
				<h1
					{@attach revealing({ y: 24 })}
					class="mt-2 text-3xl font-extrabold tracking-tight text-strong sm:text-5xl"
				>
					{m.homeTitle()}
				</h1>
				<p
					{@attach revealing({ y: 20, delay: 80 })}
					class="mt-4 max-w-2xl text-base leading-relaxed text-muted sm:text-lg"
				>
					{m.homeLead()}
					<a
						href="/about"
						class="inline-flex items-center gap-1 font-bold text-accent underline decoration-[color-mix(in_srgb,var(--accent)_35%,transparent)] underline-offset-[0.25em] hover:decoration-current"
					>
						{m.uiAboutCta()}
						<IconArrowRight class="size-4" aria-hidden="true" />
					</a>
				</p>
				<div class="mt-7" {@attach revealing({ y: 16, delay: 140 })}>
					<TaskFinder {lang} bind:focus />
				</div>
			</div>
			<div class="relative min-w-0" {@attach revealing({ y: 0, scale: 0.94, delay: 120 })}>
				<ToolRadar projects={PROJECTS} {lang} {focus} />
				<p
					class="mt-[0.9rem] hidden text-center text-[0.8rem] text-muted [@media(hover:hover)]:block"
				>
					{m.homeRadarHint()}
				</p>
			</div>
			<ul
				class="grid grid-cols-[repeat(4,minmax(0,1fr))] rounded-[1.25rem] border border-line bg-[color-mix(in_srgb,var(--card)_70%,transparent)] [&>li+li]:border-l [&>li+li]:border-line min-[960px]:col-span-full"
			>
				{#each stats as stat (stat.href)}
					<li>
						<a
							href={stat.href}
							class="grid gap-[0.3rem] rounded-[1.2rem] px-3 py-[0.9rem] text-center transition-colors hover:bg-accent-soft"
						>
							<span
								class="text-[clamp(1.4rem,4vw,1.9rem)] leading-none font-black tracking-[-0.02em] text-strong tabular-nums"
								><CountUp value={stat.value} /></span
							>
							<span
								class="overflow-hidden text-ellipsis text-[0.78rem] leading-tight font-semibold text-muted"
								>{stat.label}</span
							>
						</a>
					</li>
				{/each}
			</ul>
		</header>

		<!-- 2. For people who have been here before. -->
		<JumpBackIn />

		<!-- 3. The tools we built over the years. -->
		<section id="tools" aria-labelledby="tools-title" class="scroll-mt-24">
			<div
				class="mb-4 block [&_h2]:text-2xl [&_h2]:font-extrabold [&_h2]:tracking-tight [&_h2]:text-strong [&_p]:mt-1 [&_p]:max-w-[42rem] [&_p]:text-sm [&_p]:text-muted"
				{@attach revealing({ y: 16 })}
			>
				<h2 id="tools-title">{m.homeToolsTitle()}</h2>
				<p>{m.homeToolsIntro()}</p>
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
					<a
						href="/tools"
						class="group relative flex h-full items-center gap-3 overflow-hidden rounded-2xl border border-dashed border-[color-mix(in_srgb,var(--accent)_55%,var(--line))] bg-[color-mix(in_srgb,var(--accent)_6%,var(--card))] px-4 py-3 transition-[border-color,translate] duration-150 hover:-translate-y-0.5 hover:border-solid hover:border-accent focus-visible:-translate-y-0.5 focus-visible:border-solid focus-visible:border-accent motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:focus-visible:translate-y-0"
					>
						<IconLayoutGrid class="size-5 shrink-0 text-accent" aria-hidden="true" />
						<span class="min-w-0 flex-1">
							<span class="block font-bold text-strong"
								>{m.uiAllTools({ count: String(toolCount + bots.length + games.length) })}</span
							>
							<span class="block truncate text-sm text-muted">{m.toolsLead()}</span>
						</span>
						<IconArrowRight
							class="size-[1.125rem] shrink-0 text-accent transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
							aria-hidden="true"
						/>
					</a>
				</li>
			</ul>
		</section>

		<!-- 4. The bots, and beside them the games: the creative side. -->
		<div
			class="mt-12 grid gap-x-3 gap-y-12 lg:mt-16 lg:grid-cols-[2fr_1fr] lg:grid-rows-[auto_1fr] lg:gap-y-0"
		>
			<section aria-labelledby="bots-title" class="lg:row-span-2 lg:grid lg:grid-rows-subgrid">
				<div
					class="mb-4 block [&_h2]:text-2xl [&_h2]:font-extrabold [&_h2]:tracking-tight [&_h2]:text-strong [&_p]:mt-1 [&_p]:max-w-[42rem] [&_p]:text-sm [&_p]:text-muted"
					{@attach revealing({ y: 16 })}
				>
					<h2 id="bots-title">{m.uiBotsTitle()}</h2>
					<p>{m.homeBotsText()}</p>
				</div>
				<ul class="grid grid-cols-1 gap-3 sm:grid-cols-2">
					{#each bots as project, i (project.id)}
						<li {@attach revealing({ y: 20, delay: i * 80 })}>
							<ProjectCard {project} {lang} />
						</li>
					{/each}
				</ul>
			</section>
			<section aria-labelledby="games-title" class="lg:row-span-2 lg:grid lg:grid-rows-subgrid">
				<div
					class="mb-4 block [&_h2]:text-2xl [&_h2]:font-extrabold [&_h2]:tracking-tight [&_h2]:text-strong [&_p]:mt-1 [&_p]:max-w-[42rem] [&_p]:text-sm [&_p]:text-muted"
					{@attach revealing({ y: 16, delay: 60 })}
				>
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
		<ul class="mt-12 grid gap-3 md:mt-16 md:grid-cols-3">
			<li {@attach revealing({ y: 20 })}>
				<a
					href="/changelog"
					class={[
						'group flex h-full flex-col items-start gap-[0.55rem] rounded-[1.25rem] border bg-[linear-gradient(160deg,color-mix(in_srgb,var(--accent)_9%,var(--card)),var(--card)_55%)] p-5 transition-[border-color,translate,box-shadow] duration-150 hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--accent)_60%,transparent)] hover:shadow-[0_12px_36px_#0002] focus-visible:-translate-y-0.5 focus-visible:border-[color-mix(in_srgb,var(--accent)_60%,transparent)] focus-visible:shadow-[0_12px_36px_#0002] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:focus-visible:translate-y-0',
						whatsNew.fresh ? 'border-accent' : 'border-line'
					]}
				>
					<IconScroll class="size-6 text-accent" aria-hidden="true" />
					<strong class="text-[1.05rem] font-extrabold tracking-[-0.01em] text-strong">
						{whatsNew.fresh
							? m.homeUpdateSince()
							: m.homeUpdateTitle({ date: formatDate(update.date) })}
					</strong>
					<span class="flex flex-wrap gap-1.5">
						{#if update.added}
							<span
								class="inline-flex items-center rounded-full bg-accent-soft px-2.5 py-0.5 text-[0.8125rem] font-bold text-accent"
								>{m.homeUpdateNew({ count: update.added })}</span
							>
						{/if}
						{#if update.fixed}
							<span
								class="inline-flex items-center rounded-full bg-page-2 px-2.5 py-0.5 text-[0.8125rem] font-bold text-ink"
								>{m.homeUpdateFixed({ count: update.fixed })}</span
							>
						{/if}
					</span>
					<span
						class="mt-auto inline-flex items-center gap-[0.35rem] text-sm font-bold text-accent"
					>
						{m.homeUpdateCta()}
						<IconArrowRight
							class="size-4 transition-transform duration-150 group-hover:translate-x-[3px] motion-reduce:transition-none"
							aria-hidden="true"
						/>
					</span>
				</a>
			</li>
			<li {@attach revealing({ y: 20, delay: 70 })}>
				<a
					href="/research"
					class="group flex h-full flex-col items-start gap-[0.55rem] rounded-[1.25rem] border border-line bg-[linear-gradient(160deg,color-mix(in_srgb,var(--accent)_9%,var(--card)),var(--card)_55%)] p-5 transition-[border-color,translate,box-shadow] duration-150 hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--accent)_60%,transparent)] hover:shadow-[0_12px_36px_#0002] focus-visible:-translate-y-0.5 focus-visible:border-[color-mix(in_srgb,var(--accent)_60%,transparent)] focus-visible:shadow-[0_12px_36px_#0002] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:focus-visible:translate-y-0"
				>
					<IconFlask class="size-6 text-accent" aria-hidden="true" />
					<strong class="text-[1.05rem] font-extrabold tracking-[-0.01em] text-strong"
						>{m.navResearch()}</strong
					>
					<span class="line-clamp-3 text-sm leading-normal text-muted">{m.researchText()}</span>
					<span
						class="mt-auto inline-flex items-center gap-[0.35rem] text-sm font-bold text-accent"
						aria-hidden="true"
					>
						<IconArrowRight
							class="size-4 transition-transform duration-150 group-hover:translate-x-[3px] motion-reduce:transition-none"
						/>
					</span>
				</a>
			</li>
			<li {@attach revealing({ y: 20, delay: 140 })}>
				<a
					href="/docs"
					class="group flex h-full flex-col items-start gap-[0.55rem] rounded-[1.25rem] border border-line bg-[linear-gradient(160deg,color-mix(in_srgb,var(--accent)_9%,var(--card)),var(--card)_55%)] p-5 transition-[border-color,translate,box-shadow] duration-150 hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--accent)_60%,transparent)] hover:shadow-[0_12px_36px_#0002] focus-visible:-translate-y-0.5 focus-visible:border-[color-mix(in_srgb,var(--accent)_60%,transparent)] focus-visible:shadow-[0_12px_36px_#0002] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:focus-visible:translate-y-0"
				>
					<IconBook class="size-6 text-accent" aria-hidden="true" />
					<strong class="text-[1.05rem] font-extrabold tracking-[-0.01em] text-strong"
						>{m.navDocs()}</strong
					>
					<span class="line-clamp-3 text-sm leading-normal text-muted">{m.docsDescription()}</span>
					<span
						class="mt-auto inline-flex items-center gap-[0.35rem] text-sm font-bold text-accent"
						aria-hidden="true"
					>
						<IconArrowRight
							class="size-4 transition-transform duration-150 group-hover:translate-x-[3px] motion-reduce:transition-none"
						/>
					</span>
				</a>
			</li>
		</ul>
	</PageShell>
{/key}
