<script lang="ts">
	/** One country as a situation overview: brief, power index, reports and channels. */
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconShield from '~icons/lucide/shield';
	import IconInfo from '~icons/lucide/info';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import SeoHead from '#lib/SeoHead.svelte';
	import { formatDate } from '#lib/date.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { COUNTRY_CODES, regionFlag, regionName } from '#lib/newsmix/regions.js';
	import { brief, briefText, level } from '#lib/intel/brief.js';
	import { powerIndex, type PowerPillar } from '#lib/intel/power.js';
	import { FACT_META, factsOf, formatFact, type FactKey } from '#lib/intel/facts.js';
	import ChannelAvatar from '#lib/newsmix/components/ChannelAvatar.svelte';
	import type { PageProps } from './$types';

	/** Fact labels, spelled out so only these messages end up in the page bundle. */
	const FACT_LABEL: Record<FactKey, () => string> = {
		population: m.intelFactPopulation,
		gdpPerCapita: m.intelFactGdpPerCapita,
		militaryBurden: m.intelFactMilitaryBurden,
		armedForces: m.intelFactArmedForces,
		inflation: m.intelFactInflation,
		unemployment: m.intelFactUnemployment,
		debt: m.intelFactDebt,
		trade: m.intelFactTrade,
		gini: m.intelFactGini,
		urban: m.intelFactUrban,
		lifeExpectancy: m.intelFactLifeExpectancy
	};

	let { data }: PageProps = $props();
	const locale = $derived(localeState.value);

	const row = $derived(data.row);
	const summary = $derived(
		row
			? brief({ sources: row.sources, active: row.active, posts: row.posts, weeks: row.weeks })
			: null
	);
	const LEVELS = { steady: m.intelSteady, mixed: m.intelMixed, thin: m.intelThin } as const;
	const power = $derived(powerIndex(data.region));
	const facts = $derived(factsOf(data.region));
	/** What the channel section lists: the channels filed here, or posts about it. */
	let sourceTab = $state<'channels' | 'posts'>('channels');
	const POWER_PILLARS: { key: PowerPillar; label: () => string }[] = [
		{ key: 'outlays', label: m.intelPowerOutlays },
		{ key: 'forces', label: m.intelPowerForces },
		{ key: 'exports', label: m.intelPowerExports },
		{ key: 'tech', label: m.intelPowerTech },
		{ key: 'economy', label: m.intelPowerEconomy },
		{ key: 'fiscal', label: m.intelPowerFiscal },
		{ key: 'society', label: m.intelPowerSociety },
		{ key: 'press', label: m.intelPowerPress },
		{ key: 'strategy', label: m.intelPowerStrategy }
	];
	const official = $derived(data.sources.filter((source) => source.official));
	const others = $derived(data.sources.filter((source) => !source.official));

	/** The country before and after this one, in the reader's alphabetical order. */
	const neighbours = $derived.by(() => {
		const sorted = [...COUNTRY_CODES].sort((a, b) =>
			regionName(a, locale).localeCompare(regionName(b, locale), locale)
		);
		const index = sorted.indexOf(data.region);
		if (index === -1) return { prev: null, next: null };
		return {
			prev: sorted[(index - 1 + sorted.length) % sorted.length],
			next: sorted[(index + 1) % sorted.length]
		};
	});

	/** The visible situation brief as plain text, for a chat or a report. */
	let copied = $state(false);
	async function copyBrief() {
		if (!row || !summary) return;
		const text = briefText({
			name: regionName(data.region, locale),
			score: summary.score,
			sources: row.sources,
			active: row.active,
			posts: row.posts,
			headlines: row.headlines.map((line) => ({ channel: line.channel, text: line.text })),
			labels: {
				stability: m.intelStability(),
				sources: m.intelSources(),
				active: m.intelActiveSources(),
				posts: m.intelPosts(),
				latest: m.intelBriefNews()
			}
		});
		try {
			await navigator.clipboard.writeText(text);
			copied = true;
			setTimeout(() => (copied = false), 1800);
		} catch {}
	}
</script>

<SeoHead
	title="{regionName(data.region, locale)} · Intel"
	description={m.intelLead()}
	path="/intel/{data.region}"
/>

