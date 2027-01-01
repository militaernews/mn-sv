<script lang="ts">
	/** Every advert with its state, its results and what can be done with it. */
	import { tick } from 'svelte';
	import { flip } from 'svelte/animate';
	import { prefersReducedMotion } from 'svelte/motion';
	import { goto } from '$app/navigation';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconPlus from '~icons/lucide/plus';
	import IconStar from '~icons/lucide/star';
	import FilterChips from '#lib/FilterChips.svelte';
	import SearchField from '#lib/SearchField.svelte';
	import { formatDate } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { toasts } from '#lib/toast.svelte.js';
	import {
		adState,
		boostEnd,
		matches,
		sorted,
		SORTS,
		STATES,
		titleOf,
		type SortBy
	} from './adList.js';
	import AdRow from './AdRow.svelte';
	import { problem } from './api.js';
	import Ask from './Ask.svelte';
	import Failed from './Failed.svelte';
	import { t } from './i18n.js';
	import type { Manager } from './manager.svelte.js';
	import { BUY_STARS, STATE_NAMES } from './names.js';
	import Notices from './Notices.svelte';
	import type { ManagedAd } from './types.js';

	let { manager, hasTelegram }: { manager: Manager; hasTelegram: boolean } = $props();
	const locale = $derived(localeState.value);
	const me = $derived(manager.me.value);
	const ads = $derived(manager.ads.value);
	const stats = $derived(manager.stats.value);

	const states = $derived(new Map(ads?.map((ad) => [ad.id, adState(ad)])));
	const results = $derived(new Map(stats?.ads.map((row) => [row.id, row])));
	const most = $derived(Math.max(1, ...(stats?.ads ?? []).map((row) => row.views)));

	const found = $derived((ads ?? []).filter((ad) => matches(ad, manager.query)));
	const chips = $derived([
		{ id: 'all' as const, label: m.litfassFilterAll(), count: found.length },
		...STATES.map((id) => ({
			id,
			label: STATE_NAMES[id](),
			count: found.filter((ad) => states.get(ad.id) === id).length
			// The chosen one stays, or there would be no way back from an empty list.
		})).filter(({ id, count }) => count || id === manager.only)
	]);
	const shown = $derived(
		sorted(
			found.filter((ad) => manager.only === 'all' || states.get(ad.id) === manager.only),
			results,
			manager.sort,
			locale
		)
	);

	const SORT_NAMES: Record<SortBy, () => string> = {
		views: m.litfassSortViews,
		clicks: m.litfassSortClicks,
		ctr: m.litfassSortCtr,
		name: m.litfassSortName
	};
	const number = $derived(new Intl.NumberFormat(locale));
	const percent = $derived(
		new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 })
	);

	let question = $state<Ask>();
	let heading = $state<HTMLElement>();
	const nameOf = (ad: ManagedAd) => titleOf(ad, locale) || m.litfassNoTitle();

	async function boost(ad: ManagedAd) {
		const until = boostEnd(ad);
		const poor = me !== undefined && (me.stars ?? 0) < 20;
		const answer = await question?.ask({
			title: m.litfassBoostTitle({ title: nameOf(ad) }),
			text: [
				m.litfassBoostText(),
				until && m.litfassBoostAgain({ date: formatDate(new Date(until)) }),
				me && m.litfassBalance({ stars: number.format(me.stars ?? 0) }),
				poor && m.litfassBoostTooFew()
			]
				.filter(Boolean)
				.join(' '),
			stay: m.litfassCancel(),
			answers: !poor
				? [{ value: 'boost', label: m.litfassBoostNow(), tone: 'main' }]
				: hasTelegram
					? [{ value: 'buy', label: m.litfassBuyStars(), tone: 'main' }]
					: []
		});
		if (answer === 'boost') await manager.boost(ad);
		if (answer === 'buy') window.open(BUY_STARS, '_blank', 'noreferrer');
	}

	async function remove(ad: ManagedAd) {
		const answer = await question?.ask({
			title: m.litfassDeleteTitle({ title: nameOf(ad) }),
			text: m.litfassDeleteText(),
			stay: m.litfassCancel(),
			answers: [{ value: 'delete', label: m.litfassDelete(), tone: 'bad' }]
		});
		if (answer !== 'delete' || !(await manager.remove(ad))) return;
		await tick();
		// The row that had the focus is gone.
		heading?.focus();
	}

	/** Copies are made to be changed, so this leads to the form of the copy. */
	async function copy(ad: ManagedAd) {
		const id = await manager.copy(ad);
		if (!id) return;
		await goto(`/litfass/ad/${id}`);
		toasts.show(m.litfassDuplicated());
	}
</script>

