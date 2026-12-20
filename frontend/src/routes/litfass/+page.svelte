<script lang="ts">
	import IconPlus from '~icons/lucide/plus';
	import IconPencil from '~icons/lucide/pencil';
	import IconTrash2 from '~icons/lucide/trash-2';
	import IconCopy from '~icons/lucide/copy';
	import IconEye from '~icons/lucide/eye';
	import IconMousePointerClick from '~icons/lucide/mouse-pointer-click';
	import IconGift from '~icons/lucide/gift';
	import IconChart from '~icons/lucide/chart-no-axes-column-increasing';
	import IconLayoutGrid from '~icons/lucide/layout-grid';
	import IconMapPin from '~icons/lucide/map-pinned';
	import IconNewspaper from '~icons/fluent-emoji/newspaper';
	import IconSparkles from '~icons/lucide/sparkles';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconDownload from '~icons/lucide/download';
	import IconStar from '~icons/lucide/star';
	import IconBookOpen from '~icons/lucide/book-open';
	import IconPause from '~icons/lucide/pause';
	import IconPlay from '~icons/lucide/play';
	import IconLink from '~icons/lucide/link';
	import IconMore from '~icons/lucide/ellipsis';
	import IconUsers from '~icons/lucide/users';
	import IconSearch from '~icons/lucide/search';
	import IconCheck from '~icons/lucide/check';
	import SeoHead from '#lib/SeoHead.svelte';
	import Gate from '#lib/litfass/Gate.svelte';
	import FwdManager from '#lib/fwd/FwdManager.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { chartDate, spansYears } from '#lib/trend.js';
	import { call, problem } from '#lib/litfass/api.js';
	import { fromAd, toPayload } from '#lib/litfass/adForm.js';
	import { t } from '#lib/litfass/i18n.js';
	import type { Events, ManagedAd, Me, Publisher, Stats } from '#lib/litfass/types.js';
	import type { ActionData, PageData } from './$types';
	import { httpUrl } from '#lib/safeUrl.js';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	const ready = $derived(data.signedIn && data.configured);

	let me = $state<Me | null>(null);
	let ads = $state<ManagedAd[]>([]);
	let publishers = $state<Publisher[]>([]);
	let stats = $state<Stats | null>(null);
	let loaded = $state(false);
	let days = $state<7 | 30 | 90>(30);
	let visible = $state({ view: true, click: true, reward: true });
	type Tab = 'ads' | 'placements' | 'stats' | 'links';
	let tab = $state<Tab>('ads');
	let query = $state('');
	let status = $state<'all' | 'live' | 'paused'>('all');
	let sort = $state<'name' | 'views' | 'clicks' | 'ctr'>('views');
	let copiedKey = $state('');
	let prices = $state<Record<number, string>>({});
	let error = $state('');
	let notice = $state('');
	let busy = $state(false);
	let confirmId = $state<string | null>(null);
	/** The advert whose action menu is open, if any. */
	let menuId = $state<string | null>(null);

	async function reload() {
		const [identity, adverts, placements, overview] = await Promise.all([
			call<Me>('me'),
			call<{ ads: ManagedAd[] }>('list_ads'),
			call<{ publishers: Publisher[] }>('publishers'),
			call<{ stats: Stats }>('stats', { days })
		]);
		me = identity;
		ads = adverts.ads;
		publishers = placements.publishers;
		stats = overview.stats;
	}

	/** Run one manager action and show its outcome. */
	async function run(action: () => Promise<unknown>, done = '') {
		busy = true;
		error = '';
		notice = '';
		try {
			await action();
			await reload();
			notice = done;
		} catch (cause) {
			error = problem(cause, t);
		} finally {
			busy = false;
		}
	}

	// Keep the open tab in the URL hash, so reloads and shared links return to it.
	$effect(() => {
		const fromHash = location.hash.slice(1) as Tab;
		if (TAB_IDS.includes(fromHash)) tab = fromHash;
	});

	function openTab(next: Tab) {
		tab = next;
		history.replaceState(history.state, '', `#${next}`);
	}

	/** Roving focus: arrows, Home and End move between the tabs. */
	function onTabKey(event: KeyboardEvent) {
		const index = TAB_IDS.indexOf(tab);
		let next = index;
		if (event.key === 'ArrowRight') next = (index + 1) % TAB_IDS.length;
		else if (event.key === 'ArrowLeft') next = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
		else if (event.key === 'Home') next = 0;
		else if (event.key === 'End') next = TAB_IDS.length - 1;
		else return;
		event.preventDefault();
		openTab(TAB_IDS[next]);
		document.getElementById(`lf-tab-${TAB_IDS[next]}`)?.focus();
	}

	$effect(() => {
		if (!ready) return;
		reload()
			.catch((cause) => (error = problem(cause, t)))
			.finally(() => (loaded = true));
	});

	const remove = (ad: ManagedAd) =>
		run(() => call('delete_ad', { id: ad.id }), t('deleted')).then(() => (confirmId = null));
	const boost = (ad: ManagedAd) => run(() => call('boost_ad', { id: ad.id }), t('boosted'));
	const setPublisher = (publisher: Publisher, fields: Record<string, unknown>) =>
		run(() => call('set_publisher', { id: publisher.id, ...fields }));

	function savePrice(publisher: Publisher) {
		const value = Number(prices[publisher.id] ?? publisher.price_per_click ?? 1);
		if (!Number.isFinite(value) || value < 0) return;
		run(() => call('set_publisher', { id: publisher.id, price_per_click: value }), t('priceSaved'));
	}

	const togglePause = (ad: ManagedAd) =>
		run(
			() => call('update_ad', { ...toPayload(fromAd(ad), ad.id), paused: !ad.paused }),
			ad.paused ? t('adResumed') : t('adPaused')
		);
	const duplicate = (ad: ManagedAd) =>
		run(() => call('create_ad', { ...toPayload(fromAd(ad)), paused: true }), t('duplicated'));

	let copyTimer: ReturnType<typeof setTimeout> | undefined;
	async function copyKey(publisher: Publisher) {
		try {
			await navigator.clipboard.writeText(publisher.key);
		} catch {
			return;
		}
		copiedKey = publisher.key;
		clearTimeout(copyTimer);
		copyTimer = setTimeout(() => (copiedKey = ''), 2000);
	}

	/** Where an advert stands right now: paused, not started, past its end, or live. */
	function adState(ad: ManagedAd): 'paused' | 'scheduled' | 'ended' | 'live' {
		if (ad.paused) return 'paused';
		const now = Date.now();
		if (ad.start && Date.parse(ad.start) > now) return 'scheduled';
		if (ad.end && Date.parse(ad.end) < now) return 'ended';
		return 'live';
	}
	const STATE_CLASS = {
		paused: 'text-[var(--muted)]',
		scheduled: 'text-info',
		ended: 'text-[var(--muted)]',
		live: 'text-success'
	} as const;

	async function setDays(value: 7 | 30 | 90) {
		days = value;
		await run(async () => {});
	}

	/** Change against the previous period in percent; null when there was nothing before. */
	const delta = (current: number, previous: number) =>
		previous ? Math.round(((current - previous) / previous) * 100) : current ? null : 0;
	const title = (ad: ManagedAd) =>
		ad.text?.[localeState.value]?.title ?? ad.text?.en?.title ?? ad.id;
	const number = (value: number) => value.toLocaleString(localeState.value);

	const metrics = $derived(new Map((stats?.ads ?? []).map((row) => [row.id, row])));

	const shown = $derived.by(() => {
		const needle = query.trim().toLowerCase();
		const metric = (ad: ManagedAd, key: 'views' | 'clicks' | 'ctr') =>
			metrics.get(ad.id)?.[key] ?? 0;
		return ads
			.filter(
				(ad) =>
					status === 'all' || (status === 'paused' ? Boolean(ad.paused) : adState(ad) === 'live')
			)
			.filter(
				(ad) =>
					!needle ||
					[title(ad), ad.url, ad.id, ...(ad.categories ?? [])].some((field) =>
						String(field).toLowerCase().includes(needle)
					)
			)
			.sort((a, b) =>
				sort === 'name' ? title(a).localeCompare(title(b)) : metric(b, sort) - metric(a, sort)
			);
	});

	const lines = $derived.by(() => {
		const series = stats?.series ?? [];
		const max = Math.max(1, ...series.flatMap((day) => [day.view, day.click, day.reward]));
		const points = (key: keyof Events) =>
			series
				.map(
					(day, index) =>
						`${series.length < 2 ? 50 : (index / (series.length - 1)) * 100},${100 - (day[key] / max) * 100}`
				)
				.join(' ');
		return { view: points('view'), click: points('click'), reward: points('reward') };
	});

	const tiles = $derived(
		stats
			? [
					{
						icon: IconEye,
						label: t('views'),
						value: number(stats.totals.view),
						change: delta(stats.totals.view, stats.previous.view)
					},
					{
						icon: IconMousePointerClick,
						label: t('clicks'),
						value: number(stats.totals.click),
						change: delta(stats.totals.click, stats.previous.click)
					},
					{
						icon: IconGift,
						label: t('rewarded'),
						value: number(stats.totals.reward),
						change: delta(stats.totals.reward, stats.previous.reward)
					},
					{
						icon: IconChart,
						label: t('avgCtr'),
						value: `${stats.ctr}%`,
						// CTR is already a rate, so its change is in percentage points.
						change: Math.round((stats.ctr - stats.previousCtr) * 10) / 10,
						unit: 'pp'
					}
				]
			: []
	);

	/** The one thing worth doing next, or null when nothing needs attention. */
	const nextStep = $derived(
		publishers.length === 0
			? { href: '/docs/litfass', icon: IconMapPin, text: 'stepNoPlacement' as const }
			: ads.length === 0
				? { href: '/litfass/new', icon: IconPlus, text: 'stepNoAds' as const }
				: stats && stats.ctr < 2
					? { href: '/litfass/new', icon: IconSparkles, text: 'stepLowCtr' as const }
					: null
	);

	function exportCsv() {
		const rows = [
			['day', 'views', 'clicks', 'rewards'],
			...(stats?.series ?? []).map((day) => [day.day, day.view, day.click, day.reward])
		];
		const blob = new Blob([rows.map((row) => row.join(',')).join('\n')], { type: 'text/csv' });
		const url = URL.createObjectURL(blob);
		const link = document.createElement('a');
		link.href = url;
		link.download = `litfass-stats-${days}d.csv`;
		link.click();
		// Some browsers start the download after this tick; free the URL afterwards.
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}

	const TABS = [
		{ id: 'ads', icon: IconLayoutGrid, label: 'tabsAds' },
		{ id: 'placements', icon: IconMapPin, label: 'tabsPlacements' },
		{ id: 'stats', icon: IconChart, label: 'tabsStats' },
		{ id: 'links', icon: IconLink, label: 'tabsLinks' }
	] as const;
	// Short links are only offered to accounts with the apps right.
	const tabs = $derived(TABS.filter((item) => item.id !== 'links' || data.canLinks));
	const TAB_IDS = $derived(tabs.map((item) => item.id) as Tab[]);
	const SERIES = [
		{ key: 'view', label: 'viewsSeries', colour: 'var(--accent)' },
		{ key: 'click', label: 'clicksSeries', colour: '#e5484d' },
		{ key: 'reward', label: 'rewardSeries', colour: '#e8b13a' }
	] as const;
	const pill = 'rounded-full border border-[var(--line)] px-2.5 py-0.5 text-xs font-semibold';