<main class="mx-auto w-full max-w-4xl min-w-0 px-4 pt-10 pb-16 sm:px-6">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<a class="btn btn-ghost btn-sm min-h-10 rounded-full" href="/intel">
			<IconArrowLeft class="size-4" aria-hidden="true" />
			{m.intelBackToMap()}
		</a>
		{#if neighbours.prev && neighbours.next}
			<div class="flex items-center gap-1" role="group" aria-label={m.intelByRegion()}>
				<a
					class="btn btn-ghost btn-sm min-h-10 rounded-full"
					href="/intel/{neighbours.prev}"
					title={regionName(neighbours.prev, locale)}
					aria-label={regionName(neighbours.prev, locale)}
				>
					<IconArrowLeft class="size-4" aria-hidden="true" />
				</a>
				<a
					class="btn btn-ghost btn-sm min-h-10 rounded-full"
					href="/intel/{neighbours.next}"
					title={regionName(neighbours.next, locale)}
					aria-label={regionName(neighbours.next, locale)}
				>
					<IconArrowRight class="size-4" aria-hidden="true" />
				</a>
			</div>
		{/if}
	</div>

	<header class="mt-4 flex flex-wrap items-center gap-3">
		<span class="text-4xl" aria-hidden="true">{regionFlag(data.region) ?? '🌐'}</span>
		<div class="min-w-0">
			<h1 class="text-3xl font-extrabold tracking-tight text-[var(--strong)]">
				{regionName(data.region, locale)}
			</h1>
			{#if summary}
				<p class="text-sm text-[var(--muted)]">
					{LEVELS[level(summary.score)]()} · {m.intelStability()}
					{summary.score}
				</p>
			{/if}
		</div>
		{#if row && summary}
			<button
				type="button"
				class="btn btn-outline btn-sm ms-auto min-h-10 rounded-full"
				onclick={copyBrief}
			>
				{#if copied}
					<IconCheck class="size-4" aria-hidden="true" />
					{m.intelBriefCopied()}
				{:else}
					<IconCopy class="size-4" aria-hidden="true" />
					{m.intelBriefCopy()}
				{/if}
			</button>
		{/if}
	</header>

	{#if row && summary}
		<section
			class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-5"
			aria-labelledby="country-brief"
		>
			<div class="flex items-center gap-4">
				<svg
					viewBox="0 0 40 40"
					class="size-16 shrink-0 -rotate-90"
					role="img"
					aria-label="{m.intelStability()}: {summary.score}"
				>
					<circle
						cx="20"
						cy="20"
						r="16"
						fill="none"
						stroke="currentColor"
						stroke-opacity=".15"
						stroke-width="5"
					/>
					<circle
						cx="20"
						cy="20"
						r="16"
						fill="none"
						stroke="var(--accent)"
						stroke-width="5"
						stroke-linecap="round"
						pathLength="100"
						stroke-dasharray="{summary.score} 100"
					/>
				</svg>
				<div class="min-w-0">
					<h2 id="country-brief" class="text-base font-extrabold text-[var(--strong)]">
						{m.intelStability()}
						{summary.score}
					</h2>
					<p class="mt-0.5 text-sm text-[var(--muted)]">
						{m.intelBriefText({
							sources: full(row.sources, locale),
							active: full(row.active, locale),
							posts: full(row.posts, locale)
						})}
					</p>
					<p class="mt-1 text-xs text-[var(--muted)]">{m.intelStabilityHint()}</p>
				</div>
			</div>
			<div class="mt-3 flex items-end gap-1" aria-hidden="true">
				{#each row.weeks as week, index (index)}
					<span
						class="flex-1 rounded-t bg-[var(--accent)]"
						style="height: {4 +
							Math.round((week / Math.max(1, ...row.weeks)) * 28)}px; opacity: {0.35 + index * 0.2}"
					></span>
				{/each}
			</div>
		</section>

		{#if row.headlines.length}
			<section
				class="mt-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4"
				aria-labelledby="country-news"
			>
				<h2 id="country-news" class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
					{m.intelBriefNews()}
				</h2>
				<ul class="mt-2 space-y-1.5 text-sm">
					{#each row.headlines as line (line.at + line.text)}
						<li class="leading-snug text-[var(--muted)]">
							<span class="font-semibold text-[var(--strong)]">{line.channel}</span>
							· {line.text}
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	{:else}
		<p
			class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 text-sm text-[var(--muted)]"
		>
			{m.intelNoFigures()}
		</p>
	{/if}

	{#if data.points}
		<section
			class="mt-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-5"
			aria-labelledby="country-topics"
		>
			<h2 id="country-topics" class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
				{m.intelTalkingPoints()}
			</h2>
			<div class="mt-3 grid gap-4 sm:grid-cols-2">
				{#each [{ key: 'today', label: m.intelTalkingToday(), window: data.points.today }, { key: 'week', label: m.intelTalkingWeek(), window: data.points.week }] as entry (entry.key)}
					<div class="min-w-0">
						<h3 class="flex items-baseline gap-1.5 text-sm font-bold text-[var(--strong)]">
							{entry.label}
							<span class="text-xs font-normal text-[var(--muted)]">
								{m.intelTalkingPosts({ count: full(entry.window.posts, locale) })}
							</span>
						</h3>
						{#if entry.window.words.length}
							<ul class="mt-2 flex flex-wrap gap-1.5">
								{#each entry.window.words as word (word.word)}
									<li
										class="badge border-[var(--line)] bg-[var(--bg-2)] badge-sm text-[var(--muted)]"
									>
										{word.word}
										<span class="ml-0.5 tabular-nums opacity-70">{word.count}</span>
									</li>
								{/each}
							</ul>
						{:else}
							<p class="mt-1.5 text-xs text-[var(--muted)]">{m.intelTalkingNone()}</p>
						{/if}
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<section
		class="mt-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-5"
		aria-labelledby="country-power"
	>
		<div class="flex items-baseline justify-between gap-2">
			<h2 id="country-power" class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
				{m.intelPowerTitle()}
			</h2>
			<div class="flex items-center gap-2">
				{#if power}<span class="text-lg font-extrabold text-[var(--strong)] tabular-nums"
						>{power.score.toFixed(1)}</span
					>{/if}
				<a
					href="/docs/intel#{m.intelPowerAnchor()}"
					class="inline-flex items-center gap-1 rounded-full border border-[var(--line)] px-2 py-0.5 text-[11px] font-semibold text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
				>
					<IconInfo class="size-3" aria-hidden="true" />
					{m.intelPowerDocs()}
				</a>
			</div>
		</div>
		{#if power}
			<ul class="mt-2 grid gap-1.5 sm:grid-cols-2">
				{#each POWER_PILLARS.filter((pillar) => power.pillars[pillar.key] != null) as pillar (pillar.key)}
					{const value = $derived(power.pillars[pillar.key]!)}
					<li class="flex items-center gap-2 text-xs text-[var(--muted)]">
						<span class="w-28 shrink-0 truncate">{pillar.label()}</span>
						<span class="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-2)]">
							<span class="block h-full rounded-full bg-[var(--accent)]" style="width: {value}%"
							></span>
						</span>
						<span class="w-8 text-right tabular-nums">{Math.round(value)}</span>
					</li>
				{/each}
			</ul>
			<p class="mt-2 text-[11px] text-[var(--muted)]">{m.intelPowerHint()}</p>
		{:else}
			<p class="mt-1 text-sm text-[var(--muted)]">{m.intelPowerMissing()}</p>
		{/if}
	</section>

	{#if facts.length}
		<section
			class="mt-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-5"
			aria-labelledby="country-facts"
		>
			<h2 id="country-facts" class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
				{m.intelFactsTitle()}
			</h2>
			<dl class="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
				{#each facts as { key, fact } (key)}
					<div class="rounded-xl bg-[var(--bg-2)] px-3 py-2">
						<dt class="text-[var(--muted)]">
							{FACT_LABEL[key]?.() ?? key}
						</dt>
						<dd class="mt-0.5 text-sm font-extrabold text-[var(--strong)] tabular-nums">
							{formatFact(fact.value, FACT_META[key].format, locale)}
							<span class="ml-1 text-[10px] font-semibold text-[var(--muted)]">{fact.year}</span>
						</dd>
					</div>
				{/each}
			</dl>
			<p class="mt-2 text-[11px] text-[var(--muted)]">
				<a
					class="underline decoration-dotted hover:text-[var(--accent)]"
					href="https://data.worldbank.org/country/{data.region.toLowerCase()}"
					target="_blank"
					rel="noopener">{m.intelFactsSource()}</a
				>
			</p>
		</section>
	{/if}

	{#if data.sources.length}
		<section class="mt-3" aria-labelledby="country-channels">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<h2 id="country-channels" class="text-xl font-extrabold text-[var(--strong)]">
					{sourceTab === 'channels' ? m.nmNavChannels() : m.intelPostsAbout()}
					<span class="text-base font-bold text-[var(--muted)] tabular-nums"
						>{sourceTab === 'channels' ? data.sources.length : data.posts.length}</span
					>
				</h2>
				<div
					class="inline-flex rounded-full border border-[var(--line)] bg-[var(--card)] p-0.5 text-xs font-bold"
					role="group"
					aria-label={m.intelViewAs()}
				>
					<button
						type="button"
						class="rounded-full px-3 py-1 transition-colors {sourceTab === 'channels'
							? 'bg-[var(--accent)] text-[var(--accent-ink)]'
							: 'text-[var(--muted)] hover:text-[var(--strong)]'}"
						aria-pressed={sourceTab === 'channels'}
						onclick={() => (sourceTab = 'channels')}>{m.nmNavChannels()}</button
					>
					<button
						type="button"
						class="rounded-full px-3 py-1 transition-colors {sourceTab === 'posts'
							? 'bg-[var(--accent)] text-[var(--accent-ink)]'
							: 'text-[var(--muted)] hover:text-[var(--strong)]'}"
						aria-pressed={sourceTab === 'posts'}
						onclick={() => (sourceTab = 'posts')}>{m.intelPostsAbout()}</button
					>
				</div>
			</div>

			{#if sourceTab === 'posts'}
				{#if data.posts.length}
					<ul
						class="mt-2 divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)]"
					>
						{#each data.posts as post (post.channelId + '-' + post.messageId)}
							<li>
								<a
									class="block px-3 py-2.5 transition-colors hover:bg-[var(--bg-2)]/60"
									href="/newsmix/channel/{post.channelId}"
								>
									<span class="flex min-w-0 items-baseline justify-between gap-2">
										<span class="truncate text-sm font-semibold text-[var(--strong)]"
											>{post.name}</span
										>
										<span class="shrink-0 text-[11px] text-[var(--muted)]"
											>{formatDate(post.postedAt)}</span
										>
									</span>
									<span class="mt-1 line-clamp-3 block text-xs leading-snug text-[var(--muted)]"
										>{post.text}</span
									>
								</a>
							</li>
						{/each}
					</ul>
					<p class="mt-2 text-[11px] text-[var(--muted)]">{m.intelPostsAboutHint()}</p>
				{:else}
					<p class="mt-2 text-sm text-[var(--muted)]">{m.intelNoPostsAbout()}</p>
				{/if}
			{:else if !data.sources.length}
				<p class="mt-2 text-sm text-[var(--muted)]">{m.intelNoChannels()}</p>
			{/if}

			{#if sourceTab === 'channels' && official.length}
				<h3
					class="mt-3 flex items-center gap-1.5 text-xs font-bold tracking-wide text-[var(--muted)] uppercase"
				>
					<IconShield class="size-3.5 text-[var(--accent)]" aria-hidden="true" />
					{m.intelOfficialChannels()} <span class="tabular-nums">{official.length}</span>
				</h3>
				<ul
					class="mt-2 divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)]"
				>
					{#each official as source (source.channelId)}
						{@render channelRow(source)}
					{/each}
				</ul>
			{/if}

			{#if sourceTab === 'channels' && others.length}
				<h3 class="mt-4 text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
					{m.intelOtherChannels()} <span class="tabular-nums">{others.length}</span>
				</h3>
				<ul
					class="mt-2 divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)]"
				>
					{#each others as source (source.channelId)}
						{@render channelRow(source)}
					{/each}
				</ul>
			{/if}
		</section>
	{/if}
</main>

{#snippet channelRow(source: (typeof data.sources)[number])}
	<li>
		<a
			class="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-[var(--bg-2)]/60"
			href="/newsmix/channel/{source.channelId}"
		>
			<ChannelAvatar name={source.name} username={source.username} size="sm" />
			<span class="min-w-0 flex-1">
				<span class="flex min-w-0 items-center gap-1.5">
					<span class="truncate text-sm font-semibold text-[var(--strong)]">{source.name}</span>
					{#if source.official}
						<IconShield
							class="size-3.5 shrink-0 text-[var(--accent)]"
							aria-label={m.nmOfficial()}
						/>
					{/if}
				</span>
				<span class="mt-0.5 flex min-w-0 gap-1.5 text-xs text-[var(--muted)]">
					{#if source.username}<span class="truncate">@{source.username}</span>{/if}
					{#if source.category}<span class="shrink-0">· {source.category}</span>{/if}
				</span>
			</span>
		</a>
	</li>
{/snippet}
