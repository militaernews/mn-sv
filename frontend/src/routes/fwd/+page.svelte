<script lang="ts">
	import IconLink from '~icons/lucide/link';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import IconShare from '~icons/lucide/share-2';
	import IconTrash from '~icons/lucide/trash-2';
	import IconChart from '~icons/lucide/chart-column';
	import IconMouse from '~icons/lucide/mouse-pointer-click';
	import IconExternal from '~icons/lucide/external-link';
	import IconFilter from '~icons/lucide/filter';
	import IconClock from '~icons/lucide/clock';
	import IconAlert from '~icons/lucide/circle-alert';
	import IconTrophy from '~icons/lucide/trophy';
	import IconTrendUp from '~icons/lucide/trending-up';
	import IconTrendDown from '~icons/lucide/trending-down';
	import SeoHead from '#lib/SeoHead.svelte';
	import ToolLogo from '#lib/ToolLogo.svelte';
	import CountUp from '#lib/CountUp.svelte';
	import { reveal } from '#lib/reveal.js';
	import { enhance } from '$app/forms';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { canShare, copyText, shareLink } from '#lib/tool/clipboard.js';
	import { fillDays, filterLinks, maskAddress } from '#lib/fwd/links.js';
	import type { PageData, ActionData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	type Link = Awaited<PageData['links']>[number];
	type Stats = Awaited<PageData['stats']>;

	// Streamed data: keep the last resolved value while a reload (after create or
	// delete) is in flight, so the list never flashes back to a skeleton.
	let links = $state<Link[] | undefined>();
	let stats = $state<Stats | undefined>();
	let linksFailed = $state(false);
	let statsFailed = $state(false);
	$effect(() => {
		let live = true;
		data.links.then(
			(value) => live && ((links = value), (linksFailed = false)),
			() => live && (linksFailed = true)
		);
		data.stats.then(
			(value) => live && ((stats = value), (statsFailed = false)),
			() => live && (statsFailed = true)
		);
		return () => (live = false);
	});

	const ERRORS = {
		fwdInvalidUrl: () => m.fwdInvalidUrl(),
		fwdError: () => m.fwdError(),
		fwdNotYours: () => m.fwdNotYours()
	};

	let creating = $state(false);
	let filter = $state('');
	let copied = $state<string | null>(null);
	let confirmId = $state<number | null>(null);
	let removing = $state<number[]>([]);
	let shareable = $state(false);
	let copyTimer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => {
		shareable = canShare();
	});

	const created = $derived(form && 'created' in form ? form.created : undefined);
	const formError = $derived(
		form && 'error' in form && form.error
			? (ERRORS[form.error as keyof typeof ERRORS] ?? ERRORS.fwdError)()
			: ''
	);
	const keepTarget = $derived(form && 'target' in form ? form.target : '');
	const keepTitle = $derived(form && 'title' in form ? form.title : '');

	const visible = $derived(
		filterLinks(links ?? [], filter).filter((link) => !removing.includes(link.id))
	);
	const clicksById = $derived(new Map((stats?.top ?? []).map((row) => [row.id, row.clicks])));
	const days = $derived(fillDays(stats?.perDay ?? []));
	const maxDay = $derived(Math.max(1, ...days.map((row) => row.clicks)));
	const peakDay = $derived(Math.max(0, ...days.map((row) => row.clicks)));
	/** The bar under the pointer (or clicked), for its popup. */
	let hoverBar = $state<number | null>(null);
	let pinnedBar = $state<number | null>(null);
	const shownBar = $derived(hoverBar ?? pinnedBar);
	/** Roving focus: the bars are one tab stop, arrow keys move between them. */
	let barFocus = $state(0);
	function onBarKey(event: KeyboardEvent, index: number) {
		const last = days.length - 1;
		let next = index;
		if (event.key === 'ArrowLeft') next = Math.max(0, index - 1);
		else if (event.key === 'ArrowRight') next = Math.min(last, index + 1);
		else if (event.key === 'Home') next = 0;
		else if (event.key === 'End') next = last;
		else return;
		event.preventDefault();
		barFocus = next;
		hoverBar = next;
		document.querySelectorAll<HTMLElement>('[data-fwd-bar]')[next]?.focus();
	}
	const recentDays = $derived(days.reduce((sum, row) => sum + row.clicks, 0));
	const maxTop = $derived(Math.max(1, ...(stats?.top ?? []).map((row) => row.clicks)));
	// Deeper figures, all derived from the same stats payload.
	const avgPerDay = $derived(days.length ? recentDays / days.length : 0);
	const busiest = $derived(
		days.reduce(
			(best, row) => (row.clicks > best.clicks ? row : best),
			days[0] ?? { day: '', clicks: 0 }
		)
	);
	const perLink = $derived(stats && stats.links ? stats.clicks / stats.links : 0);
	const weekNow = $derived(days.slice(-7).reduce((sum, row) => sum + row.clicks, 0));
	const weekBefore = $derived(days.slice(0, 7).reduce((sum, row) => sum + row.clicks, 0));
	const trendPct = $derived(
		weekBefore ? Math.round(((weekNow - weekBefore) / weekBefore) * 100) : weekNow ? 100 : 0
	);
	const clickedLinks = $derived(
		new Set((stats?.top ?? []).filter((row) => row.clicks > 0).map((row) => row.id))
	);
	/** The stats list only the top links (capped at 10 by the data API), so "never clicked" is only certain while that list
	 * is shorter than its cap (every clicked link is then in it). */
	const TOP_CAP = 10;
	const neverClicked = $derived(
		(stats?.top.length ?? TOP_CAP) < TOP_CAP
			? (links ?? []).filter((link) => !clickedLinks.has(link.id)).length
			: 0
	);
	/** Stat tiles: numbers only, with an optional second line of context. */
	const tiles = $derived([
		{ label: m.fwdTotalLinks(), value: stats?.links, text: '', icon: IconLink },
		{ label: m.fwdTotalClicks(), value: stats?.clicks, text: '', icon: IconMouse },
		{ label: m.fwdLast14(), value: stats ? recentDays : undefined, text: '', icon: IconClock },
		{
			label: m.fwdAvgPerDay(),
			value: stats ? Number(avgPerDay.toFixed(1)) : undefined,
			text: '',
			icon: IconTrendUp
		},
		{
			label: m.fwdBusiestDay(),
			value: stats ? busiest.clicks : undefined,
			text: busiest.day ? dayLabel(busiest.day, true) : '',
			icon: IconTrophy
		},
		{
			label: m.fwdPerLink(),
			value: stats ? Number(perLink.toFixed(1)) : undefined,
			text: '',
			icon: IconChart
		}
	]);

	const number = (value: number) => new Intl.NumberFormat(localeState.value).format(value);
	function dayLabel(day: string, long = false) {
		return new Intl.DateTimeFormat(localeState.value, {
			day: 'numeric',
			month: long ? 'long' : 'numeric',
			timeZone: 'UTC'
		}).format(new Date(`${day}T00:00:00Z`));
	}
	const dateTime = (ms: number) =>
		new Intl.DateTimeFormat(localeState.value, { dateStyle: 'medium', timeStyle: 'short' }).format(
			ms
		);
	function relative(ms: number) {
		const diff = (ms - Date.now()) / 1000;
		const format = new Intl.RelativeTimeFormat(localeState.value, { numeric: 'auto' });
		const steps: [Intl.RelativeTimeFormatUnit, number][] = [
			['second', 60],
			['minute', 60],
			['hour', 24],
			['day', 30],
			['month', 12],
			['year', Infinity]
		];
		let value = diff;
		for (const [unit, size] of steps) {
			if (Math.abs(value) < size) return format.format(Math.round(value), unit);
			value /= size;
		}
		return '';
	}
	const host = (target: string) => {
		try {
			return new URL(target).hostname.replace(/^www\./, '');
		} catch {
			return target;
		}
	};

	async function copy(text: string) {
		if (!(await copyText(text))) return;
		copied = text;
		clearTimeout(copyTimer);
		copyTimer = setTimeout(() => (copied = null), 1600);
	}
