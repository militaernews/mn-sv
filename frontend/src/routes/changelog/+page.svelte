<script lang="ts">
	/** What changed, day by day: search it, slide through it, see what is new since last time. */
	import { onMount, tick, untrack } from 'svelte';
	import { fade } from 'svelte/transition';
	import IconCheck from '~icons/lucide/check-check';
	import IconClose from '~icons/lucide/chevrons-down-up';
	import IconLink from '~icons/lucide/link';
	import IconOpen from '~icons/lucide/chevrons-up-down';
	import IconPlus from '~icons/lucide/plus';
	import IconScroll from '~icons/lucide/scroll-text';
	import IconSearch from '~icons/lucide/search';
	import IconSparkles from '~icons/lucide/sparkles';
	import IconWrench from '~icons/lucide/wrench';
	import IconX from '~icons/lucide/x';
	import ChangelogDay from '#lib/ChangelogDay.svelte';
	import ChangelogTimeline from '#lib/ChangelogTimeline.svelte';
	import FilterChips from '#lib/FilterChips.svelte';
	import SearchField from '#lib/SearchField.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import type { ChangeKind, ChangeScope } from '#lib/changelog.js';
	import { CHANGE_AREAS } from '#lib/changelogAreas.js';
	import {
		closestDay,
		filterLog,
		scopeCounts,
		tally,
		type LogDay,
		type Tally
	} from '#lib/changelogView.js';
	import { formatDate } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { keepInUrl } from '#lib/navigate.js';
	import { m } from '#lib/paraglide/messages.js';
	import { revealing } from '#lib/reveal.js';
	import { pageKey, shortcuts } from '#lib/shortcuts.svelte.js';
	import { copyText } from '#lib/toast.svelte.js';
	import { whatsNew } from '#lib/whatsNew.svelte.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const latest = $derived(data.days[0].date);
	const byDate = $derived(new Map(data.days.map((day) => [day.date, day])));
	const total = $derived(tally(data.days));
	/** Areas by how much happened in them, so the chips keep their places while filtering. */
	const scopes = $derived([...scopeCounts(data.days)].sort((a, b) => b[1] - a[1]));

	let query = $state('');
	let scope = $state<ChangeScope | 'all'>('all');
	let kind = $state<ChangeKind | 'all'>('all');

	/** The newest day this browser had seen before this visit; null on a first visit. */
	let since = $state<string | null>(null);
	const news = $derived(tally(since ? filterLog(data.days, { after: since }) : []));
	/** Only what is new to this reader. About this browser, so it is not part of the address. */
	let onlyNew = $state(false);

	const after = $derived(onlyNew ? since : null);
	const filtered = $derived(
		query.trim() !== '' || scope !== 'all' || kind !== 'all' || after !== null
	);
	const list = $derived(filterLog(data.days, { query, scope, kind, after }));
	const found = $derived(tally(list));
	const inAreas = $derived(filterLog(data.days, { query, kind, after }));
	const areaCounts = $derived(scopeCounts(inAreas));
	const inKinds = $derived(tally(filterLog(data.days, { query, scope, after })));
	/** What the same words find without the other filters, for when nothing fits. */
	const anywhere = $derived(
		found.all || !query.trim() ? 0 : tally(filterLog(data.days, { query })).all
	);

	function clearFilters(keepQuery = false) {
		if (!keepQuery) query = '';
		scope = 'all';
		kind = 'all';
		onlyNew = false;
	}

	// The log grows every day, so only the first days are rendered until more are asked for.
	const CHUNK = 24;
	let limit = $state(CHUNK);
	const rendered = $derived(list.slice(0, limit));
	/** The rendered days by month, each with what the whole month has to offer. */
	const months = $derived.by(() => {
		const groups: { key: string; days: LogDay[]; counts: Tally }[] = [];
		for (const day of rendered) {
			const key = day.date.slice(0, 7);
			const last = groups.at(-1);
			if (last?.key === key) last.days.push(day);
			else {
				const month = list.filter((other) => other.date.startsWith(key));
				groups.push({ key, days: [day], counts: tally(month) });
			}
		}
		return groups;
	});
	/** "DEC 2026" */
	const monthName = (key: string) => formatDate(`${key}-01`).slice(3);

	/** Days up to this size are open from the start, longer ones say what is in them. */
	const SHORT = 10;
	/** Days the reader opened or closed. */
	let opened = $state<Record<string, boolean>>({});
	const isOpen = (day: LogDay) =>
		opened[day.date] ?? (filtered || day.date === latest || day.changes.length <= SHORT);
	const allOpen = $derived(rendered.every(isOpen));
	function toggleAll() {
		const open = !allOpen;
		opened = Object.fromEntries(list.map((day) => [day.date, open]));
	}
	/** Where the part begins that this reader knows already; a line in the list says so. */
	const known = $derived.by(() => {
		const seen = since;
		if (!seen || !rendered.length || rendered[0].date <= seen) return;
		return rendered.find((day) => day.date <= seen)?.date;
	});
	/** Days shown in full although only some of their changes match. */
	let whole = $state<Record<string, boolean>>({});

	/** Every day for the slider, oldest first, counting only what matches. */
	const bars = $derived.by(() => {
		const matches = new Map(list.map((day) => [day.date, tally([day])]));
		return data.days.toReversed().map(({ date }) => {
			const { added = 0, fixed = 0 } = matches.get(date) ?? {};
			return { date, added, fixed };
		});
	});

	/** The day being read. */
	let at = $state(untrack(() => latest));
	$effect.pre(() => {
		// Another filter starts over at the top of its list.
		void [query, scope, kind, after];
		untrack(() => {
			limit = CHUNK;
			opened = {};
			whole = {};
			at = list[0]?.date ?? latest;
		});
	});

	/** Where the page stands after a jump. The picked day stays the current one until the reader
	 *  scrolls on, although the last days cannot reach the top of the screen. */
	let parked = -1;
	let landed = $state<string | null>(null);
	const element = (date: string) => document.getElementById(`release-${date}`);

	async function jump(date: string, { settled = true, focus = false } = {}) {
		const index = list.findIndex((day) => day.date === date);
		if (index === -1) return;
		// With a few days to spare, or the page would end before the day reaches the top.
		if (index + 8 > limit) limit = list.length;
		at = date;
		landed = null;
		if (settled) opened[date] = true;
		await tick();
		const day = element(date);
		if (!day) return;
		day.scrollIntoView({ block: 'start', behavior: 'instant' });
		parked = window.scrollY;
		if (settled) landed = date;
		if (focus) day.querySelector('summary')?.focus({ preventScroll: true });
	}

	let bar = $state<HTMLElement>();
	/** While the slider is still part of the page, moving the page would pull it away from
	 *  under the finger: then only its text follows, and the page moves on release. */
	function seek(date: string, settled: boolean) {
		const pinned = bar && bar.getBoundingClientRect().top <= parseFloat(getComputedStyle(bar).top);
		if (settled || pinned) void jump(date, { settled });
		else at = date;
	}

	let frame = 0;
	function follow() {
		frame = 0;
		if (Math.abs(window.scrollY - parked) < 2) return;
		parked = -1;
		const first = rendered[0] && element(rendered[0].date);
		if (!first) return;
		const line = parseFloat(getComputedStyle(first).scrollMarginTop) + 8;
		// The last day that has reached the line below the slider.
		let from = 0;
		let to = rendered.length - 1;
		while (from < to) {
			const middle = Math.ceil((from + to) / 2);
			const top = element(rendered[middle].date)?.getBoundingClientRect().top ?? Infinity;
			if (top <= line) from = middle;
			else to = middle - 1;
		}
		at = rendered[from].date;
	}

	$effect(() =>
		shortcuts.register([
			{ keys: ['J'], label: m.changelogOlder },
			{ keys: ['K'], label: m.changelogNewer }
		])
	);
	function onKeydown(event: KeyboardEvent) {
		const key = pageKey(event);
		if (key !== 'j' && key !== 'k') return;
		const index = list.findIndex((day) => day.date === at);
		// Above the first day, J goes to it and not past it.
		const above = element(at)?.getBoundingClientRect().top ?? 0;
		const step = key === 'k' ? -1 : index === 0 && above > window.innerHeight / 3 ? 0 : 1;
		const next = list[index + step];
		if (!next) return;
		event.preventDefault();
		void jump(next.date, { focus: true });
	}

	const copy = (hash = '') => {
		const url = new URL(window.location.href);
		url.hash = hash;
		return copyText(url.href, m.docsLinkCopied(), m.toastCopyFailed());
	};

	/** "yesterday", known only in the browser because the page is built ahead of time. */
	let today = $state('');
	function ago(date: string): string | undefined {
		if (!today) return;
		const days = Math.round((Date.parse(today) - Date.parse(date)) / 86_400_000);
		if (days < 0 || days > 6) return;
		return new Intl.RelativeTimeFormat(localeState.value, { numeric: 'auto' }).format(-days, 'day');
	}

	// The page is built ahead of time, so the address counts only once it is alive.
	onMount(async () => {
		today = new Date().toISOString().slice(0, 10);
		whatsNew.check(data.latestChange);
		since = whatsNew.since;
		whatsNew.seen(data.latestChange);

		const params = new URLSearchParams(window.location.search);
		scope = scopes.find(([name]) => name === params.get('scope'))?.[0] ?? 'all';
		const wanted = params.get('kind');
		kind = wanted === 'added' || wanted === 'fixed' ? wanted : 'all';
		query = params.get('q') ?? '';
		await tick();
		openHash();
	});
	/** A link to a day opens it, or the one before it when nothing changed that day. */
	function openHash() {
		const date = /^#release-(\d{4}-\d{2}-\d{2})/.exec(window.location.hash)?.[1];
		const day =
			date &&
			closestDay(
				list.map((item) => item.date),
				date
			);
		if (day) void jump(day);
	}

	$effect(() => keepInUrl({ q: [query.trim(), ''], scope: [scope, 'all'], kind: [kind, 'all'] }));

	const calm = () =>
		typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
