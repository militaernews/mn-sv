<script lang="ts">
	/** One advert in the list: how it looks, whether it is shown and what it brings in. */
	import IconCopyPlus from '~icons/lucide/copy-plus';
	import IconExternalLink from '~icons/lucide/external-link';
	import IconPencil from '~icons/lucide/pencil';
	import IconRocket from '~icons/lucide/rocket';
	import IconTrash2 from '~icons/lucide/trash-2';
	import IconTrendingDown from '~icons/lucide/trending-down';
	import IconTrendingUp from '~icons/lucide/trending-up';
	import { formatDate } from '#lib/date.js';
	import { m } from '#lib/paraglide/messages.js';
	import { httpUrl } from '#lib/safeUrl.js';
	import AdCard from './AdCard.svelte';
	import { addDays, shortLink } from './adForm.js';
	import { boostEnd, cardOf, lead, obstacle, titleOf, type AdState } from './adList.js';
	import { floating } from './floating.js';
	import { OBSTACLES } from './names.js';
	import RowMenu from './RowMenu.svelte';
	import StateChip from './StateChip.svelte';
	import Switch from './Switch.svelte';
	import type { ManagedAd, Publisher, Result } from './types.js';

	let {
		ad,
		state: standing,
		locale,
		places,
		figures,
		onshow,
		onboost,
		oncopy,
		onremove
	}: {
		ad: ManagedAd;
		state: AdState;
		locale: string;
		places?: readonly Publisher[];
		/** What it brought in, the most views of any advert and the click rate of all together.
		 *  Undefined as long as the figures are not known. */
		figures?: { result?: Result; most: number; average: number };
		onshow: (on: boolean) => void;
		onboost: () => void;
		oncopy: () => void;
		onremove: () => void;
	} = $props();

	const id = $props.id();
	let near = $state(false);

	const title = $derived(titleOf(ad, locale) || m.litfassNoTitle());
	const card = $derived(cardOf(ad));
	const boosted = $derived(boostEnd(ad));
	const note = $derived.by(() => {
		if (standing === 'scheduled') return m.litfassNoticeStarts({ date: formatDate(ad.start) });
		return ad.end ? m.litfassNoticeEnds({ date: formatDate(addDays(ad.end, -1)) }) : '';
	});

	/** On how many of the viewer's placements a live advert runs, or why on none of them. */
	const runs = $derived.by(() => {
		if (standing !== 'live' || !places?.length) return '';
		const reasons = places.map((place) => obstacle(ad, place));
		const count = reasons.filter((reason) => !reason).length;
		if (count) return m.litfassRunsOn({ count: String(count), total: String(places.length) });
		const [why] = new Set(reasons);
		return `${m.litfassRunsNowhere()} (${OBSTACLES[why!]()})`;
	});

	const result = $derived(figures?.result);
	const ahead = $derived(result && figures ? lead(result, figures.average) : null);
	const number = $derived(new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }));
	const percent = $derived(
		new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 })
	);
</script>

<article
	class={[
		'row grid gap-x-4 gap-y-3 rounded-[1.125rem] border border-line bg-card p-3 transition-[border-color] duration-[150ms] ease-[ease] hover:[border-color:color-mix(in_srgb,var(--accent)_45%,var(--line))] motion-reduce:transition-none',
		"grid-cols-[auto_minmax(0,1fr)] [grid-template-areas:'look_what'_'figures_figures'_'do_do'] items-start min-[34rem]:grid-cols-[auto_minmax(0,1fr)_auto] min-[34rem]:[grid-template-areas:'look_what_do'_'figures_figures_figures'] min-[34rem]:items-center lg:grid-cols-[auto_minmax(0,1fr)_minmax(18rem,21rem)_12rem] lg:[grid-template-areas:'look_what_figures_do']",
		`is-${standing}`
	]}
