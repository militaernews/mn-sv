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

<article class={['row', `is-${standing}`]}>
	<button
		type="button"
		class="look"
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
			<img src={card.image} alt="" loading="lazy" />
		{:else if card.emoji}
			<span aria-hidden="true">{card.emoji}</span>
		{:else}
			<IconPencil class="size-5" aria-hidden="true" />
		{/if}
	</button>
	<div
		id="{id}-look"
		popover="auto"
		class="lf-float near"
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

	<div class="what">
		<h3><a href="/litfass/ad/{ad.id}">{title}</a></h3>
		<p class="state">
			<StateChip state={standing} />
			{#if boosted}
				<span class="boosted">
					<IconRocket class="size-3.5" aria-hidden="true" />
					{m.litfassBoostedUntil({ date: formatDate(new Date(boosted)) })}
				</span>
			{/if}
			{#if note}<span>{note}</span>{/if}
		</p>
		<p class="where">{[shortLink(ad.url), runs].filter(Boolean).join(' · ')}</p>
	</div>

	{#if result?.views}
		<dl>
			<div class="views" style:--share={result.views / figures!.most}>
				<dt>{m.litfassViewsSeries()}</dt>
				<dd>{number.format(result.views)}</dd>
			</div>
			<div>
				<dt>{m.litfassClicksSeries()}</dt>
				<dd>{number.format(result.clicks)}</dd>
			</div>
			<div class="click-rate">
				<dt>{m.litfassClickRate()}</dt>
				<dd>{percent.format(result.ctr / 100)}</dd>
				{#if ahead}
					<dd class={['lead', ahead > 0 && 'is-ahead']}>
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
		<p class="none">{m.litfassNotSeen()}</p>
	{/if}

	<div class="do">
		{#if standing === 'unfinished'}
			<a class="lf-button is-small" href="/litfass/ad/{ad.id}#lf-texts-title">
				{m.litfassWriteText()}
			</a>
		{:else if standing === 'ended'}
			<a class="lf-button is-small" href="/litfass/ad/{ad.id}#lf-plan-title">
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

<style>
	.row {
		display: grid;
		/* The last column is as wide as its longest button, so the figures of all rows line up. */
		grid-template-columns: auto minmax(0, 1fr) minmax(18rem, 21rem) 12rem;
		grid-template-areas: 'look what figures do';
		align-items: center;
		gap: 0.75rem 1rem;
		border: 1px solid var(--line);
		border-radius: 1.125rem;
		background: var(--card);
		padding: 0.75rem;
		transition: border-color 150ms ease;
	}
	.row:hover {
		border-color: color-mix(in srgb, var(--accent) 45%, var(--line));
	}
	/* A small picture of the advert: its colours, what stands beside the text and its button. */
	.look {
		position: relative;
		display: grid;
		width: 4rem;
		height: 4rem;
		grid-area: look;
		place-items: center;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 0.85rem;
		font-size: 1.6rem;
		transition: transform 150ms ease;
	}
	.look::after {
		content: '';
		position: absolute;
		inset: auto 0 0;
		height: 0.3rem;
		background: var(--button);
	}
	.look:hover {
		transform: scale(1.05);
	}
	.look img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.is-paused .look,
	.is-ended .look,
	.is-unfinished .look {
		opacity: 0.6;
	}
	.near {
		width: 23rem;
		border: 0;
		border-radius: 1rem;
		background: none;
		position-area: block-end span-inline-end;
	}
	.what {
		min-width: 0;
		grid-area: what;
	}
	h3 {
		font-size: 1.05rem;
		line-height: 1.3;
		font-weight: 800;
		color: var(--strong);
		overflow-wrap: anywhere;
	}
	h3 a:hover {
		color: var(--accent);
		text-decoration: underline;
	}
	.state {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.6rem;
		margin-top: 0.3rem;
		font-size: 0.8rem;
		color: var(--muted);
	}
	.boosted {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		font-weight: 700;
		color: var(--accent);
	}
	.where {
		margin-top: 0.3rem;
		font-size: 0.8rem;
		color: var(--muted);
		overflow-wrap: anywhere;
	}
	dl {
		display: grid;
		grid-area: figures;
		grid-template-columns: 1.1fr 0.8fr 1.2fr;
		gap: 0.75rem;
	}
	dt {
		font-size: 0.75rem;
		color: var(--muted);
	}
	dd {
		font-size: 1.05rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	/* How its views compare with the advert that is seen most. */
	.views::after {
		content: '';
		display: block;
		height: 0.35rem;
		margin-top: 0.3rem;
		border-radius: 999px;
		background: linear-gradient(
			to right,
			var(--accent) calc(var(--share) * 100%),
			var(--bg-2) calc(var(--share) * 100%)
		);
	}
	.lead {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		font-size: 0.75rem;
		line-height: 1.3;
		font-weight: 600;
		color: var(--muted);
	}
	.is-ahead {
		color: var(--good);
	}
	.none {
		grid-area: figures;
		font-size: 0.85rem;
		color: var(--muted);
	}
	.do {
		display: flex;
		grid-area: do;
		align-items: center;
		justify-content: flex-end;
		gap: 0.35rem;
	}
	@media (max-width: 63.99rem) {
		.row {
			grid-template-columns: auto minmax(0, 1fr) auto;
			grid-template-areas:
				'look what do'
				'figures figures figures';
		}
	}
	@media (max-width: 34rem) {
		.row {
			grid-template-columns: auto minmax(0, 1fr);
			grid-template-areas:
				'look what'
				'figures figures'
				'do do';
			align-items: start;
		}
		.look {
			width: 3.25rem;
			height: 3.25rem;
			font-size: 1.35rem;
		}
		/* The comparison gets a line of its own; in the narrow column it would break into four. */
		dl {
			grid-template-rows: auto 1fr;
			row-gap: 0;
		}
		dl > div {
			grid-row: 1 / 3;
		}
		.click-rate {
			display: contents;
		}
		.click-rate > * {
			grid-column: 3;
		}
		.click-rate > .lead {
			grid-column: 1 / -1;
			margin-top: 0.5rem;
		}
		.do {
			justify-content: space-between;
			border-top: 1px solid var(--line);
			padding-top: 0.4rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.row,
		.look {
			transition: none;
		}
		.look:hover {
			transform: none;
		}
	}
</style>