</script>

<svelte:window
	onkeydown={onKeydown}
	onhashchange={openHash}
	onscroll={() => (frame ||= requestAnimationFrame(follow))}
/>

{#key localeState.value}
	<SeoHead title={m.changelogTitle()} description={m.changelogText()} path="/changelog" />

	<main class="mx-auto w-full max-w-5xl min-w-0 px-4 pb-16 sm:px-6">
		<header class="pt-8 pb-4 sm:pt-12">
			<h1
				{@attach revealing({ y: 20 })}
				class="flex items-center gap-3 text-[clamp(1.4rem,7.6vw,1.875rem)] font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl"
			>
				<IconScroll class="size-8 shrink-0 text-[var(--accent)]" aria-hidden="true" />
				{m.changelogTitle()}
			</h1>
			<!-- One line, whoever reads it, so nothing below it moves. -->
			<div class="lead">
				{#if news.all}
					<p class="is-news">
						<strong>
							<IconSparkles class="size-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
							{m.homeUpdateSince()}
						</strong>
						{#if news.added}<span class="tag is-new">
								{m.homeUpdateNew({ count: news.added })}
							</span>{/if}
						{#if news.fixed}<span class="tag">
								{m.homeUpdateFixed({ count: news.fixed })}
							</span>{/if}
					</p>
					<button
						type="button"
						class={['quiet', !onlyNew && 'is-main']}
						onclick={() => (onlyNew = !onlyNew)}
					>
						{onlyNew ? m.changelogEverything() : m.changelogOnlyNew()}
					</button>
				{:else if since}
					<p>
						<IconCheck class="size-5 shrink-0 text-[var(--color-success)]" aria-hidden="true" />
						{m.changelogUpToDate({ date: formatDate(latest) })}
					</p>
				{:else}
					<p>{m.changelogText()}</p>
				{/if}
			</div>

			<div class="controls" role="search">
				<SearchField
					bind:value={query}
					class="min-w-0 grow basis-full sm:basis-72"
					label={m.changelogSearch()}
					found={m.toolsCount({ count: found.all, total: total.all })}
					enterkeyhint="search"
				/>
				<FilterChips
					bind:value={kind}
					small
					label={m.changelogKindLabel()}
					options={[
						{ id: 'all', label: m.changelogAll(), count: inKinds.all },
						{ id: 'added', label: m.changelogAdded(), count: inKinds.added, icon: IconPlus },
						{ id: 'fixed', label: m.changelogFixed(), count: inKinds.fixed, icon: IconWrench }
					]}
				/>
				<div class="min-w-0 basis-full">
					<FilterChips
						bind:value={scope}
						label={m.changelogAreaLabel()}
						options={[
							{ id: 'all', label: m.changelogAll(), count: tally(inAreas).all },
							...scopes.map(([id]) => ({
								id,
								label: CHANGE_AREAS[id].label(),
								count: areaCounts.get(id) ?? 0
							}))
						]}
					/>
				</div>
			</div>
		</header>

		<ChangelogTimeline
			bind:element={bar}
			days={bars}
			{at}
			since={news.all ? since : null}
			onseek={seek}
		/>

		<div class="line">
			<p>
				<span>
					{filtered
						? m.changelogFound({ count: found.all, days: found.days })
						: m.changelogTotal({ count: total.all, days: total.days })}
				</span>
				{#if localeState.value !== 'en'}<span>{m.changelogEnglish()}</span>{/if}
			</p>
			<div class="line-buttons">
				{#if filtered}
					<button type="button" class="quiet" onclick={() => clearFilters()}>
						<IconX class="size-4" aria-hidden="true" />
						<span class="wordy">{m.changelogClear()}</span>
					</button>
				{/if}
				{#if list.length}
					<button type="button" class="quiet" aria-expanded={allOpen} onclick={toggleAll}>
						{#if allOpen}<IconClose class="size-4" aria-hidden="true" />{:else}<IconOpen
								class="size-4"
								aria-hidden="true"
							/>{/if}
						<span class="wordy">{allOpen ? m.changelogCollapseAll() : m.changelogExpandAll()}</span>
					</button>
				{/if}
				<button type="button" class="quiet" onclick={() => copy()}>
					<IconLink class="size-4" aria-hidden="true" />
					<span class="wordy">{m.docsCopyLink()}</span>
				</button>
			</div>
		</div>

		{#each months as group (group.key)}
			<section aria-labelledby="month-{group.key}" class="month">
				<div class="month-head">
					<h2 id="month-{group.key}">{monthName(group.key)}</h2>
					<p>
						{#if group.counts.added}<span>{m.homeUpdateNew({ count: group.counts.added })}</span
							>{/if}
						{#if group.counts.fixed}<span>{m.homeUpdateFixed({ count: group.counts.fixed })}</span
							>{/if}
					</p>
				</div>
				{#each group.days as day (day.date)}
					{const all = $derived(byDate.get(day.date) ?? day)}
					{#if day.date === known}
						<p class="seen">
							<IconCheck class="size-4 shrink-0" aria-hidden="true" />
							{m.changelogSeen()}
						</p>
					{/if}
					<ChangelogDay
						day={whole[day.date] ? all : day}
						rest={whole[day.date] ? 0 : all.changes.length - day.changes.length}
						{query}
						ago={ago(day.date)}
						fresh={since !== null && day.date > since}
						landed={landed === day.date}
						open={isOpen(day)}
						onopen={(open) => (opened[day.date] = open)}
						oncopy={() => copy(`release-${day.date}`)}
						onwhole={() => (whole[day.date] = true)}
					/>
				{/each}
			</section>
		{:else}
			<div class="nothing" in:fade={{ duration: calm() ? 0 : 160 }}>
				<IconSearch class="size-7 text-[var(--accent)]" aria-hidden="true" />
				<p>{m.changelogNoMatches()}</p>
				<div class="flex flex-wrap justify-center gap-2">
					{#if anywhere}
						<button type="button" class="quiet is-main" onclick={() => clearFilters(true)}>
							{m.changelogAnywhere({ count: anywhere })}
						</button>
					{/if}
					<button type="button" class="quiet" onclick={() => clearFilters()}>
						<IconX class="size-4" aria-hidden="true" />
						{m.changelogClear()}
					</button>
				</div>
			</div>
		{/each}

		{#if list.length > limit}
			<div class="mt-8 flex justify-center">
				<button type="button" class="quiet" onclick={() => (limit += CHUNK)}>
					{m.changelogShowOlder()}
					<span class="tabular-nums">({list.length - limit})</span>
				</button>
			</div>
		{/if}

		<SiteFooter />
	</main>
{/key}

<style>
	main {
		/* Where a day starts below the header and the slider. */
		--log-offset: calc(var(--site-header, 4rem) + 6rem);
	}
	.lead {
		display: flex;
		min-height: 2.75rem;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
		margin-top: 0.6rem;
		color: var(--muted);
	}
	.lead p {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.lead .is-news {
		flex-wrap: wrap;
		color: var(--ink);
	}
	.lead strong {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-weight: 800;
		color: var(--strong);
	}
	.tag {
		border-radius: 999px;
		background: var(--bg-2);
		padding: 0.15rem 0.65rem;
		font-size: 0.8125rem;
		font-weight: 700;
	}
	.tag.is-new {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1rem;
		margin-top: 0.9rem;
	}
	.line {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.25rem 1rem;
		margin-top: 0.5rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.line p {
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.75rem;
		font-variant-numeric: tabular-nums;
	}
	.line-buttons {
		display: flex;
		margin-right: -0.5rem;
	}
	/* On a phone the icons have to do; the words stay for screen readers. */
	@media (max-width: 639.98px) {
		.wordy {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
	}
	.quiet {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid transparent;
		border-radius: 999px;
		padding-inline: 0.85rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--muted);
		transition:
			background-color 150ms ease,
			border-color 150ms ease,
			color 150ms ease,
			transform 150ms ease;
	}
	.quiet:hover {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.quiet:active {
		transform: scale(0.97);
	}
	.quiet.is-main {
		border-color: var(--accent);
		color: var(--accent);
	}
	.month {
		display: grid;
		gap: 1.25rem;
		margin-top: 1.75rem;
	}
	.month-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 1rem;
		border-bottom: 1px solid var(--line);
		padding-bottom: 0.4rem;
		font-size: 0.8125rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.month-head p {
		display: flex;
		gap: 0.75rem;
	}
	h2 {
		font-weight: 800;
		letter-spacing: 0.12em;
	}
	.seen {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--muted);
	}
	.seen::before,
	.seen::after {
		content: '';
		height: 1px;
		flex: 1;
		background: var(--line);
	}
	.nothing {
		display: grid;
		justify-items: center;
		gap: 0.9rem;
		margin-top: 2rem;
		border: 1px dashed var(--line);
		border-radius: 1.25rem;
		padding: 2.5rem 1.25rem;
		text-align: center;
		color: var(--muted);
	}
	@media (max-height: 30rem) {
		main {
			--log-offset: calc(var(--site-header, 4rem) + 0.75rem);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.quiet {
			transition: none;
		}
		.quiet:active {
			transform: none;
		}
	}
</style>