</script>

{#snippet copyButton(short: string, primary = false, compact = false)}
	<button
		type="button"
		onclick={() => copy(short)}
		aria-label={compact ? m.fwdCopy() : undefined}
		class="btn btn-sm min-h-11 rounded-full {primary ? 'btn-primary' : 'btn-outline'}"
	>
		{#if copied === short}
			<IconCheck class="size-4" aria-hidden="true" />
			{#if !compact}<span class="hidden sm:inline">{m.fwdCopied()}</span>{/if}
		{:else}
			<IconCopy class="size-4" aria-hidden="true" />
			{#if !compact}<span class="hidden sm:inline">{m.fwdCopy()}</span>{/if}
		{/if}
	</button>
{/snippet}

{#snippet shareButton(short: string, title: string, compact = false)}
	{#if shareable}
		<button
			type="button"
			onclick={() => shareLink(short, title)}
			aria-label={compact ? m.fwdShare() : undefined}
			class="btn btn-outline btn-sm min-h-11 rounded-full"
		>
			<IconShare class="size-4" aria-hidden="true" />
			{#if !compact}<span class="hidden sm:inline">{m.fwdShare()}</span>{/if}
		</button>
	{/if}
{/snippet}

{#key localeState.value}
	<SeoHead title={m.fwdTitle()} description={m.fwdText()} path="/fwd" />

	<main class="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
		<header class="max-w-2xl" use:reveal={{ y: 18 }}>
			<ToolLogo id="fwd" />
			<h1 class="mt-4 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
				{m.fwdTitle()}
			</h1>
			<p class="mt-3 text-base leading-relaxed text-[var(--muted)]">{m.fwdText()}</p>
		</header>

		<div class="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
			<div class="flex min-w-0 flex-col gap-6">
				<section
					aria-labelledby="create-title"
					class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-sm sm:p-6"
					use:reveal={{ y: 16, delay: 60 }}
				>
					<h2
						id="create-title"
						class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]"
					>
						<IconLink class="size-5 text-[var(--accent)]" aria-hidden="true" />
						{m.fwdShorten()}
					</h2>
					<form
						method="POST"
						action="?/create"
						use:enhance={() => {
							creating = true;
							return async ({ update }) => {
								await update();
								creating = false;
							};
						}}
						class="mt-4 grid gap-3 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_auto] sm:items-end"
					>
						<label class="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
							{m.fwdTarget()}
							<input
								name="target"
								type="text"
								inputmode="url"
								autocomplete="url"
								autocapitalize="off"
								spellcheck="false"
								required
								value={keepTarget}
								placeholder="https://…"
								aria-invalid={form && 'error' in form && form.error === 'fwdInvalidUrl'}
								aria-describedby={formError ? 'fwd-form-error' : undefined}
								class="input h-11 w-full rounded-xl border-[var(--line)] bg-[var(--bg-2)] text-sm font-normal text-[var(--ink)]"
							/>
						</label>
						<label class="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
							<span>
								{m.fwdTitleField()}
								<span class="font-normal">({m.fwdOptional()})</span>
							</span>
							<input
								name="title"
								maxlength="200"
								value={keepTitle}
								placeholder={m.fwdTitlePlaceholder()}
								class="input h-11 w-full rounded-xl border-[var(--line)] bg-[var(--bg-2)] text-sm font-normal text-[var(--ink)]"
							/>
						</label>
						<button
							type="submit"
							disabled={creating}
							class="btn min-h-11 rounded-full border-none bg-[var(--accent)] px-5 text-[var(--accent-ink)] hover:brightness-110"
						>
							{#if creating}
								<span class="loading loading-sm loading-spinner" aria-hidden="true"></span>
							{:else}
								<IconLink class="size-4" aria-hidden="true" />
							{/if}
							{m.fwdShorten()}
						</button>
					</form>
					<p class="mt-2 text-xs text-[var(--muted)]">{m.fwdFormHint()}</p>

					<div aria-live="polite">
						{#if formError}
							<p
								id="fwd-form-error"
								class="mt-4 flex items-start gap-2 rounded-xl border border-error/50 bg-error/10 p-3 text-sm text-[var(--ink)]"
							>
								<IconAlert class="mt-0.5 size-4 shrink-0 text-error" aria-hidden="true" />
								{formError}
							</p>
						{:else if created}
							<div
								class="mt-4 flex items-start gap-3 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] p-4 shadow-sm ring-1 ring-[var(--accent)]/25"
								role="status"
							>
								<span
									class="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)]"
								>
									<IconCheck class="size-4" aria-hidden="true" />
								</span>
								<div class="min-w-0 flex-1">
									<p class="text-sm font-bold text-[var(--strong)]">
										{m.fwdCreated()}: {created.title}
									</p>
									<div class="mt-2 flex flex-wrap items-center gap-2">
										<code
											class="min-w-0 rounded-lg bg-[var(--code)] px-2.5 py-1.5 text-sm break-all text-[var(--accent)]"
											>{created.short}</code
										>
										{@render copyButton(created.short, true)}
										{@render shareButton(created.short, created.title)}
									</div>
								</div>
							</div>
						{/if}
					</div>
				</section>

				<section
					aria-labelledby="links-title"
					class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-sm sm:p-6"
					aria-busy={links === undefined && !linksFailed}
					use:reveal={{ y: 16, delay: 120 }}
				>
					<div class="flex flex-wrap items-center justify-between gap-3">
						<h2 id="links-title" class="text-lg font-extrabold text-[var(--strong)]">
							{m.fwdLinks()}
							{#if links?.length}
								<span class="ml-1 text-sm font-semibold text-[var(--muted)]"
									>{number(links.length)}</span
								>
							{/if}
							{#if links?.length && neverClicked > 0}
								<span
									class="ml-2 inline-flex items-center rounded-full bg-[var(--bg-2)] px-2 py-0.5 text-xs font-semibold text-[var(--muted)]"
								>
									{m.fwdNeverClicked({ count: neverClicked })}
								</span>
							{/if}
						</h2>
						{#if (links?.length ?? 0) > 3}
							<div class="relative w-full sm:w-64">
								<IconFilter
									class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[var(--muted)]"
									aria-hidden="true"
								/>
								<label class="sr-only" for="fwd-filter">{m.fwdFilter()}</label>
								<input
									id="fwd-filter"
									bind:value={filter}
									type="search"
									autocomplete="off"
									placeholder={m.fwdFilter()}
									class="input h-11 w-full rounded-full border-[var(--line)] bg-[var(--bg-2)] pl-10 text-sm"
								/>
							</div>
						{/if}
					</div>

					{#if linksFailed}
						<p class="mt-4 flex items-center gap-2 text-sm text-[var(--muted)]">
							<IconAlert class="size-4 text-error" aria-hidden="true" />
							{m.fwdLoadError()}
						</p>
					{:else if links === undefined}
						<ul class="mt-4 divide-y divide-[var(--line)]" aria-label={m.fwdLoading()}>
							{#each [0, 1, 2] as row (row)}
								<li class="flex items-center gap-3 py-3">
									<div class="flex-1 space-y-2">
										<div class="h-4 w-2/5 animate-pulse rounded bg-[var(--bg-2)]"></div>
										<div class="h-3 w-3/5 animate-pulse rounded bg-[var(--bg-2)]"></div>
									</div>
									<div class="h-11 w-24 animate-pulse rounded-full bg-[var(--bg-2)]"></div>
								</li>
							{/each}
						</ul>
					{:else if !links.length}
						<div
							class="mt-4 rounded-xl border border-dashed border-[var(--line)] bg-[var(--bg-2)]/40 p-8 text-center"
						>
							<span
								class="mx-auto grid size-12 place-items-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]"
							>
								<IconLink class="size-5" aria-hidden="true" />
							</span>
							<p class="mt-3 text-sm text-[var(--muted)]">{m.fwdNoLinks()}</p>
							<a class="btn btn-ghost btn-sm mt-3 rounded-full" href="#create-title"
								>{m.fwdShorten()}</a
							>
						</div>
					{:else if !visible.length}
						<div
							class="mt-4 rounded-xl border border-dashed border-[var(--line)] bg-[var(--bg-2)]/40 p-8 text-center"
						>
							<span
								class="mx-auto grid size-12 place-items-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]"
							>
								<IconFilter class="size-5" aria-hidden="true" />
							</span>
							<p class="mt-3 text-sm text-[var(--muted)]">{m.fwdNoMatch()}</p>
							<button
								type="button"
								class="btn btn-ghost btn-sm mt-3 rounded-full"
								onclick={() => (filter = '')}>{m.fwdClearFilter()}</button
							>
						</div>
					{:else}
						<ul class="mt-4 divide-y divide-[var(--line)]">
							{#each visible as link (link.id)}
								{@const clicks = clicksById.get(link.id)}
								<li class="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:gap-3">
									<div class="min-w-0 flex-1">
										<a
											href={link.target}
											target="_blank"
											rel="noopener noreferrer"
											class="inline-flex max-w-full items-center gap-1.5 font-semibold text-[var(--strong)] hover:text-[var(--accent)]"
										>
											<span class="truncate">{link.title}</span>
											<IconExternal class="size-3.5 shrink-0 opacity-60" aria-hidden="true" />
										</a>
										<p class="truncate text-xs text-[var(--muted)]" title={link.target}>
											{host(link.target)} · {link.target}
										</p>
										<p
											class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--muted)]"
										>
											<button
												type="button"
												class="inline-flex items-center gap-1 rounded bg-[var(--code)] px-1.5 py-0.5 font-mono text-[var(--accent)] transition-colors hover:text-[var(--strong)]"
												title={link.short}
												onclick={() => copy(link.short)}
											>
												{link.short.replace(/^https?:\/\//, '')}
												{#if copied === link.short}
													<IconCheck class="size-3" aria-hidden="true" />
												{/if}
											</button>
											<span title={dateTime(link.createdAt)}>{relative(link.createdAt)}</span>
											{#if clicks !== undefined}
												<span class="inline-flex items-center gap-1">
													<IconMouse class="size-3" aria-hidden="true" />
													{m.fwdClickCount({ count: number(clicks) })}
												</span>
											{/if}
										</p>
									</div>
									<div class="flex flex-wrap items-center gap-2">
										{@render copyButton(link.short, false, true)}
										{@render shareButton(link.short, link.title, true)}
										{#if confirmId === link.id}
											<form
												method="POST"
												action="?/delete"
												use:enhance={() => {
													removing = [...removing, link.id];
													confirmId = null;
													return async ({ result, update }) => {
														if (result.type !== 'success') {
															removing = removing.filter((id) => id !== link.id);
														}
														await update();
													};
												}}
												class="flex items-center gap-2"
											>
												<input type="hidden" name="id" value={link.id} />
												<button
													type="submit"
													class="btn btn-sm min-h-11 rounded-full border-none bg-error text-error-content"
												>
													<IconTrash class="size-4" aria-hidden="true" />
													{m.fwdConfirmDelete()}
												</button>
												<button
													type="button"
													class="btn btn-ghost btn-sm min-h-11 rounded-full"
													onclick={() => (confirmId = null)}
												>
													{m.fwdCancel()}
												</button>
											</form>
										{:else}
											<button
												type="button"
												onclick={() => (confirmId = link.id)}
												aria-label="{m.fwdDelete()}: {link.title}"
												class="btn btn-outline btn-sm min-h-11 min-w-11 rounded-full hover:border-error hover:bg-transparent hover:text-error"
											>
												<IconTrash class="size-4" aria-hidden="true" />
											</button>
										{/if}
									</div>
								</li>
							{/each}
						</ul>
					{/if}
				</section>
			</div>

			<aside class="flex min-w-0 flex-col gap-6" aria-labelledby="stats-title">
				<section
					class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-sm"
					aria-busy={stats === undefined && !statsFailed}
				>
					<h2
						id="stats-title"
						class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]"
					>
						<IconChart class="size-5 text-[var(--accent)]" aria-hidden="true" />
						{m.fwdStats()}
					</h2>
					<p class="mt-1 text-xs text-[var(--muted)]">{m.fwdStatsScope()}</p>

					{#if statsFailed}
						<p class="mt-4 text-sm text-[var(--muted)]">{m.fwdLoadError()}</p>
					{:else}
						<dl class="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
							{#each tiles as tile (tile.label)}
								{@const Icon = tile.icon}
								<div
									class="relative rounded-xl bg-[var(--bg-2)] p-3 transition-colors hover:bg-[var(--accent-soft)]"
								>
									<Icon
										class="absolute top-2 right-2 size-3.5 text-[var(--accent)] opacity-70"
										aria-hidden="true"
									/>
									<dt class="text-[0.7rem] leading-tight text-[var(--muted)]">{tile.label}</dt>
									<dd class="mt-1 text-xl font-extrabold text-[var(--strong)] tabular-nums">
										{#if tile.value === undefined}
											<span class="inline-block h-6 w-10 animate-pulse rounded bg-[var(--card)]"
											></span>
										{:else}
											<CountUp value={tile.value} format={number} />
											{#if tile.text}
												<span class="mt-0.5 block text-[0.65rem] font-semibold text-[var(--muted)]"
													>{tile.text}</span
												>
											{/if}
										{/if}
									</dd>
								</div>
							{/each}
						</dl>

						<h3 class="mt-5 text-sm font-bold text-[var(--strong)]">{m.fwdClicksPerDay()}</h3>
						<div class="relative mt-3">
							<div
								class="pointer-events-none absolute inset-0 flex flex-col justify-between"
								aria-hidden="true"
							>
								{#each [0, 1, 2, 3] as line (line)}
									<span class="border-t border-[var(--line)]/60"></span>
								{/each}
							</div>
							<div
								class="relative flex h-32 items-end gap-1"
								role="img"
								aria-label={m.fwdChartSummary({
									total: number(recentDays),
									peak: number(peakDay)
								})}
								onpointerleave={() => (hoverBar = null)}
							>
								{#each days as row, index (row.day)}
									<div
										class="group flex h-full flex-1 flex-col justify-end"
										role="button"
										data-fwd-bar={index}
										tabindex={index === barFocus ? 0 : -1}
										aria-pressed={pinnedBar === index}
										aria-label="{dayLabel(row.day, true)}: {m.fwdClickCount({
											count: number(row.clicks)
										})}"
										onpointerenter={() => (hoverBar = index)}
										onclick={() => (pinnedBar = pinnedBar === index ? null : index)}
										onkeydown={(event) => {
											if (event.key === 'Enter' || event.key === ' ') {
												event.preventDefault();
												pinnedBar = pinnedBar === index ? null : index;
												return;
											}
											onBarKey(event, index);
										}}
										onfocus={() => ((barFocus = index), (hoverBar = index))}
										onblur={() => (hoverBar = null)}
									>
										<div
											class="w-full rounded-t transition-[height] duration-300 group-hover:brightness-125 motion-reduce:transition-none {row.clicks ===
												peakDay && peakDay > 0
												? 'bg-[var(--strong)]'
												: row.clicks
													? 'bg-[var(--accent)]'
													: 'bg-[var(--line)]'}"
											style:height="{stats ? Math.max(3, (row.clicks / maxDay) * 100) : 3}%"
										></div>
									</div>
								{/each}
							</div>
							{#if shownBar != null && days[shownBar]}
								<div
									class="pointer-events-none absolute top-0 z-10 rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 py-1.5 text-xs shadow-lg"
									style:left="{((shownBar + 0.5) / days.length) * 100}%"
									style:transform="translateX(-{((shownBar + 0.5) / days.length) * 100}%)"
								>
									<p class="font-semibold text-[var(--strong)]">
										{dayLabel(days[shownBar].day, true)}
									</p>
									<p class="mt-0.5 flex items-center gap-1.5 text-[var(--muted)]">
										<span class="size-2 rounded-sm bg-[var(--accent)]" aria-hidden="true"></span>
										{m.fwdClickCount({ count: number(days[shownBar].clicks) })}
									</p>
								</div>
							{/if}
						</div>
						<div
							class="mt-1 flex justify-between text-[0.65rem] text-[var(--muted)]"
							aria-hidden="true"
						>
							<span>{dayLabel(days[0].day)}</span>
							<span>{dayLabel(days[days.length - 1].day)}</span>
						</div>
						{#if stats}
							<p
								class="mt-2 flex items-center gap-1.5 text-xs font-bold {trendPct >= 0
									? 'text-[var(--color-success)]'
									: 'text-[var(--color-warning)]'}"
							>
								{#if trendPct >= 0}
									<IconTrendUp class="size-3.5" aria-hidden="true" />
								{:else}
									<IconTrendDown class="size-3.5" aria-hidden="true" />
								{/if}
								{Math.abs(trendPct)}%
								<span class="font-semibold text-[var(--muted)]">{m.fwdVsPrevWeek()}</span>
							</p>
						{/if}
					{/if}
				</section>

				{#if stats?.top.length}
					<section
						aria-labelledby="top-title"
						class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-sm"
					>
						<h2
							id="top-title"
							class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]"
						>
							<IconTrophy class="size-5 text-[var(--accent)]" aria-hidden="true" />
							{m.fwdTopLinks()}
						</h2>
						<ol class="mt-3 flex flex-col gap-2">
							{#each stats.top as row, i (row.id)}
								<li class="relative overflow-hidden rounded-xl bg-[var(--bg-2)] px-3 py-2 text-sm">
									<span
										class="absolute inset-y-0 left-0 bg-[var(--accent-soft)] transition-[width] duration-500 motion-reduce:transition-none"
										style:width="{(row.clicks / maxTop) * 100}%"
										aria-hidden="true"
									></span>
									<span class="relative flex items-center justify-between gap-3">
										<span class="flex min-w-0 items-center gap-2">
											<span
												class="grid size-6 shrink-0 place-items-center rounded-full text-[0.7rem] font-bold {i <
												3
													? 'bg-[var(--accent)] text-[var(--accent-ink)]'
													: 'bg-[var(--card)] text-[var(--muted)]'}">{i + 1}</span
											>
											<span class="min-w-0 truncate text-[var(--ink)]" title={row.target}
												>{row.title}</span
											>
										</span>
										<span class="shrink-0 text-right">
											<span class="block font-bold text-[var(--accent)] tabular-nums"
												>{m.fwdClickCount({ count: number(row.clicks) })}</span
											>
											<span class="block text-[0.65rem] text-[var(--muted)] tabular-nums"
												>{stats.clicks ? Math.round((row.clicks / stats.clicks) * 100) : 0}%</span
											>
										</span>
									</span>
								</li>
							{/each}
						</ol>
					</section>
				{/if}

				{#if stats?.recent.length}
					<section
						aria-labelledby="recent-title"
						class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-sm"
					>
						<h2
							id="recent-title"
							class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]"
						>
							<IconClock class="size-5 text-[var(--accent)]" aria-hidden="true" />
							{m.fwdRecent()}
						</h2>
						<ul class="mt-3 flex flex-col gap-1.5 text-sm">
							{#each stats.recent.slice(0, 8) as click, index (index)}
								<li
									class="group -mx-2 flex items-center justify-between gap-3 rounded-lg py-1.5 pr-2 pl-7 transition-colors hover:bg-[var(--bg-2)]"
								>
									<span
										class="relative before:absolute before:top-1.5 before:-left-4 before:size-1.5 before:rounded-full before:bg-[var(--accent)] before:opacity-60 group-hover:before:opacity-100 {index <
										stats.recent.slice(0, 8).length - 1
											? 'after:absolute after:top-4 after:-left-[13px] after:h-4 after:w-px after:bg-[var(--line)]'
											: ''}"
										aria-hidden="true"
									></span>
									<div class="min-w-0 flex-1">
										<span class="block truncate text-[var(--ink)]">{click.title}</span>
										{#if click.address}
											<span class="block truncate font-mono text-[0.7rem] text-[var(--muted)]"
												>{maskAddress(click.address)}</span
											>
										{/if}
									</div>
									<time
										class="shrink-0 rounded-full bg-[var(--bg-2)] px-2 py-0.5 text-[0.65rem] font-semibold text-[var(--muted)] tabular-nums"
										datetime={new Date(click.at).toISOString()}
										title={dateTime(click.at)}>{relative(click.at)}</time
									>
								</li>
							{/each}
						</ul>
					</section>
				{/if}
			</aside>
		</div>
	</main>
{/key}
