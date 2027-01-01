<script lang="ts">
	/** One country: what its channels report, how busy they are, and how its published
	 *  figures compare with others. */
	import { onMount } from 'svelte';
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconCopy from '~icons/lucide/copy';
	import IconShield from '~icons/lucide/shield';
	import FilterChips from '#lib/FilterChips.svelte';
	import PageHeader from '#lib/PageHeader.svelte';
	import PageShell from '#lib/PageShell.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import { ago } from '#lib/convert/time.js';
	import { formatDateTime } from '#lib/date.js';
	import ChangeMark from '#lib/intel/ChangeMark.svelte';
	import Compare from '#lib/intel/Compare.svelte';
	import FollowButton from '#lib/intel/FollowButton.svelte';
	import Locator from '#lib/intel/Locator.svelte';
	import { brief, briefText, level } from '#lib/intel/brief.js';
	import { COMPARABLE } from '#lib/intel/figures.js';
	import { followed } from '#lib/intel/followed.svelte.js';
	import { change } from '#lib/intel/measures.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { categoryLabel, isCategory } from '#lib/newsmix/analysis.js';
	import ChannelAvatar from '#lib/newsmix/components/ChannelAvatar.svelte';
	import { full } from '#lib/newsmix/format.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import { m } from '#lib/paraglide/messages.js';
	import { copyText } from '#lib/toast.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	/** Channels and posts before somebody asks for more. */
	const FIRST = 8;
	const LEVEL = {
		steady: m.intelSteady,
		mixed: m.intelMixed,
		thin: m.intelThin
	} as const;
	const BOX = 'rounded-2xl border border-line bg-card px-[1.1rem] py-4 text-ink';

	const locale = $derived(localeState.value);
	const region = $derived(data.region);
	const name = $derived(regionName(region, locale));
	const row = $derived(data.row);
	const summary = $derived(row ? brief(row) : null);
	const trend = $derived(row ? change(row.weeks) : null);
	const most = $derived(Math.max(1, ...(row?.weeks ?? [])));

	let now = $state(Date.now());
	onMount(() => {
		const timer = setInterval(() => (now = Date.now()), 30_000);
		return () => clearInterval(timer);
	});
	// Reading the page counts as having seen its newest report.
	$effect(() => {
		const at = row?.headlines[0]?.at;
		if (at) followed.look(region, at);
	});

	const sources = $derived(
		data.sources.toSorted((a, b) => Number(b.official) - Number(a.official))
	);
	const officials = $derived(sources.filter((source) => source.official).length);
	let tab = $state<'posts' | 'channels'>('posts');
	let all = $state(false);
	const windows = $derived(
		data.points
			? [
					{ id: 'today', label: m.intelTalkingToday(), ...data.points.today },
					{ id: 'week', label: m.intelTalkingWeek(), ...data.points.week }
				]
			: []
	);

	/** The page in a few lines of text, for a chat or a report. */
	function copyBrief() {
		if (!row || !summary) return;
		const text = briefText({
			name,
			score: summary.score,
			sources: row.sources,
			active: row.active,
			posts: row.posts,
			headlines: row.headlines,
			labels: {
				stability: m.intelStability(),
				sources: m.intelSources(),
				active: m.intelActiveSources(),
				posts: m.intelPosts(),
				latest: m.intelBriefNews()
			}
		});
		void copyText(text, m.intelBriefCopied(), m.toastCopyFailed());
	}
</script>

