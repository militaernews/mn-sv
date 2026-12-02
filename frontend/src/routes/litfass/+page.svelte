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
	import IconSparkles from '~icons/lucide/sparkles';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconDownload from '~icons/lucide/download';
	import IconStar from '~icons/lucide/star';
	import IconBookOpen from '~icons/lucide/book-open';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import ToolHeader from '#lib/tool/ToolHeader.svelte';
	import Gate from '#lib/litfass/Gate.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { call, problem } from '#lib/litfass/api.js';
	import { t } from '#lib/litfass/i18n.js';
	import type { Events, ManagedAd, Me, Publisher, Stats } from '#lib/litfass/types.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const ready = $derived(data.signedIn && data.configured);

	let me = $state<Me | null>(null);
	let ads = $state<ManagedAd[]>([]);
	let publishers = $state<Publisher[]>([]);
	let stats = $state<Stats | null>(null);
	let loaded = $state(false);
	let days = $state<7 | 30 | 90>(30);
	let visible = $state({ view: true, click: true, reward: true });
	let tab = $state<'ads' | 'placements' | 'stats'>('ads');
	let error = $state('');
	let notice = $state('');
	let busy = $state(false);
	let confirmId = $state<string | null>(null);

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

	function setPrice(publisher: Publisher) {
		const value = prompt(t('pricePerClick'), String(publisher.price_per_click ?? 1));
		if (value && Number.isFinite(Number(value)))
			setPublisher(publisher, { price_per_click: Number(value) });
	}

	async function setDays(value: 7 | 30 | 90) {
		days = value;
		await run(async () => {});
	}

	const delta = (current: number, previous: number) =>
		previous ? Math.round(((current - previous) / previous) * 100) : 0;
	const title = (ad: ManagedAd) =>
		ad.text?.[localeState.value]?.title ?? ad.text?.en?.title ?? ad.id;
	const number = (value: number) => value.toLocaleString(localeState.value);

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
						change: Math.round(stats.ctr - stats.previousCtr)
					}
				]
			: []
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
		URL.revokeObjectURL(url);
	}

	const TABS = [
		{ id: 'ads', icon: IconLayoutGrid, label: 'tabsAds' },
		{ id: 'placements', icon: IconMapPin, label: 'tabsPlacements' },
		{ id: 'stats', icon: IconChart, label: 'tabsStats' }
	] as const;
	const SERIES = [
		{ key: 'view', label: 'viewsSeries', colour: 'var(--accent)' },
		{ key: 'click', label: 'clicksSeries', colour: '#e5484d' },
		{ key: 'reward', label: 'rewardSeries', colour: '#e8b13a' }
	] as const;
	const card = 'rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-sm sm:p-6';
	const pill = 'rounded-full border border-[var(--line)] px-2.5 py-0.5 text-xs font-semibold';
</script>

<svelte:head><meta name="robots" content="noindex" /></svelte:head>

