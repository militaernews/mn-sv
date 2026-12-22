<script lang="ts">
	/** What is worth doing next, each with the step that settles it. */
	import IconCalendarClock from '~icons/lucide/calendar-clock';
	import IconContrast from '~icons/lucide/contrast';
	import IconMapPinned from '~icons/lucide/map-pinned';
	import IconMousePointerClick from '~icons/lucide/mouse-pointer-click';
	import IconOctagonMinus from '~icons/lucide/octagon-minus';
	import IconPencilLine from '~icons/lucide/pencil-line';
	import IconPower from '~icons/lucide/power';
	import IconStar from '~icons/lucide/star';
	import { formatDate } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { NavIcon } from '#lib/sitePages.js';
	import { READABLE } from './adForm.js';
	import { adState, notices, titleOf, type Notice } from './adList.js';
	import type { Manager } from './manager.svelte.js';
	import { BUY_STARS } from './names.js';

	let { manager, hasTelegram }: { manager: Manager; hasTelegram: boolean } = $props();

	const SHOWN = 3;
	let all = $state(false);
	const list = $derived(
		// Without any advert the page itself says what to do.
		notices({
			me: manager.me.value,
			ads: manager.ads.value,
			places: manager.places.value,
			stats: manager.stats.value
		}).filter(({ kind }) => kind !== 'noAds')
	);

	interface Hint {
		icon: NavIcon;
		text: string;
		action?: string;
		href?: string;
		run?: () => void;
		urgent?: boolean;
	}

	function hintOf(notice: Notice): Hint {
		const locale = localeState.value;
		const number = (value: number, options?: Intl.NumberFormatOptions) =>
			new Intl.NumberFormat(locale, { maximumFractionDigits: 1, ...options }).format(value);
		const title = 'ad' in notice ? titleOf(notice.ad, locale) : '';
		const edit = (part: string) =>
			'ad' in notice ? `/litfass/ad/${notice.ad.id}#lf-${part}-title` : '';
		switch (notice.kind) {
			case 'unfinished':
				return {
					icon: IconPencilLine,
					text: m.litfassHintUnfinished({ count: number(notice.count) }),
					action: m.litfassHintShow(),
					run: () => (manager.only = 'unfinished')
				};
			case 'nothingLive': {
				const off = manager.ads.value?.some((ad) => adState(ad) === 'paused');
				return {
					icon: IconPower,
					text: m.litfassHintNothingLive(),
					urgent: true,
					...(off
						? { action: m.litfassHintShowOff(), run: () => (manager.only = 'paused') }
						: { action: m.litfassNewAdvert(), href: '/litfass/new' })
				};
			}
			case 'noStars':
				return {
					icon: IconStar,
					text: m.litfassHintNoStars(),
					urgent: true,
					...(hasTelegram && { action: m.litfassBuyStars(), href: BUY_STARS })
				};
			case 'blocked':
				return {
					icon: IconOctagonMinus,
					text: m.litfassHintBlocked({ count: number(notice.count) }),
					urgent: true,
					action: m.litfassHintShow(),
					href: '#placements'
				};
			case 'ending':
				return {
					icon: IconCalendarClock,
					text: m.litfassHintEnding({ title, date: formatDate(notice.last) }),
					action: m.litfassHintExtend(),
					href: edit('plan')
				};
			case 'unreadable':
				return {
					icon: IconContrast,
					text: m.litfassHintUnreadable({
						title,
						value: number(notice.value),
						limit: number(READABLE)
					}),
					urgent: true,
					action: m.litfassReadFix(),
					run: () => void manager.recolour(notice.ad)
				};
			case 'weak':
				return {
					icon: IconMousePointerClick,
					text: m.litfassHintWeak({
						title,
						rate: number(notice.value / 100, { style: 'percent' }),
						average: number((manager.stats.value?.ctr ?? 0) / 100, { style: 'percent' })
					}),
					action: m.litfassHintRewrite(),
					href: edit('texts')
				};
			default:
				return {
					icon: IconMapPinned,
					text: m.litfassHintNoPlacements(),
					action: m.litfassHintSeeHow(),
					href: '#placements'
				};
		}
	}
</script>

{#if list.length}
	<section aria-labelledby="lf-next-title">
		<h2 id="lf-next-title">{m.litfassNextSteps()}</h2>
		<ul>
			{#each all ? list : list.slice(0, SHOWN) as notice (`${notice.kind}${'ad' in notice ? notice.ad.id : ''}`)}
				{const hint = $derived(hintOf(notice))}
				{const Icon = $derived(hint.icon)}
				<li class={[hint.urgent && 'is-urgent']}>
					<span class="icon" aria-hidden="true"><Icon class="size-4.5" /></span>
					<div>
						<p>{hint.text}</p>
						{#if hint.href}
							<a
								class="lf-button is-small"
								href={hint.href}
								target={hint.href.startsWith('http') ? '_blank' : undefined}
								rel={hint.href.startsWith('http') ? 'noreferrer' : undefined}>{hint.action}</a
							>
						{:else if hint.run}
							<button type="button" class="lf-button is-small" onclick={hint.run}>
								{hint.action}
							</button>
						{/if}
					</div>
				</li>
			{/each}
		</ul>
		{#if list.length > SHOWN}
			<button type="button" class="lf-link" aria-expanded={all} onclick={() => (all = !all)}>
				{all ? m.litfassHintFewer() : m.litfassHintMore({ count: String(list.length - SHOWN) })}
			</button>
		{/if}
	</section>
{/if}

<style>
	section {
		margin-bottom: 1rem;
	}
	h2 {
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
	}
	ul {
		margin-top: 0.4rem;
		border: 1px solid var(--line);
		border-radius: 1.125rem;
		background: var(--card);
	}
	li {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 0.75rem;
		padding: 0.6rem 0.75rem;
	}
	/* The button moves below the text only where it would leave it too little room. */
	li div {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem 0.75rem;
	}
	li + li {
		border-top: 1px solid var(--line);
	}
	.icon {
		--tone: var(--accent);
		display: grid;
		width: 2rem;
		height: 2rem;
		place-items: center;
		border-radius: 999px;
		background: color-mix(in srgb, var(--tone) 13%, transparent);
		color: var(--tone);
	}
	.is-urgent .icon {
		--tone: var(--doubt);
	}
	p {
		flex: 1 1 11.5rem;
		font-size: 0.9rem;
		line-height: 1.4;
		overflow-wrap: anywhere;
	}
	@media (prefers-reduced-motion: no-preference) {
		li {
			animation: arrive 200ms ease-out;
		}
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(0.3rem);
		}
	}
</style>