</script>

<svelte:head><meta name="robots" content="noindex" /></svelte:head>

{#key localeState.value}
	<SeoHead title={t('managerTitle')} description={t('introText')} path="/litfass" />

	<main class="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
		<header class="flex flex-wrap items-start justify-between gap-4">
			<div class="min-w-0">
				<p class="lf-eyebrow">{t('advertLabel')}</p>
				<h1 class="mt-1 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
					{t('managerTitle')}
				</h1>
				<p class="mt-2 max-w-xl text-sm leading-relaxed text-[var(--muted)]">{t('introText')}</p>
			</div>
			<div class="flex flex-wrap items-center gap-2">
				<a class="btn btn-outline btn-sm min-h-11 rounded-full" href="/docs/litfass">
					<IconBookOpen class="size-4" aria-hidden="true" />
					{t('guide')}
				</a>
				{#if ready}
					<a class="btn btn-primary btn-sm min-h-11 rounded-full" href="/litfass/new">
						<IconPlus class="size-4" aria-hidden="true" />
						{t('newAdvert')}
					</a>
				{/if}
			</div>
		</header>

		<Gate signedIn={data.signedIn} configured={data.configured} next="/litfass">
			{#if me}
				<section class="lf-account" aria-label={t('signedInAs')}>
					<span class="flex min-w-0 items-center gap-2.5">
						<span class="lf-avatar" aria-hidden="true"
							>{(me.user.first_name ?? me.user.username ?? String(me.user.id))
								.slice(0, 1)
								.toUpperCase()}</span
						>
						<span class="min-w-0">
							<span
								class="block text-[0.7rem] font-semibold tracking-wide text-[var(--muted)] uppercase"
								>{t('signedInAs')}</span
							>
							<strong class="block truncate text-sm text-[var(--strong)]"
								>{me.user.first_name ?? me.user.id}</strong
							>
						</span>
						{#if me.admin}
							<span
								class="badge badge-sm border-none bg-[var(--accent-soft)] font-bold text-[var(--accent)]"
								>{t('admin')}</span
							>
						{/if}
					</span>
					<span class="flex flex-wrap items-center gap-2 text-xs">
						<span class="lf-chip">
							<IconSparkles class="size-3.5" aria-hidden="true" />
							<strong class="tabular-nums">{me.stars ?? 0}</strong>
							{t('starsBalance')}
						</span>
						<span class="lf-chip">
							<IconGift class="size-3.5" aria-hidden="true" />
							<strong class="tabular-nums">{me.earnings ?? 0}</strong>
							{t('earnings')}
						</span>
						{#if data.hasTelegram}
							<a
								class="lf-chip lf-chip-link"
								href="https://t.me/litfass_advertisement_bot?start=stars"
								target="_blank"
								rel="noreferrer"
								>{t('buyStars')}<IconArrowRight class="size-3.5" aria-hidden="true" /></a
							>
						{:else}
							<span class="text-[var(--muted)]">{t('starsNeedTelegram')}</span>
						{/if}
					</span>
				</section>
			{/if}

			{#if error}
				<p class="mt-4 alert text-sm alert-error" role="alert">{error}</p>
			{/if}
			{#if notice}
				<p class="mt-4 alert text-sm alert-success" role="status">{notice}</p>
			{/if}

			<div class="lf-tabs-scroll mt-5">
				<div role="tablist" class="lf-tabs" aria-label={t('managerTitle')}>
					{#each tabs as item (item.id)}
						{const count = $derived(
							item.id === 'ads' ? ads.length : item.id === 'placements' ? publishers.length : null
						)}
						<button
							type="button"
							role="tab"
							id="lf-tab-{item.id}"
							aria-controls="lf-panel-{item.id}"
							aria-selected={tab === item.id}
							tabindex={tab === item.id ? 0 : -1}
							class="lf-tab"
							class:is-active={tab === item.id}
							onclick={() => openTab(item.id)}
							onkeydown={onTabKey}
						>
							<item.icon class="size-4" aria-hidden="true" />
							{t(item.label)}
							{#if count != null}
								<span class="lf-tab-count">{count}</span>
							{/if}
						</button>
					{/each}
				</div>
			</div>

			{#if !loaded}
				<div class="mt-4 grid gap-3 sm:grid-cols-2" aria-busy="true">
					{#each [0, 1, 2, 3] as i (i)}
						<div class="h-24 animate-pulse rounded-2xl bg-[var(--bg-2)]"></div>
					{/each}
				</div>
			{:else if tab === 'ads'}
				<div
					role="tabpanel"
					id="lf-panel-ads"
					aria-labelledby="lf-tab-ads"
					tabindex="0"
					class="mt-4"
				>
					{#if stats && ads.length}
						<div class="flex flex-wrap items-center justify-between gap-2">
							<h2 class="text-sm font-bold text-[var(--strong)]">
								{t('overview', { days: String(days) })}
							</h2>
							<div class="join" role="group" aria-label={t('tabsStats')}>
								{#each [7, 30, 90] as const as range (range)}
									<button
										type="button"
										class="btn btn-sm join-item min-h-9 {days === range
											? 'btn-primary'
											: 'btn-outline'}"
										disabled={busy}
										onclick={() => setDays(range)}>{t(`last${range}`)}</button
									>
								{/each}
							</div>
						</div>
						<div class="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
							{#each tiles as tile (tile.label)}
								<button type="button" class="lf-kpi" onclick={() => openTab('stats')}>
									<span class="flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)]">
										<tile.icon class="size-4" aria-hidden="true" />
										{tile.label}
									</span>
									<strong
										class="mt-1 block text-2xl font-extrabold text-[var(--strong)] tabular-nums"
										>{tile.value}</strong
									>
									<span
										class="text-xs {tile.change === null
											? 'text-success'
											: tile.change >= 0
												? 'text-success'
												: 'text-error'}"
									>
										{#if tile.change === null}
											{t('newVsPrevious')}
										{:else}
											{tile.change > 0 ? '+' : ''}{tile.change}{'unit' in tile ? ' pp' : '%'}
											{t('vsPrevious')}
										{/if}
									</span>
								</button>
							{/each}
						</div>
					{/if}

					{#if nextStep}
						<a class="lf-next" href={nextStep.href}>
							<nextStep.icon class="size-4 shrink-0" aria-hidden="true" />
							<span class="min-w-0 flex-1">{t(nextStep.text)}</span>
							<IconArrowRight class="size-4 shrink-0" aria-hidden="true" />
						</a>
					{/if}

					<div class="mt-5 flex flex-wrap items-center gap-2">
						<label class="input min-h-10 min-w-0 flex-1 rounded-full input-sm sm:max-w-xs">
							<IconSearch class="size-4 opacity-60" aria-hidden="true" />
							<input type="search" bind:value={query} placeholder={t('searchAds')} />
						</label>
						<div class="join" role="group" aria-label={t('live')}>
							{#each [['all', 'filterAll'], ['live', 'live'], ['paused', 'paused']] as const as [value, label] (value)}
								<button
									type="button"
									class="btn btn-sm join-item min-h-10 {status === value
										? 'btn-primary'
										: 'btn-outline'}"
									aria-pressed={status === value}
									onclick={() => (status = value)}>{t(label)}</button
								>
							{/each}
						</div>
						<label class="flex items-center gap-2 text-sm text-[var(--muted)]">
							{t('sortBy')}
							<select class="select min-h-10 w-auto rounded-full select-sm" bind:value={sort}>
								<option value="views">{t('sortViews')}</option>
								<option value="clicks">{t('sortClicks')}</option>
								<option value="ctr">{t('sortCtr')}</option>
								<option value="name">{t('sortName')}</option>
							</select>
						</label>
						<span class="ml-auto text-xs text-[var(--muted)] tabular-nums">
							{t('adCount', { shown: String(shown.length), total: String(ads.length) })}
						</span>
					</div>
					<p class="mt-3 text-sm text-[var(--muted)]">{t('adsHint')}</p>

					{#if ads.length === 0}
						<div class="lf-empty">
							<span class="lf-empty-icon"><IconPlus class="size-5" aria-hidden="true" /></span>
							<p class="mt-2 text-sm text-[var(--muted)]">{t('noAds')}</p>
							<a class="btn btn-primary btn-sm mt-3 min-h-10 rounded-full" href="/litfass/new">
								<IconPlus class="size-4" aria-hidden="true" />
								{t('newAdvert')}
							</a>
						</div>
					{:else if shown.length === 0}
						<p class="mt-4 text-sm text-[var(--muted)]">{t('noMatches')}</p>
					{:else}
						<ul class="mt-3 grid gap-2">
							{#each shown as ad (ad.id)}
								{const metric = $derived(metrics.get(ad.id))}
								{const current = $derived(adState(ad))}
								<li class="lf-ad">
									<div class="flex min-w-0 flex-1 items-start gap-3">
										<span class="lf-ad-mark" aria-hidden="true"
											>{#if !ad.emoji || ad.emoji === '📰'}<IconNewspaper class="size-6" />{:else}
												{ad.emoji}
											{/if}</span
										>
										<div class="min-w-0">
											<strong class="block break-words text-[var(--strong)]">{title(ad)}</strong>
											<a
												class="block truncate text-xs text-[var(--accent)] hover:underline"
												href={httpUrl(ad.url)}
												target="_blank"
												rel="noreferrer">{ad.url}</a
											>
											<div class="mt-1.5 flex flex-wrap gap-1.5">
												<span class="{pill} {STATE_CLASS[current]}">{t(current)}</span>
												<span class={pill}>{t('weight')} {ad.weight ?? 1}</span>
												{#each ad.categories ?? [] as category (category)}
													<span class={pill}>{category}</span>
												{/each}
											</div>
										</div>
									</div>
									{#if metric}
										<dl class="lf-metrics">
											<div>
												<dt>{t('views')}</dt>
												<dd>{number(metric.views)}</dd>
											</div>
											<div>
												<dt>{t('clicks')}</dt>
												<dd>{number(metric.clicks)}</dd>
											</div>
											<div>
												<dt>{t('ctr')}</dt>
												<dd>{metric.ctr}%</dd>
											</div>
										</dl>
									{/if}
									<div class="lf-ad-actions">
										<a
											class="btn btn-primary btn-sm min-h-10 rounded-full"
											href="/litfass/ad/{ad.id}"
										>
											<IconPencil class="size-4" aria-hidden="true" />
											{t('edit')}
										</a>
										<div class="relative">
											<button
												type="button"
												class="btn btn-ghost btn-sm min-h-10 rounded-full"
												aria-label={t('moreActions')}
												aria-expanded={menuId === ad.id}
												onclick={() => (menuId = menuId === ad.id ? null : ad.id)}
											>
												<IconMore class="size-4" aria-hidden="true" />
											</button>
											{#if menuId === ad.id}
												<button
													type="button"
													class="fixed inset-0 z-30 cursor-default"
													aria-label={t('cancel')}
													onclick={() => (menuId = null)}
												></button>
												<div class="lf-menu">
													<button
														type="button"
														disabled={busy}
														onclick={() => {
															togglePause(ad);
															menuId = null;
														}}
													>
														{#if ad.paused}
															<IconPlay class="size-4" aria-hidden="true" />
															{t('resume')}
														{:else}
															<IconPause class="size-4" aria-hidden="true" />
															{t('pause')}
														{/if}
													</button>
													<button
														type="button"
														disabled={busy}
														onclick={() => {
															duplicate(ad);
															menuId = null;
														}}
													>
														<IconCopy class="size-4" aria-hidden="true" />
														{t('duplicate')}
													</button>
													<button
														type="button"
														disabled={busy}
														title={t('boostCost')}
														onclick={() => {
															boost(ad);
															menuId = null;
														}}
													>
														<IconStar class="size-4" aria-hidden="true" />
														{ad.boosted ? t('boosted') : t('boost')}
													</button>
													{#if confirmId === ad.id}
														<button
															type="button"
															class="text-error"
															disabled={busy}
															onclick={() => remove(ad)}
														>
															<IconTrash2 class="size-4" aria-hidden="true" />
															{t('deleteConfirm', { title: title(ad) })}
														</button>
														<button type="button" onclick={() => (confirmId = null)}>
															{t('cancel')}
														</button>
													{:else}
														<button
															type="button"
															class="text-error"
															disabled={busy}
															onclick={() => (confirmId = ad.id)}
														>
															<IconTrash2 class="size-4" aria-hidden="true" />
															{t('delete')}
														</button>
													{/if}
												</div>
											{/if}
										</div>
									</div>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			{:else if tab === 'placements'}
				<div
					role="tabpanel"
					id="lf-panel-placements"
					aria-labelledby="lf-tab-placements"
					tabindex="0"
					class="mt-4"
				>
					{#if publishers.length === 0}
						<p class="text-sm text-[var(--muted)]">{t('noPlacements')}</p>
					{:else}
						<ul class="grid gap-3">
							{#each publishers as publisher (publisher.id)}
								<li class="lf-card">
									<div class="flex flex-wrap items-start justify-between gap-3">
										<div class="min-w-0">
											<div class="flex flex-wrap items-center gap-2">
												<strong class="text-[var(--strong)]">{publisher.name}</strong>
												<span class={pill}>{publisher.kind}</span>
												{#if publisher.blocked}
													<span class="{pill} text-error">{t('blocked')}</span>
												{/if}
												<span class={pill}>
													<IconUsers class="size-3" aria-hidden="true" />
													{t('audienceSize')}
													{number(publisher.audience_size ?? 0)}
												</span>
												{#if publisher.boost_only}
													<span class={pill}>{t('boostOnly')}</span>
												{/if}
											</div>
											<code class="mt-2 block truncate text-xs text-[var(--muted)]"
												>{publisher.key}</code
											>
										</div>
										<button
											type="button"
											class="btn btn-ghost btn-sm min-h-9 rounded-full"
											onclick={() => copyKey(publisher)}
										>
											{#if copiedKey === publisher.key}
												<IconCheck class="size-4" aria-hidden="true" />
												{t('copied')}
											{:else}
												<IconCopy class="size-4" aria-hidden="true" />
												{t('copyKey')}
											{/if}
										</button>
									</div>
									<div
										class="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-3"
									>
										<button
											type="button"
											class="lf-toggle"
											aria-pressed={Boolean(publisher.allow_free)}
											disabled={busy}
											onclick={() => setPublisher(publisher, { allow_free: !publisher.allow_free })}
										>
											<span
												class="lf-toggle-dot"
												class:on={Boolean(publisher.allow_free)}
												aria-hidden="true"
											></span>
											{t('allowFree')}
										</button>
										<button
											type="button"
											class="lf-toggle"
											aria-pressed={Boolean(publisher.boost_only)}
											disabled={busy}
											onclick={() => setPublisher(publisher, { boost_only: !publisher.boost_only })}
										>
											<span
												class="lf-toggle-dot"
												class:on={Boolean(publisher.boost_only)}
												aria-hidden="true"
											></span>
											{t('boostOnly')}
										</button>
										<form
											class="join ml-auto"
											onsubmit={(event) => {
												event.preventDefault();
												savePrice(publisher);
											}}
										>
											<label class="input join-item min-h-9 w-36 input-sm">
												<span class="sr-only">{t('pricePerClick')}</span>
												<IconSparkles class="size-3.5 opacity-60" aria-hidden="true" />
												<input
													type="number"
													min="0"
													step="1"
													inputmode="numeric"
													value={prices[publisher.id] ?? publisher.price_per_click ?? 1}
													oninput={(event) => (prices[publisher.id] = event.currentTarget.value)}
													title={t('pricePerClick')}
												/>
											</label>
											<button
												type="submit"
												class="btn btn-outline btn-sm join-item min-h-9"
												disabled={busy}>{t('save')}</button
											>
										</form>
									</div>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			{:else if tab === 'links' && data.canLinks}
				<div
					role="tabpanel"
					id="lf-panel-links"
					aria-labelledby="lf-tab-links"
					tabindex="0"
					class="mt-4"
				>
					<FwdManager links={data.links} stats={data.stats} {form} />
				</div>
			{:else if stats}
				<div role="tabpanel" id="lf-panel-stats" aria-labelledby="lf-tab-stats" tabindex="0">
					<div class="mt-4 flex flex-wrap items-center justify-between gap-2">
						<div class="join" role="group" aria-label={t('tabsStats')}>
							{#each [7, 30, 90] as const as range (range)}
								<button
									type="button"
									class="btn btn-sm join-item min-h-10 {days === range
										? 'btn-primary'
										: 'btn-outline'}"
									disabled={busy}
									onclick={() => setDays(range)}>{t(`last${range}`)}</button
								>
							{/each}
						</div>
						<button
							type="button"
							class="btn btn-outline btn-sm min-h-10 rounded-full"
							onclick={exportCsv}
						>
							<IconDownload class="size-4" aria-hidden="true" />
							{t('exportCsv')}
						</button>
					</div>

					<div class="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
						{#each tiles as tile (tile.label)}
							<div class="lf-card">
								<span class="flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)]">
									<tile.icon class="size-4" aria-hidden="true" />
									{tile.label}
								</span>
								<strong class="mt-1 block text-2xl font-extrabold text-[var(--strong)] tabular-nums"
									>{tile.value}</strong
								>
								{#if tile.change === null}
									<small class="text-success">{t('newVsPrevious')}</small>
								{:else}
									<small class={tile.change >= 0 ? 'text-success' : 'text-error'}>
										{tile.change > 0 ? '+' : ''}{tile.change}{'unit' in tile ? ' pp' : '%'}
										{t('vsPrevious')}
									</small>
								{/if}
							</div>
						{/each}
					</div>

					<section class="lf-card mt-4">
						<h2 class="font-bold text-[var(--strong)]">{t('trend')}</h2>
						<div class="mt-2 flex flex-wrap gap-2">
							{#each SERIES as series (series.key)}
								<button
									type="button"
									class="btn btn-xs min-h-9 rounded-full {visible[series.key]
										? 'btn-outline'
										: 'btn-ghost opacity-60'}"
									aria-pressed={visible[series.key]}
									onclick={() => (visible[series.key] = !visible[series.key])}
								>
									<span class="size-2.5 rounded-full" style:background={series.colour}></span>
									{t(series.label)}
								</button>
							{/each}
						</div>
						<svg
							class="mt-3 h-48 w-full"
							viewBox="0 0 100 100"
							preserveAspectRatio="none"
							role="img"
							aria-label={t('trend')}
						>
							{#each [25, 50, 75] as y (y)}
								<line
									x1="0"
									x2="100"
									y1={y}
									y2={y}
									stroke="currentColor"
									stroke-opacity="0.12"
									stroke-width="0.3"
									vector-effect="non-scaling-stroke"
								/>
							{/each}
							{#each SERIES as series (series.key)}
								{#if visible[series.key]}
									<polyline
										points={lines[series.key]}
										fill="none"
										stroke={series.colour}
										stroke-width="2"
										vector-effect="non-scaling-stroke"
									/>
								{/if}
							{/each}
						</svg>
						<div class="flex justify-between text-xs text-[var(--muted)]">
							{#if stats.series.length}
								{const year = $derived(spansYears(stats.series.map((day) => day.day)))}
								<span>{chartDate(stats.series[0].day, localeState.value, { year })}</span><span
									>{chartDate(stats.series.at(-1)!.day, localeState.value, { year })}</span
								>
							{/if}
						</div>
					</section>

					<section class="lf-card mt-4">
						<h2 class="font-bold text-[var(--strong)]">{t('funnel')}</h2>
						<div class="mt-3 grid gap-3">
							{#each [{ label: t('views'), value: stats.totals.view }, { label: `${t('clicks')} · ${stats.ctr}% ${t('ctr')}`, value: stats.totals.click }, { label: t('rewardSeries'), value: stats.totals.reward }] as step (step.label)}
								<div>
									<div class="flex justify-between text-sm">
										<span class="text-[var(--muted)]">{step.label}</span>
										<strong class="text-[var(--strong)]">{number(step.value)}</strong>
									</div>
									<div class="mt-1 h-2 rounded-full bg-[var(--bg-2)]">
										<div
											class="h-2 rounded-full bg-[var(--accent)]"
											style:width="{Math.max(
												2,
												(step.value / Math.max(1, stats.totals.view)) * 100
											)}%"
										></div>
									</div>
								</div>
							{/each}
						</div>
					</section>

					{#each [{ heading: 'topCampaigns', first: 'campaigns', rows: stats.ads.map( (row) => ({ key: row.id, name: row.title, views: row.views, clicks: row.clicks, ctr: row.ctr }) ) }, { heading: 'placementsBreakdown', first: 'tabsPlacements', rows: stats.placements.map( (row) => ({ key: String(row.id), name: row.name, views: row.views, clicks: row.clicks, ctr: row.ctr }) ) }] as table (table.heading)}
						<section class="lf-card mt-4">
							<h2 class="font-bold text-[var(--strong)]">{t(table.heading)}</h2>
							{#if table.rows.length}
								<div class="mt-3 overflow-x-auto">
									<table class="table table-sm">
										<thead>
											<tr
												><th>{t(table.first)}</th><th>{t('views')}</th><th>{t('clicks')}</th><th
													>{t('ctr')}</th
												></tr
											>
										</thead>
										<tbody>
											{#each table.rows as row (row.key)}
												<tr>
													<td><span class="block max-w-[16rem] break-words">{row.name}</span></td
													><td>{number(row.views)}</td><td>{number(row.clicks)}</td><td
														>{row.ctr}%</td
													>
												</tr>
											{/each}
										</tbody>
									</table>
								</div>
							{:else}
								<p class="mt-2 text-sm text-[var(--muted)]">{t('noData')}</p>
							{/if}
						</section>
					{/each}

					<section class="lf-card mt-4">
						<h2 class="font-bold text-[var(--strong)]">{t('daily')}</h2>
						<div class="mt-3 overflow-x-auto">
							<table class="table table-sm">
								<thead>
									<tr
										><th>{t('day')}</th><th>{t('views')}</th><th>{t('clicks')}</th><th
											>{t('rewardSeries')}</th
										></tr
									>
								</thead>
								<tbody>
									{#each [...stats.series].reverse().slice(0, 14) as day (day.day)}
										<tr
											><td>{day.day}</td><td>{number(day.view)}</td><td>{number(day.click)}</td><td
												>{number(day.reward)}</td
											></tr
										>
									{/each}
								</tbody>
							</table>
						</div>
					</section>
				</div>
			{:else}
				<p class="mt-4 text-sm text-[var(--muted)]">{t('noStats')}</p>
			{/if}
		</Gate>
	</main>
{/key}

<style>
	.lf-eyebrow {
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--accent);
	}
	.lf-account {
		margin-top: 1.25rem;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem 1rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.75rem 1rem;
	}
	.lf-avatar {
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		flex-shrink: 0;
		border-radius: 999px;
		background: var(--accent-soft);
		color: var(--accent);
		font-weight: 800;
	}
	.lf-chip {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--bg-2);
		padding: 0.25rem 0.6rem;
		font-weight: 600;
		color: var(--muted);
	}
	.lf-chip strong {
		color: var(--strong);
	}
	.lf-chip-link {
		border-color: color-mix(in srgb, var(--accent) 40%, var(--line));
		background: transparent;
		color: var(--accent);
	}
	.lf-tabs-scroll {
		overflow-x: auto;
		scrollbar-width: none;
	}
	.lf-tabs-scroll::-webkit-scrollbar {
		display: none;
	}
	.lf-tabs {
		display: flex;
		min-width: max-content;
		gap: 0.35rem;
		border-bottom: 1px solid var(--line);
		padding-bottom: 0.5rem;
	}
	.lf-tab {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		border-radius: 999px;
		padding: 0.45rem 0.8rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--muted);
		transition:
			background-color 150ms ease,
			color 150ms ease;
	}
	.lf-tab:hover {
		background: var(--bg-2);
		color: var(--strong);
	}
	.lf-tab.is-active {
		background: var(--accent-soft);
		color: var(--accent);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 30%, transparent);
	}
	.lf-tab-count {
		border-radius: 999px;
		background: var(--bg-2);
		padding: 0 0.4rem;
		font-size: 0.7rem;
		font-variant-numeric: tabular-nums;
	}
	.lf-tab.is-active .lf-tab-count {
		background: var(--card);
	}
	.lf-kpi {
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.9rem 1rem;
		text-align: left;
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.04);
		transition:
			border-color 150ms ease,
			transform 150ms ease;
	}
	.lf-kpi:hover {
		border-color: var(--accent);
		transform: translateY(-1px);
	}
	.lf-next {
		margin-top: 1rem;
		display: flex;
		align-items: center;
		gap: 0.6rem;
		border-radius: 0.9rem;
		border: 1px solid color-mix(in srgb, var(--accent) 35%, var(--line));
		background: var(--accent-soft);
		padding: 0.7rem 0.9rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--strong);
	}
	.lf-ad {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.85rem 1rem;
	}
	.lf-ad-mark {
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		flex-shrink: 0;
		border-radius: 0.8rem;
		background: var(--bg-2);
		font-size: 1.35rem;
	}
	.lf-metrics {
		display: flex;
		gap: 1rem;
		margin-left: auto;
		font-size: 0.7rem;
		color: var(--muted);
	}
	.lf-metrics dd {
		font-weight: 700;
		color: var(--strong);
		font-variant-numeric: tabular-nums;
	}
	.lf-ad-actions {
		display: flex;
		align-items: center;
		gap: 0.35rem;
	}
	.lf-menu {
		position: absolute;
		top: calc(100% + 0.35rem);
		right: 0;
		z-index: 31;
		min-width: 11rem;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		background: var(--card);
		padding: 0.3rem;
		box-shadow: 0 16px 40px rgb(0 0 0 / 0.18);
	}
	.lf-menu button {
		display: flex;
		width: 100%;
		align-items: center;
		gap: 0.5rem;
		border-radius: 0.55rem;
		padding: 0.45rem 0.6rem;
		text-align: left;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--ink);
	}
	.lf-menu button:hover {
		background: var(--bg-2);
	}
	.lf-menu button:disabled {
		opacity: 0.5;
	}
	.lf-card {
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 1rem 1.15rem;
	}
	.lf-toggle {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		padding: 0.25rem 0.7rem 0.25rem 0.35rem;
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--muted);
	}
	.lf-toggle-dot {
		position: relative;
		width: 1.5rem;
		height: 0.9rem;
		border-radius: 999px;
		background: var(--bg-2);
		transition: background-color 150ms ease;
	}
	.lf-toggle-dot::after {
		content: '';
		position: absolute;
		top: 0.1rem;
		left: 0.1rem;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 999px;
		background: var(--muted);
		transition:
			transform 150ms ease,
			background-color 150ms ease;
	}
	.lf-toggle-dot.on {
		background: var(--accent-soft);
	}
	.lf-toggle-dot.on::after {
		transform: translateX(0.6rem);
		background: var(--accent);
	}
	.lf-empty {
		margin-top: 1rem;
		border: 1px dashed var(--line);
		border-radius: 1rem;
		background: var(--bg-2);
		padding: 2rem 1rem;
		text-align: center;
	}
	.lf-empty-icon {
		display: grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
		margin: 0 auto;
		border-radius: 999px;
		background: var(--accent-soft);
		color: var(--accent);
	}
	@media (prefers-reduced-motion: reduce) {
		.lf-kpi,
		.lf-tab,
		.lf-toggle-dot,
		.lf-toggle-dot::after {
			transition: none;
		}
	}
</style>