{#key `${region}:${localeState.value}`}
	<SeoHead
		title="{name} · Intel"
		description={m.intelCountryLead({ name })}
		path="/intel/{region}"
	/>

	<PageShell>
		<PageHeader
			title="{regionFlag(region) ?? ''} {name}"
			back={{ href: '/intel?country={region}', label: m.intelBackToMap() }}
		>
			<div class="mt-4 flex flex-wrap gap-2">
				<FollowButton code={region} {name} at={row?.headlines[0]?.at} />
				{#if row}
					<button
						type="button"
						class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 min-h-11 rounded-full"
						onclick={copyBrief}
					>
						<IconCopy class="size-4" aria-hidden="true" />
						{m.intelBriefCopy()}
					</button>
				{/if}
			</div>
		</PageHeader>

		<div
			class="mt-5 grid grid-cols-[minmax(0,1fr)] items-start gap-3 min-[60rem]:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]"
		>
			{#if data.place}
				<section
					class="overflow-clip rounded-2xl border border-line bg-card p-0 text-ink"
					aria-label={m.intelAround()}
				>
					<Locator place={data.place} code={region} />
					<ul class="flex flex-wrap gap-x-1 gap-y-0 border-t border-line px-2 py-[0.35rem]">
						{#each data.nearby as other (other)}
							<li>
								<a
									class="inline-flex min-h-10 items-center gap-[0.4rem] rounded-[0.6rem] px-[0.6rem] text-[0.85rem] font-semibold text-strong hover:bg-page-2 hover:text-accent"
									href="/intel/{other}"
								>
									<span aria-hidden="true">{regionFlag(other) ?? ''}</span>
									{regionName(other, locale)}
								</a>
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			<div class="grid grid-cols-[minmax(0,1fr)] gap-3">
				{#if row && summary}
					<section class={BOX} aria-labelledby="country-coverage">
						<h2 id="country-coverage" class="text-base font-extrabold text-strong">
							{m.intelStability()}: {LEVEL[level(summary.score)]()}
						</h2>
						<p class="mt-[0.35rem] text-sm leading-relaxed">
							{m.intelBriefText({
								sources: full(row.sources, locale),
								active: full(row.active, locale),
								posts: full(row.posts, locale)
							})}
						</p>
						{#if row.posts}
							<ol
								class="mt-3 grid h-24 auto-cols-[1fr] grid-flow-col items-end gap-2 border-b border-line"
								aria-label={m.intelPerWeek()}
							>
								{#each row.weeks as week, index (index)}
									<li class="grid justify-items-center gap-[0.2rem]">
										<span class="text-[0.8rem] font-bold tabular-nums text-strong"
											>{full(week, locale)}</span
										>
										<span
											class={[
												'w-full rounded-t-[4px]',
												index === row.weeks.length - 1
													? 'bg-accent'
													: 'bg-[color-mix(in_oklab,var(--accent)_45%,var(--card))]'
											]}
											style:height="{Math.max(3, (week / most) * 72)}px"
										></span>
									</li>
								{/each}
							</ol>
							<p class="mt-[0.35rem] flex justify-between text-xs text-muted">
								<span>{m.intelWeeksAgo({ count: row.weeks.length })}</span>
								<span>{m.intelLastWeek()}</span>
							</p>
							{#if trend !== null}
								<p class="mt-[0.35rem] flex flex-wrap items-center gap-x-2 gap-y-0 text-[0.85rem]">
									<ChangeMark value={trend} />
									{m.intelChangeAgainst()}
								</p>
							{/if}
						{/if}
						<p class="mt-[0.35rem] text-[0.8rem] text-muted">{m.intelStabilityHint()}</p>
					</section>
				{:else}
					<p class={[BOX, 'text-sm']}>{m.intelNoFigures()}</p>
				{/if}

				{#if row?.headlines.length}
					<section class={BOX} aria-labelledby="country-news">
						<h2 id="country-news" class="text-base font-extrabold text-strong">
							{m.intelBriefNews()}
						</h2>
						<ul class="mt-[0.6rem] grid gap-3">
							{#each row.headlines as line (line.at + line.text)}
								<li>
									<p class="text-[0.925rem] leading-[1.45] [overflow-wrap:anywhere] text-strong">
										{line.text}
									</p>
									<small class="text-[0.78rem] font-normal text-muted"
										>{line.channel} · {ago(line.at * 1000, now, locale)}</small
									>
								</li>
							{/each}
						</ul>
					</section>
				{/if}
			</div>
		</div>

		{#if COMPARABLE.includes(region)}
			<div class="mt-10"><Compare code={region} nearby={data.nearby} /></div>
		{:else}
			<p class={[BOX, 'mt-6 text-sm']}>{m.intelPowerMissing()}</p>
		{/if}

		{#if windows.some((entry) => entry.words.length)}
			<section class="mt-10" aria-labelledby="country-topics">
				<h2
					id="country-topics"
					class="[font-family:var(--font-display)] text-[1.3rem] font-extrabold tracking-[-0.01em] text-strong"
				>
					{m.intelTalkingPoints()}
				</h2>
				<div
					class="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] items-start gap-3"
				>
					{#each windows as { id, label, posts, words } (id)}
						{const top = $derived(Math.max(1, ...words.map((word) => word.count)))}
						<div class={BOX}>
							<h3 class="font-extrabold text-strong">
								{label}
								<small class="text-[0.78rem] font-normal text-muted"
									>{m.intelTalkingPosts({ count: full(posts, locale) })}</small
								>
							</h3>
							{#if words.length}
								<ul class="mt-[0.7rem] grid gap-[0.3rem]">
									{#each words.slice(0, 10) as { word, count } (word)}
										<li
											class="relative flex min-h-8 items-center justify-between gap-3 overflow-clip rounded-lg px-[0.65rem] text-sm text-strong"
										>
											<span
												class="absolute inset-y-0 left-0 rounded-[inherit] bg-accent-soft"
												style:width="{(count / top) * 100}%"
												aria-hidden="true"
											></span>
											<span class="relative">{word}</span>
											<strong class="relative tabular-nums">{full(count, locale)}</strong>
										</li>
									{/each}
								</ul>
							{:else}
								<p class="mt-2 text-sm text-muted">{m.intelTalkingNone()}</p>
							{/if}
						</div>
					{/each}
				</div>
			</section>
		{/if}

		<section class="mt-10" aria-labelledby="country-channels">
			<h2
				id="country-channels"
				class="[font-family:var(--font-display)] text-[1.3rem] font-extrabold tracking-[-0.01em] text-strong"
			>
				{m.intelPostsAndChannels()}
			</h2>
			<div class="mt-3">
				<FilterChips
					small
					label={m.intelViewAs()}
					options={[
						{ id: 'posts', label: m.intelPostsAbout(), count: data.posts.length },
						{ id: 'channels', label: m.nmNavChannels(), count: sources.length }
					]}
					bind:value={tab}
					onpick={() => (all = false)}
				/>
			</div>
			{#if tab === 'posts'}
				{#if data.posts.length}
					<ul
						class="mt-3 overflow-clip rounded-2xl border border-line bg-card [&>li+li]:border-t [&>li+li]:border-line"
					>
						{#each all ? data.posts : data.posts.slice(0, FIRST) as post (`${post.channelId}-${post.messageId}`)}
							<li>
								<a
									class="flex min-h-14 items-start gap-3 px-4 py-[0.7rem] transition-colors duration-[120ms] ease-[ease] hover:bg-page-2 motion-reduce:transition-none"
									href="/newsmix/channel/{post.channelId}"
								>
									<ChannelAvatar name={post.name} username={post.username} size="xs" />
									<span class="min-w-0">
										<span class="flex min-w-0 items-center gap-2">
											<strong
												class="overflow-hidden text-ellipsis whitespace-nowrap text-[0.925rem] text-strong"
												>{post.name}</strong
											>
											<small
												class="flex-none text-[0.78rem] font-normal text-muted"
												title={formatDateTime(post.postedAt)}
											>
												{ago(post.postedAt * 1000, now, locale)}
											</small>
										</span>
										<span class="line-clamp-3 mt-[0.1rem] text-sm leading-[1.45] text-ink"
											>{post.text}</span
										>
									</span>
								</a>
							</li>
						{/each}
					</ul>
					<p class="mt-[0.6rem] text-[0.8rem] text-muted">{m.intelPostsAboutHint()}</p>
				{:else}
					<p class={[BOX, 'mt-3 text-sm']}>{m.intelNoPostsAbout()}</p>
				{/if}
			{:else if sources.length}
				<ul
					class="mt-3 overflow-clip rounded-2xl border border-line bg-card [&>li+li]:border-t [&>li+li]:border-line min-[48rem]:grid min-[48rem]:grid-cols-2 min-[48rem]:[&>li+li]:border-t-0"
				>
					{#each all ? sources : sources.slice(0, FIRST) as source (source.channelId)}
						<li>
							<a
								class="flex min-h-14 items-start gap-3 px-4 py-[0.7rem] transition-colors duration-[120ms] ease-[ease] hover:bg-page-2 motion-reduce:transition-none"
								href="/newsmix/channel/{source.channelId}"
							>
								<ChannelAvatar name={source.name} username={source.username} size="sm" />
								<span class="min-w-0">
									<span class="flex min-w-0 items-center gap-2">
										<strong
											class="overflow-hidden text-ellipsis whitespace-nowrap text-[0.925rem] text-strong"
											>{source.name}</strong
										>
										{#if source.official}
											<IconShield class="size-4 shrink-0 text-accent" aria-label={m.nmOfficial()} />
										{/if}
									</span>
									<small class="text-[0.78rem] font-normal text-muted">
										{[
											source.username && `@${source.username}`,
											source.category && isCategory(source.category)
												? categoryLabel(source.category)
												: source.category
										]
											.filter(Boolean)
											.join(' · ')}
									</small>
								</span>
							</a>
						</li>
					{/each}
				</ul>
				{#if officials}
					<p class="mt-[0.6rem] text-[0.8rem] text-muted">
						<IconShield class="inline size-3.5 text-accent" aria-hidden="true" />
						{m.intelOfficialChannels()}: {officials}
					</p>
				{/if}
			{:else}
				<p class={[BOX, 'mt-3 text-sm']}>{m.intelNoChannels()}</p>
			{/if}
			{#if (tab === 'posts' ? data.posts : sources).length > FIRST}
				<button
					type="button"
					class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 mt-3"
					onclick={() => (all = !all)}
				>
					{all
						? m.intelShowLess()
						: m.intelShowAll({ count: (tab === 'posts' ? data.posts : sources).length })}
				</button>
			{/if}
		</section>
	</PageShell>
{/key}