{#key localeState.value}
	<SeoHead title={t('managerTitle')} description={t('introText')} path="/litfass" />

	<main class="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
		<ToolHeader
			image="/img/litfass.webp"
			eyebrow="litfass"
			title={t('managerTitle')}
			purpose={t('managerPurpose')}
		>
			<a class="btn min-h-11 rounded-full btn-outline btn-sm" href="/docs/litfass">
				<IconBookOpen class="size-4" aria-hidden="true" />
				{t('guide')}
			</a>
			{#if ready}
				<a class="btn min-h-11 rounded-full btn-primary btn-sm" href="/litfass/new">
					<IconPlus class="size-4" aria-hidden="true" />
					{t('newAdvert')}
				</a>
			{/if}
		</ToolHeader>

		<Gate
			signedIn={data.signedIn}
			configured={data.configured}
			next="/litfass"
		>
			{#if me}
				<div class="mt-4 flex flex-wrap items-center gap-2 text-sm">
					<span class="text-[var(--muted)]">
						{t('signedInAs')}
						<strong class="text-[var(--strong)]">{me.user.first_name ?? me.user.id}</strong>
					</span>
					{#if me.admin}<span class="{pill} text-[var(--accent)]">{t('admin')}</span>{/if}
					<span class={pill}
						><IconSparkles class="inline size-3.5" aria-hidden="true" />
						{me.stars ?? 0} · {t('starsBalance')}</span
					>
					<span class={pill}
						><IconGift class="inline size-3.5" aria-hidden="true" />
						{me.earnings ?? 0} · {t('earnings')}</span
					>
					{#if data.hasTelegram}
						<a
							class="text-sm font-semibold text-[var(--accent)] hover:underline"
							href="https://t.me/litfass_advertisement_bot?start=stars"
							target="_blank"
							rel="noreferrer">{t('buyStars')}</a
						>
					{:else}
						<span class="text-xs text-[var(--muted)]">{t('starsNeedTelegram')}</span>
					{/if}
				</div>
			{/if}

			{#if error}
				<p class="mt-4 alert text-sm alert-error" role="alert">{error}</p>
			{/if}
			{#if notice}
				<p class="mt-4 alert text-sm alert-success" role="status">{notice}</p>
			{/if}

			<div role="tablist" class="mt-6 flex flex-wrap gap-2" aria-label={t('managerTitle')}>
				{#each TABS as item (item.id)}
					<button
						type="button"
						role="tab"
						aria-selected={tab === item.id}
						class="btn min-h-10 rounded-full btn-sm {tab === item.id ? 'btn-primary' : 'btn-ghost'}"
						onclick={() => (tab = item.id)}
					>
						<item.icon class="size-4" aria-hidden="true" />
						{t(item.label)}
					</button>
				{/each}
			</div>

			{#if !loaded}
				<div class="mt-4 h-40 animate-pulse rounded-2xl bg-[var(--bg-2)]" aria-busy="true"></div>
			{:else if tab === 'ads'}
				<section class="mt-4 {card}">
					<h2 class="text-sm font-bold tracking-wide text-[var(--strong)] uppercase">
						{t('nextSteps')}
					</h2>
					{#if publishers.length === 0}
						<a class="step" href="/docs/litfass"
							><IconMapPin class="size-4" aria-hidden="true" />
							{t('stepNoPlacement')}
							<IconArrowRight class="ml-auto size-4" aria-hidden="true" /></a
						>
					{:else if ads.length === 0}
						<a class="step" href="/litfass/new"
							><IconPlus class="size-4" aria-hidden="true" />
							{t('stepNoAds')}
							<IconArrowRight class="ml-auto size-4" aria-hidden="true" /></a
						>
					{:else if stats && stats.ctr < 2}
						<a class="step" href="/litfass/new"
							><IconSparkles class="size-4" aria-hidden="true" />
							{t('stepLowCtr')}
							<IconArrowRight class="ml-auto size-4" aria-hidden="true" /></a
						>
					{:else}
						<p class="mt-2 text-sm text-[var(--muted)]">{t('stepAllDone')}</p>
					{/if}
				</section>

				<p class="mt-6 text-sm text-[var(--muted)]">{t('adsHint')}</p>
				{#if ads.length === 0}
					<p class="mt-3 text-sm text-[var(--muted)]">{t('noAds')}</p>
				{:else}
					<ul class="mt-3 grid gap-3">
						{#each ads as ad (ad.id)}
							<li class="flex flex-col gap-4 {card} sm:flex-row sm:items-center">
								<div class="flex min-w-0 flex-1 gap-3">
									<span class="text-3xl" aria-hidden="true">{ad.emoji ?? '📰'}</span>
									<div class="min-w-0">
										<strong class="block text-[var(--strong)]">{title(ad)}</strong>
										<a
											class="block truncate text-xs text-[var(--accent)] hover:underline"
											href={ad.url}
											target="_blank"
											rel="noreferrer">{ad.url}</a
										>
										{#if ad.trackId}
											<code class="mt-1 block text-xs text-[var(--muted)]"
												>{t('trackingId')}: {ad.trackId}</code
											>
										{/if}
										<div class="mt-2 flex flex-wrap gap-1.5">
											<span class="{pill} {ad.paused ? 'text-[var(--muted)]' : 'text-success'}">
												{ad.paused ? t('paused') : t('live')}
											</span>
											<span class={pill}>{t('weight')} {ad.weight ?? 1}</span>
											{#each ad.categories ?? [] as category (category)}
												<span class={pill}>{category}</span>
											{/each}
										</div>
									</div>
								</div>
								<div class="flex flex-wrap gap-2">
									<button
										type="button"
										class="btn min-h-10 rounded-full btn-ghost btn-sm"
										disabled={busy}
										title={t('boostCost')}
										onclick={() => boost(ad)}
									>
										<IconStar class="size-4" aria-hidden="true" />
										{ad.boosted ? t('boosted') : t('boost')}
									</button>
									<a
										class="btn min-h-10 rounded-full btn-outline btn-sm"
										href="/litfass/ad/{ad.id}"
									>
										<IconPencil class="size-4" aria-hidden="true" />
										{t('edit')}
									</a>
									{#if confirmId === ad.id}
										<button
											type="button"
											class="btn min-h-10 rounded-full border-0 bg-error text-error-content btn-sm"
											disabled={busy}
											onclick={() => remove(ad)}
										>
											<IconTrash2 class="size-4" aria-hidden="true" />
											{t('deleteConfirm', { title: title(ad) })}
										</button>
									{:else}
										<button
											type="button"
											class="btn min-h-10 rounded-full btn-ghost text-error btn-sm"
											disabled={busy}
											onclick={() => (confirmId = ad.id)}
										>
											<IconTrash2 class="size-4" aria-hidden="true" />
											{t('delete')}
										</button>
									{/if}
								</div>
							</li>
						{/each}
					</ul>
				{/if}
			{:else if tab === 'placements'}
				{#if publishers.length === 0}
					<p class="mt-4 text-sm text-[var(--muted)]">{t('noPlacements')}</p>
				{:else}
					<ul class="mt-4 grid gap-3">
						{#each publishers as publisher (publisher.id)}
							<li class="flex flex-col gap-4 {card} sm:flex-row sm:items-center">
								<div class="min-w-0 flex-1">
									<strong class="text-[var(--strong)]">{publisher.name}</strong>
									<div class="mt-2 flex flex-wrap gap-1.5">
										<span class={pill}>{publisher.kind}</span>
										{#if publisher.blocked}<span class="{pill} text-error">{t('blocked')}</span
											>{/if}
										<span class={pill}>{t('pricePerClick')}: {publisher.price_per_click ?? 1}</span>
										<span class={pill}>{t('audienceSize')}: {publisher.audience_size ?? 0}</span>
										{#if publisher.boost_only}<span class={pill}>{t('boostOnly')}</span>{/if}
									</div>
									<code class="mt-2 block truncate text-xs text-[var(--muted)]"
										>{publisher.key}</code
									>
								</div>
								<div class="flex flex-wrap gap-2">
									<button
										type="button"
										class="btn min-h-10 rounded-full btn-outline btn-sm"
										onclick={() => navigator.clipboard.writeText(publisher.key)}
									>
										<IconCopy class="size-4" aria-hidden="true" />
										{t('copyKey')}
									</button>
									<button
										type="button"
										class="btn min-h-10 rounded-full btn-ghost btn-sm"
										disabled={busy}
										onclick={() => setPublisher(publisher, { allow_free: !publisher.allow_free })}
									>
										{publisher.allow_free ? t('deny') : t('allow')} · {t('allowFree')}
									</button>
									<button
										type="button"
										class="btn min-h-10 rounded-full btn-ghost btn-sm"
										disabled={busy}
										onclick={() => setPrice(publisher)}
									>
										{t('pricePerClick')}
									</button>
									<button
										type="button"
										class="btn min-h-10 rounded-full btn-ghost btn-sm"
										disabled={busy}
										onclick={() => setPublisher(publisher, { boost_only: !publisher.boost_only })}
									>
										{t('boostOnly')}
									</button>
								</div>
							</li>
						{/each}
					</ul>
				{/if}
			{:else if stats}
				<div class="mt-4 flex flex-wrap items-center justify-between gap-2">
					<div class="join">
						{#each [7, 30, 90] as const as range (range)}
							<button
								type="button"
								class="btn join-item min-h-10 btn-sm {days === range
									? 'btn-primary'
									: 'btn-outline'}"
								disabled={busy}
								onclick={() => setDays(range)}
							>
								{t(`last${range}`)}
							</button>
						{/each}
					</div>
					<button
						type="button"
						class="btn min-h-10 rounded-full btn-outline btn-sm"
						onclick={exportCsv}
					>
						<IconDownload class="size-4" aria-hidden="true" />
						{t('exportCsv')}
					</button>
				</div>

				<div class="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
					{#each tiles as tile (tile.label)}
						<div class={card}>
							<span class="flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)]">
								<tile.icon class="size-4" aria-hidden="true" />
								{tile.label}
							</span>
							<strong class="mt-1 block text-2xl font-extrabold text-[var(--strong)]"
								>{tile.value}</strong
							>
							<small class={tile.change >= 0 ? 'text-success' : 'text-error'}>
								{tile.change}% {t('vsPrevious')}
							</small>
						</div>
					{/each}
				</div>

				<section class="mt-4 {card}">
					<h2 class="font-bold text-[var(--strong)]">{t('trend')}</h2>
					<div class="mt-2 flex flex-wrap gap-2">
						{#each SERIES as series (series.key)}
							<button
								type="button"
								class="btn min-h-9 rounded-full btn-xs {visible[series.key]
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
						<span>{stats.series[0]?.day}</span><span>{stats.series.at(-1)?.day}</span>
					</div>
				</section>

				<section class="mt-4 {card}">
					<h2 class="font-bold text-[var(--strong)]">{t('funnel')}</h2>
					<div class="mt-3 grid gap-3">
						{#each [{ label: t('views'), value: stats.totals.view }, { label: `${t('clicks')} · ${stats.ctr}% CTR`, value: stats.totals.click }, { label: t('rewardSeries'), value: stats.totals.reward }] as step (step.label)}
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
					<section class="mt-4 {card}">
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
												<td>{row.name}</td><td>{number(row.views)}</td><td>{number(row.clicks)}</td
												><td>{row.ctr}%</td>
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

				<section class="mt-4 {card}">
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
										><td>{day.day}</td><td>{day.view}</td><td>{day.click}</td><td>{day.reward}</td
										></tr
									>
								{/each}
							</tbody>
						</table>
					</div>
				</section>
			{:else}
				<p class="mt-4 text-sm text-[var(--muted)]">{t('noStats')}</p>
			{/if}
		</Gate>
	</main>
	<SiteFooter />
{/key}

<style>
	.step {
		margin-top: 0.75rem;
		display: flex;
		align-items: center;
		gap: 0.6rem;
		border-radius: 0.9rem;
		border: 1px solid var(--line);
		background: var(--bg-2);
		padding: 0.8rem 1rem;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--strong);
	}
	.step:hover {
		border-color: var(--accent);
	}
</style>