>
	<button
		type="button"
		class={[
			"look relative grid size-[3.25rem] [grid-area:look] place-items-center overflow-hidden rounded-[0.85rem] border border-line text-[1.35rem] transition-transform duration-[150ms] ease-[ease] after:absolute after:inset-x-0 after:bottom-0 after:h-[0.3rem] after:content-[''] after:[background:var(--button)] motion-reduce:transition-none motion-safe:hover:scale-105 min-[34rem]:size-16 min-[34rem]:text-[1.6rem]",
			['paused', 'ended', 'unfinished'].includes(standing) && 'opacity-60'
		]}
		commandfor="{id}-look"
		command="toggle-popover"
		aria-label={m.litfassCloserLook({ title })}
		title={m.litfassCloserLook({ title })}
		style:background={card.style?.background}
		style:color={card.style?.color}
		style:--button={card.style?.accent}
		{@attach floating()}
	>
		{#if card.image}
			<img src={card.image} alt="" loading="lazy" class="size-full object-cover" />
		{:else if card.emoji}
			<span aria-hidden="true">{card.emoji}</span>
		{:else}
			<IconPencil class="size-5" aria-hidden="true" />
		{/if}
	</button>
	<div
		id="{id}-look"
		popover="auto"
		class="near fixed inset-auto my-[0.3rem] w-[23rem] max-w-[calc(100%_-_1.5rem)] rounded-2xl border-0 bg-transparent text-ink [box-shadow:0_18px_44px_-16px_rgb(2_12_30_/_0.6)] [position-area:block-end_span-inline-end] [position-try-fallbacks:flip-block,flip-inline,flip-block_flip-inline] motion-safe:[&:popover-open]:animate-[lf-float_120ms_ease-out]"
		ontoggle={(event) => (near = event.newState === 'open')}
	>
		{#if near}
			<AdCard
				ad={card}
				lang={locale}
				sample={{
					title: m.litfassSampleTitle(),
					body: m.litfassSampleBody(),
					cta: m.litfassSampleCta()
				}}
			/>
		{/if}
	</div>

	<div class="what min-w-0 [grid-area:what]">
		<h3 class="text-[1.05rem] leading-[1.3] font-extrabold text-strong [overflow-wrap:anywhere]">
			<a href="/litfass/ad/{ad.id}" class="hover:text-accent hover:underline">{title}</a>
		</h3>
		<p
			class="state mt-[0.3rem] flex flex-wrap items-center gap-x-[0.6rem] gap-y-1 text-[0.8rem] text-muted"
		>
			<StateChip state={standing} />
			{#if boosted}
				<span class="boosted inline-flex items-center gap-[0.3rem] font-bold text-accent">
					<IconRocket class="size-3.5" aria-hidden="true" />
					{m.litfassBoostedUntil({ date: formatDate(new Date(boosted)) })}
				</span>
			{/if}
			{#if note}<span>{note}</span>{/if}
		</p>
		<p class="where mt-[0.3rem] text-[0.8rem] text-muted [overflow-wrap:anywhere]">
			{[shortLink(ad.url), runs].filter(Boolean).join(' · ')}
		</p>
	</div>

	{#if result?.views}
		<dl
			class="grid [grid-area:figures] grid-cols-[1.1fr_0.8fr_1.2fr] gap-x-3 gap-y-0 [grid-template-rows:auto_1fr] min-[34rem]:gap-y-3 min-[34rem]:[grid-template-rows:none]"
		>
			<div
				class="views [grid-row:1/3] min-[34rem]:[grid-row:auto] after:mt-[0.3rem] after:block after:h-[0.35rem] after:rounded-full after:content-[''] after:[background:linear-gradient(to_right,var(--accent)_calc(var(--share)*100%),var(--bg-2)_calc(var(--share)*100%))]"
				style:--share={result.views / figures!.most}
			>
				<dt class="text-xs text-muted">{m.litfassViewsSeries()}</dt>
				<dd class="text-[1.05rem] font-extrabold [font-variant-numeric:tabular-nums] text-strong">
					{number.format(result.views)}
				</dd>
			</div>
			<div class="[grid-row:1/3] min-[34rem]:[grid-row:auto]">
				<dt class="text-xs text-muted">{m.litfassClicksSeries()}</dt>
				<dd class="text-[1.05rem] font-extrabold [font-variant-numeric:tabular-nums] text-strong">
					{number.format(result.clicks)}
				</dd>
			</div>
			<div class="click-rate contents min-[34rem]:block">
				<dt class="col-start-3 text-xs text-muted min-[34rem]:col-auto">{m.litfassClickRate()}</dt>
				<dd
					class="col-start-3 text-[1.05rem] font-extrabold [font-variant-numeric:tabular-nums] text-strong min-[34rem]:col-auto"
				>
					{percent.format(result.ctr / 100)}
				</dd>
				{#if ahead}
					<dd
						class={[
							'lead flex items-center gap-1 text-xs leading-[1.3] font-semibold',
							ahead > 0 ? 'is-ahead [color:var(--good)]' : 'text-muted',
							'col-span-full mt-2 min-[34rem]:col-auto min-[34rem]:mt-0'
						]}
					>
						{#if ahead > 0}
							<IconTrendingUp class="size-3.5" aria-hidden="true" />
							{m.litfassAbove({ points: number.format(ahead) })}
						{:else}
							<IconTrendingDown class="size-3.5" aria-hidden="true" />
							{m.litfassBelow({ points: number.format(-ahead) })}
						{/if}
					</dd>
				{/if}
			</div>
		</dl>
	{:else if figures && standing !== 'unfinished'}
		<p class="none [grid-area:figures] text-[0.85rem] text-muted">{m.litfassNotSeen()}</p>
	{/if}

	<div
		class="do flex [grid-area:do] items-center justify-between gap-[0.35rem] border-t border-line pt-[0.4rem] min-[34rem]:justify-end min-[34rem]:border-t-0 min-[34rem]:pt-0"
	>
		{#if standing === 'unfinished'}
			<a
				class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 min-h-9 relative px-3.5 text-[0.825rem] after:absolute after:inset-x-0 after:-inset-y-1.5"
				href="/litfass/ad/{ad.id}#lf-texts-title"
			>
				{m.litfassWriteText()}
			</a>
		{:else if standing === 'ended'}
			<a
				class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 min-h-9 relative px-3.5 text-[0.825rem] after:absolute after:inset-x-0 after:-inset-y-1.5"
				href="/litfass/ad/{ad.id}#lf-plan-title"
			>
				{m.litfassRunAgain()}
			</a>
		{:else}
			<Switch
				checked={standing !== 'paused'}
				aria-label={m.litfassShowAdvert({ title })}
				onchange={(event) => onshow(event.currentTarget.checked)}
			/>
		{/if}
		<RowMenu
			label="{m.litfassMoreActions()}: {title}"
			items={[
				{ icon: IconPencil, label: m.litfassEdit(), href: `/litfass/ad/${ad.id}` },
				{
					icon: IconCopyPlus,
					label: m.litfassDuplicate(),
					hint: m.litfassDuplicateHint(),
					run: oncopy
				},
				{
					icon: IconRocket,
					label: m.litfassBoost(),
					hint: m.litfassBoostCost(),
					run: onboost
				},
				{ icon: IconExternalLink, label: m.litfassOpenLink(), href: httpUrl(ad.url) },
				{ icon: IconTrash2, label: m.litfassDelete(), run: onremove, bad: true }
			]}
		/>
	</div>
</article>