{#if ads?.length}
	<Notices {manager} {hasTelegram} />
{/if}

<div class="bar flex flex-wrap items-center justify-between gap-x-6 gap-y-0 text-[0.9rem]">
	{#if stats && ads?.length}
		<a
			class="summary inline-flex min-h-11 items-center gap-[0.4rem] font-semibold text-ink hover:text-accent hover:underline"
			href="#stats"
		>
			{m.litfassSummary({
				days: String(stats.days),
				views: number.format(stats.totals.view),
				clicks: number.format(stats.totals.click),
				rate: percent.format(stats.ctr / 100)
			})}
			<IconArrowRight class="size-4 shrink-0" aria-hidden="true" />
		</a>
	{/if}
	{#if me}
		<p class="stars flex min-h-11 flex-wrap items-center gap-x-2 gap-y-0 text-muted">
			<IconStar class="size-4" aria-hidden="true" />
			{m.litfassBalance({ stars: number.format(me.stars ?? 0) })}
			{#if hasTelegram}
				<a
					class="ml-[0.35rem] inline-flex min-h-11 items-center justify-center gap-[0.45rem] text-[0.9rem] font-bold text-accent hover:underline"
					href={BUY_STARS}
					target="_blank"
					rel="noreferrer">{m.litfassBuyStars()}</a
				>
			{/if}
		</p>
	{/if}
</div>

{#if ads?.length}
	<section aria-labelledby="lf-list-title">
		<h2 bind:this={heading} id="lf-list-title" class="sr-only" tabindex="-1">
			{m.litfassTabsAds()}
		</h2>
		<div
			class="tools mt-2 mb-[0.9rem] grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-[0.6rem] max-[34rem]:grid-cols-[minmax(0,1fr)]"
		>
			{#if ads.length > 3}
				<SearchField
					bind:value={manager.query}
					label={m.litfassSearchAds()}
					found={m.litfassAdCount({ shown: String(shown.length), total: String(ads.length) })}
				/>
			{/if}
			<a
				class="btn btn-primary h-auto min-h-11 rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 col-start-2 max-[34rem]:col-start-1 max-[34rem]:row-start-1"
				href="/litfass/new"
			>
				<IconPlus class="size-4" aria-hidden="true" />{m.litfassNewAdvert()}
			</a>
			{#if ads.length > 1}
				<FilterChips
					small
					label={m.litfassFilterStates()}
					options={chips}
					bind:value={manager.only}
				/>
				<label
					class="sort flex items-center gap-2 text-[0.85rem] whitespace-nowrap text-muted max-[34rem]:flex-wrap max-[34rem]:justify-between max-[34rem]:gap-y-0"
				>
					<span>{m.litfassSortBy()}</span>
					<select
						bind:value={manager.sort}
						class="min-h-11 max-w-full cursor-pointer rounded-[0.8rem] border border-line bg-card px-[0.7rem] text-base font-semibold text-strong"
					>
						{#each SORTS as id (id)}<option value={id}>{SORT_NAMES[id]()}</option>{/each}
					</select>
				</label>
			{/if}
		</div>

		{#if manager.stats.failure && !stats}
			<Failed text={m.litfassNoFigures()} busy={manager.stats.busy} retry={manager.stats.load} />
		{/if}

		<ul class="grid gap-[0.6rem]">
			{#each shown as ad (ad.id)}
				<li animate:flip={{ duration: prefersReducedMotion.current ? 0 : 220 }}>
					<AdRow
						{ad}
						state={states.get(ad.id)!}
						{locale}
						places={manager.places.value}
						figures={stats && { result: results.get(ad.id), most, average: stats.ctr }}
						onshow={(on) => void manager.show(ad, on)}
						onboost={() => void boost(ad)}
						oncopy={() => void copy(ad)}
						onremove={() => void remove(ad)}
					/>
				</li>
			{:else}
				<li
					class="nothing grid justify-items-start gap-[0.9rem] rounded-[1.25rem] border border-dashed border-line p-5"
				>
					<p>{m.litfassNoMatches()}</p>
					<button
						type="button"
						class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
						onclick={() => {
							manager.query = '';
							manager.only = 'all';
						}}>{m.litfassShowAll()}</button
					>
				</li>
			{/each}
		</ul>
	</section>
{:else if ads}
	<section
		class="start mt-3 grid justify-items-start gap-[0.9rem] rounded-[1.25rem] border border-dashed border-line p-5"
		aria-labelledby="lf-start-title"
	>
		<h2
			bind:this={heading}
			id="lf-start-title"
			tabindex="-1"
			class="text-[1.25rem] font-extrabold text-strong"
		>
			{m.litfassStartTitle()}
		</h2>
		<ol class="grid list-inside list-decimal gap-[0.35rem]">
			<li>{m.litfassStartWrite()}</li>
			<li>{m.litfassStartSwitch()}</li>
			<li>{m.litfassStartWatch()}</li>
		</ol>
		<a
			class="btn btn-primary h-auto min-h-11 rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
			href="/litfass/new"
		>
			<IconPlus class="size-4" aria-hidden="true" />{m.litfassNewAdvert()}
		</a>
	</section>
{:else if manager.ads.failure}
	<Failed text={problem(manager.ads.failure, t)} busy={manager.ads.busy} retry={manager.ads.load} />
{:else}
	<ul aria-busy="true" aria-label={m.litfassLoading()} class="grid gap-[0.6rem]">
		{#each [0, 1, 2, 3] as row (row)}<li
				class="ghost h-[5.6rem] animate-pulse rounded-card bg-page-2 motion-reduce:animate-none"
			></li>{/each}
	</ul>
{/if}
<Ask bind:this={question} />
