<script lang="ts">
	/** One country: what its channels report, how busy they are, and how its published
	 *  figures compare with others. */
	import { onMount } from 'svelte';
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconCopy from '~icons/lucide/copy';
	import IconShield from '~icons/lucide/shield';
	import FilterChips from '#lib/FilterChips.svelte';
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

<SeoHead title="{name} · Intel" description={m.intelCountryLead({ name })} path="/intel/{region}" />

{#key region}
	<main class="mx-auto w-full max-w-6xl min-w-0 px-4 pt-8 pb-16 sm:px-6">
		<a class="back" href="/intel?country={region}">
			<IconArrowLeft class="size-4" aria-hidden="true" />
			{m.intelBackToMap()}
		</a>
		<header>
			<h1><span aria-hidden="true">{regionFlag(region) ?? ''}</span> {name}</h1>
			<div class="actions">
				<FollowButton code={region} {name} at={row?.headlines[0]?.at} />
				{#if row}
					<button type="button" class="btn btn-outline min-h-11 rounded-full" onclick={copyBrief}>
						<IconCopy class="size-4" aria-hidden="true" />
						{m.intelBriefCopy()}
					</button>
				{/if}
			</div>
		</header>

		<div class="top">
			{#if data.place}
				<section class="box flush" aria-label={m.intelAround()}>
					<Locator place={data.place} code={region} />
					<ul class="nearby">
						{#each data.nearby as other (other)}
							<li>
								<a href="/intel/{other}">
									<span aria-hidden="true">{regionFlag(other) ?? ''}</span>
									{regionName(other, locale)}
								</a>
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			<div class="column">
				{#if row && summary}
					<section class="box" aria-labelledby="country-coverage">
						<h2 id="country-coverage" class="i-h3">
							{m.intelStability()}: {LEVEL[level(summary.score)]()}
						</h2>
						<p class="text-sm leading-relaxed">
							{m.intelBriefText({
								sources: full(row.sources, locale),
								active: full(row.active, locale),
								posts: full(row.posts, locale)
							})}
						</p>
						{#if row.posts}
							<ol class="weeks" aria-label={m.intelPerWeek()}>
								{#each row.weeks as week, index (index)}
									<li>
										<span class="count">{full(week, locale)}</span>
										<span class="column-bar" style:height="{Math.max(3, (week / most) * 72)}px"
										></span>
									</li>
								{/each}
							</ol>
							<p class="ends">
								<span>{m.intelWeeksAgo({ count: row.weeks.length })}</span>
								<span>{m.intelLastWeek()}</span>
							</p>
							{#if trend !== null}
								<p class="trend"><ChangeMark value={trend} /> {m.intelChangeAgainst()}</p>
							{/if}
						{/if}
						<p class="hint">{m.intelStabilityHint()}</p>
					</section>
				{:else}
					<p class="box text-sm">{m.intelNoFigures()}</p>
				{/if}

				{#if row?.headlines.length}
					<section class="box" aria-labelledby="country-news">
						<h2 id="country-news" class="i-h3">{m.intelBriefNews()}</h2>
						<ul class="news">
							{#each row.headlines as line (line.at + line.text)}
								<li>
									<p>{line.text}</p>
									<small>{line.channel} · {ago(line.at * 1000, now, locale)}</small>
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
			<p class="box mt-6 text-sm">{m.intelPowerMissing()}</p>
		{/if}

		{#if windows.some((entry) => entry.words.length)}
			<section class="mt-10" aria-labelledby="country-topics">
				<h2 id="country-topics" class="i-h2">{m.intelTalkingPoints()}</h2>
				<div class="topics">
					{#each windows as { id, label, posts, words } (id)}
						{const top = $derived(Math.max(1, ...words.map((word) => word.count)))}
						<div class="box">
							<h3>
								{label}
								<small>{m.intelTalkingPosts({ count: full(posts, locale) })}</small>
							</h3>
							{#if words.length}
								<ul class="words">
									{#each words.slice(0, 10) as { word, count } (word)}
										<li>
											<span class="fill" style:width="{(count / top) * 100}%" aria-hidden="true"
											></span>
											<span>{word}</span>
											<strong>{full(count, locale)}</strong>
										</li>
									{/each}
								</ul>
							{:else}
								<p class="mt-2 text-sm text-[var(--muted)]">{m.intelTalkingNone()}</p>
							{/if}
						</div>
					{/each}
				</div>
			</section>
		{/if}

		<section class="mt-10" aria-labelledby="country-channels">
			<h2 id="country-channels" class="i-h2">{m.intelPostsAndChannels()}</h2>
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
					<ul class="rows">
						{#each all ? data.posts : data.posts.slice(0, FIRST) as post (`${post.channelId}-${post.messageId}`)}
							<li>
								<a href="/newsmix/channel/{post.channelId}">
									<ChannelAvatar name={post.name} username={post.username} size="xs" />
									<span class="min-w-0">
										<span class="line">
											<strong>{post.name}</strong>
											<small title={formatDateTime(post.postedAt)}>
												{ago(post.postedAt * 1000, now, locale)}
											</small>
										</span>
										<span class="excerpt">{post.text}</span>
									</span>
								</a>
							</li>
						{/each}
					</ul>
					<p class="hint">{m.intelPostsAboutHint()}</p>
				{:else}
					<p class="box mt-3 text-sm">{m.intelNoPostsAbout()}</p>
				{/if}
			{:else if sources.length}
				<ul class="rows two">
					{#each all ? sources : sources.slice(0, FIRST) as source (source.channelId)}
						<li>
							<a href="/newsmix/channel/{source.channelId}">
								<ChannelAvatar name={source.name} username={source.username} size="sm" />
								<span class="min-w-0">
									<span class="line">
										<strong>{source.name}</strong>
										{#if source.official}
											<IconShield
												class="size-4 shrink-0 text-[var(--accent)]"
												aria-label={m.nmOfficial()}
											/>
										{/if}
									</span>
									<small>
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
					<p class="hint">
						<IconShield class="inline size-3.5 text-[var(--accent)]" aria-hidden="true" />
						{m.intelOfficialChannels()}: {officials}
					</p>
				{/if}
			{:else}
				<p class="box mt-3 text-sm">{m.intelNoChannels()}</p>
			{/if}
			{#if (tab === 'posts' ? data.posts : sources).length > FIRST}
				<button type="button" class="btn btn-outline mt-3" onclick={() => (all = !all)}>
					{all
						? m.intelShowLess()
						: m.intelShowAll({ count: (tab === 'posts' ? data.posts : sources).length })}
				</button>
			{/if}
		</section>
	</main>
{/key}

<style>
	main :global(.i-h2) {
		font-family: var(--font-display);
		font-size: 1.3rem;
		font-weight: 800;
		letter-spacing: -0.01em;
		color: var(--strong);
	}
	main :global(.i-lead) {
		max-width: 44rem;
		margin-top: 0.3rem;
		font-size: 0.925rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.i-h3 {
		font-size: 1rem;
		font-weight: 800;
		color: var(--strong);
	}
	.back {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--muted);
	}
	.back:hover {
		color: var(--accent);
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.9rem 1.5rem;
		margin-top: 0.25rem;
	}
	h1 {
		font-family: var(--font-display);
		font-size: clamp(1.9rem, 6vw, 2.75rem);
		font-weight: 800;
		letter-spacing: -0.02em;
		line-height: 1.1;
		overflow-wrap: anywhere;
		color: var(--strong);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.box {
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 1rem 1.1rem;
		color: var(--ink);
	}
	.flush {
		overflow: clip;
		padding: 0;
	}
	.top {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-items: start;
		gap: 0.75rem;
		margin-top: 1.25rem;
	}
	.column {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
	}
	@media (width >= 60rem) {
		.top {
			grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
		}
	}
	.nearby {
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.25rem;
		border-top: 1px solid var(--line);
		padding: 0.35rem 0.5rem;
	}
	.nearby a {
		display: inline-flex;
		min-height: 2.5rem;
		align-items: center;
		gap: 0.4rem;
		border-radius: 0.6rem;
		padding: 0 0.6rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--strong);
	}
	.nearby a:hover {
		background: var(--bg-2);
		color: var(--accent);
	}
	.box > p {
		margin-top: 0.35rem;
	}
	.weeks {
		display: grid;
		height: 6rem;
		grid-auto-flow: column;
		grid-auto-columns: 1fr;
		align-items: end;
		gap: 0.5rem;
		margin-top: 0.75rem;
		border-bottom: 1px solid var(--line);
	}
	.weeks li {
		display: grid;
		justify-items: center;
		gap: 0.2rem;
	}
	.count {
		font-size: 0.8rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.column-bar {
		width: 100%;
		border-radius: 4px 4px 0 0;
		background: color-mix(in oklab, var(--accent) 45%, var(--card));
	}
	.weeks li:last-child .column-bar {
		background: var(--accent);
	}
	.ends {
		display: flex;
		justify-content: space-between;
		font-size: 0.75rem;
		color: var(--muted);
	}
	.trend {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 0.5rem;
		font-size: 0.85rem;
	}
	.news {
		display: grid;
		gap: 0.75rem;
		margin-top: 0.6rem;
	}
	.news p {
		font-size: 0.925rem;
		line-height: 1.45;
		overflow-wrap: anywhere;
		color: var(--strong);
	}
	small {
		font-size: 0.78rem;
		font-weight: 400;
		color: var(--muted);
	}
	.topics {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
		align-items: start;
		gap: 0.75rem;
		margin-top: 0.75rem;
	}
	h3 {
		font-weight: 800;
		color: var(--strong);
	}
	.words {
		display: grid;
		gap: 0.3rem;
		margin-top: 0.7rem;
	}
	.words li {
		position: relative;
		display: flex;
		min-height: 2rem;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		overflow: clip;
		border-radius: 0.5rem;
		padding-inline: 0.65rem;
		font-size: 0.875rem;
		color: var(--strong);
	}
	.words li > * {
		position: relative;
	}
	.words .fill {
		position: absolute;
		inset: 0 auto 0 0;
		border-radius: inherit;
		background: var(--accent-soft);
	}
	.words strong {
		font-variant-numeric: tabular-nums;
	}
	.rows {
		margin-top: 0.75rem;
		overflow: clip;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
	}
	.rows a {
		display: flex;
		min-height: 3.5rem;
		align-items: flex-start;
		gap: 0.75rem;
		padding: 0.7rem 1rem;
		transition: background-color 120ms ease;
	}
	.rows a:hover {
		background: var(--bg-2);
	}
	.rows li + li {
		border-top: 1px solid var(--line);
	}
	.line {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 0.5rem;
	}
	.line strong {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.925rem;
		color: var(--strong);
	}
	.line small {
		flex: none;
	}
	.excerpt {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		margin-top: 0.1rem;
		font-size: 0.875rem;
		line-height: 1.45;
		color: var(--ink);
	}
	.hint {
		margin-top: 0.6rem;
		font-size: 0.8rem;
		color: var(--muted);
	}
	@media (width >= 48rem) {
		.rows.two {
			display: grid;
			grid-template-columns: 1fr 1fr;
		}
		.rows.two li + li {
			border-top: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.rows a {
			transition: none;
		}
	}
</style>
