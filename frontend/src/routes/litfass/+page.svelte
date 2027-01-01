<script lang="ts">
	/** The advert manager: adverts, placements, figures and the short links of one account. */
	import { tick, untrack } from 'svelte';
	import { page } from '$app/state';
	import IconBookOpen from '~icons/lucide/book-open';
	import IconChart from '~icons/lucide/chart-no-axes-column-increasing';
	import IconLink from '~icons/lucide/link';
	import IconMapPinned from '~icons/lucide/map-pinned';
	import IconMegaphone from '~icons/lucide/megaphone';
	import PageHeader from '#lib/PageHeader.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import FwdManager from '#lib/fwd/FwdManager.svelte';
	import { SORTS, STATES } from '#lib/litfass/adList.js';
	import Adverts from '#lib/litfass/Adverts.svelte';
	import Figures from '#lib/litfass/Figures.svelte';
	import Gate from '#lib/litfass/Gate.svelte';
	import { Manager, PERIODS } from '#lib/litfass/manager.svelte.js';
	import Page from '#lib/litfass/Page.svelte';
	import Places from '#lib/litfass/Places.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { keepInUrl } from '#lib/navigate.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const ready = $derived(data.signedIn && data.configured);

	const manager = new Manager();
	const asked = page.url.searchParams;
	manager.query = asked.get('q') ?? '';
	manager.only = STATES.find((state) => state === asked.get('state')) ?? 'all';
	manager.sort = SORTS.find((sort) => sort === asked.get('sort')) ?? 'views';
	manager.days = PERIODS.find((days) => String(days) === asked.get('days')) ?? 30;
	$effect(() =>
		keepInUrl({
			q: [manager.query.trim(), ''],
			state: [manager.only, 'all'],
			sort: [manager.sort, 'views'],
			days: [String(manager.days), '30']
		})
	);

	$effect(() => {
		if (ready) untrack(manager.load);
	});

	const views = $derived([
		...(ready
			? [
					{
						id: 'ads',
						icon: IconMegaphone,
						label: m.litfassTabsAds,
						count: manager.ads.value?.length
					},
					{
						id: 'placements',
						icon: IconMapPinned,
						label: m.litfassTabsPlacements,
						count: manager.places.value?.length
					},
					{ id: 'stats', icon: IconChart, label: m.litfassTabsStats }
				]
			: []),
		...(data.canLinks ? [{ id: 'links', icon: IconLink, label: m.litfassTabsLinks }] : [])
	]);
	/** The part of the address behind the `#` says which view is open, so each one can be linked to.
	 *  Servers never see it; without JavaScript an answered form shows the short links. */
	let wanted = $state(untrack(() => form) ? 'links' : '');
	const view = $derived((views.find(({ id }) => id === wanted) ?? views[0])?.id);

	let nav = $state<HTMLElement>();
	let arrived = false;
	let tabsBefore = $state(false);
	let tabsAfter = $state(false);
	function measureTabs() {
		if (!nav) return;
		tabsBefore = nav.scrollLeft > 4;
		tabsAfter = nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 4;
	}
	$effect(() => {
		if (!nav) return;
		void views;
		measureTabs();
		const observer = new ResizeObserver(measureTabs);
		observer.observe(nav);
		return () => observer.disconnect();
	});
	$effect(() => {
		void view;
		if (!nav) return;
		const active = nav.querySelector<HTMLElement>('[aria-current]');
		if (active) {
			const row = nav.getBoundingClientRect();
			const box = active.getBoundingClientRect();
			if (box.left < row.left) nav.scrollLeft -= row.left - box.left + 8;
			else if (box.right > row.right) nav.scrollLeft += box.right - row.right + 8;
		}
		measureTabs();
	});
	$effect(() => {
		const next = page.url.hash.slice(1);
		if (next || arrived) untrack(() => void open(next, arrived));
		arrived = true;
	});
	async function open(next: string, moved: boolean) {
		if (next === wanted) return;
		wanted = next;
		await tick();
		if (!moved || !nav) return;
		// A link further down can lead to another view; it is gone then, and so is its place.
		if (nav.getBoundingClientRect().top < 0) nav.scrollIntoView({ block: 'start' });
		if (document.activeElement === document.body)
			nav.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true });
	}
</script>

<svelte:head><meta name="robots" content="noindex" /></svelte:head>
<svelte:document
	onvisibilitychange={() => {
		if (ready && document.visibilityState === 'visible') manager.refresh();
	}}
/>

{#key localeState.value}
	<SeoHead title={m.litfassManagerTitle()} description={m.litfassIntroText()} path="/litfass" />

	<Page>
		<PageHeader title={m.litfassManagerTitle()} lead={m.litfassIntroText()} />
		{#if views.length > 1}
			<div class={['tabs', tabsBefore && 'has-before', tabsAfter && 'has-after']}>
				<nav bind:this={nav} aria-label={m.litfassViewsNav()} onscroll={measureTabs}>
					{#each views as { id, icon: Icon, label, count } (id)}
						<a href="#{id}" aria-current={view === id ? 'location' : undefined}>
							<Icon class="size-4.5" aria-hidden="true" />
							<span>{label()}</span>
							{#if count}<b>{count}</b>{/if}
						</a>
					{/each}
				</nav>
			</div>
		{/if}

		{#key view}
			<div class="view">
				<Gate signedIn={data.signedIn} configured={data.configured} next="/litfass">
					{#if view === 'ads'}
						<Adverts {manager} hasTelegram={data.hasTelegram} />
					{:else if view === 'placements'}
						<Places {manager} />
					{:else if view === 'stats'}
						<Figures {manager} />
					{/if}
				</Gate>
				{#if view === 'links'}
					<FwdManager links={data.links} stats={data.stats} {form} />
				{/if}
			</div>
		{/key}

		{#if ready}
			<footer>
				<a class="lf-link" href="/docs/litfass">
					<IconBookOpen class="size-4" aria-hidden="true" />{m.litfassReadGuide()}
				</a>
				{#if manager.me.value}
					{const me = $derived(manager.me.value)}
					<p>
						{m.litfassSignedInAs()}
						{[me.user.first_name || me.user.username, me.admin && m.litfassAdmin()]
							.filter(Boolean)
							.join(', ')}
					</p>
				{/if}
				{#if !data.hasTelegram}<p>{m.litfassStarsNeedTelegram()}</p>{/if}
			</footer>
		{/if}
	</Page>
{/key}

<style>
	.tabs {
		--from: 0rem;
		--to: 0rem;
		position: relative;
		min-width: 0;
		margin-bottom: 1.5rem;
		border-bottom: 1px solid var(--line);
		mask-image: linear-gradient(
			to right,
			transparent,
			#000 var(--from),
			#000 calc(100% - var(--to)),
			transparent
		);
	}
	.has-before {
		--from: 2rem;
	}
	.has-after {
		--to: 2rem;
	}
	nav {
		display: flex;
		gap: 0.25rem;
		overflow-x: auto;
		overscroll-behavior-inline: contain;
		scrollbar-width: none;
		scroll-snap-type: x proximity;
		scroll-margin-top: calc(var(--site-header) + 0.5rem);
	}
	nav::-webkit-scrollbar {
		display: none;
	}
	nav a {
		position: relative;
		display: inline-flex;
		min-height: 3rem;
		flex: none;
		align-items: center;
		gap: 0.45rem;
		padding: 0 0.9rem;
		font-size: 0.95rem;
		font-weight: 700;
		white-space: nowrap;
		scroll-snap-align: start;
		color: var(--muted);
		transition: color 150ms ease;
	}
	nav a:focus-visible {
		outline-offset: -3px;
	}
	nav a:hover,
	nav a[aria-current] {
		color: var(--strong);
	}
	nav a::after {
		content: '';
		position: absolute;
		inset: auto 0.5rem 0;
		height: 3px;
		border-radius: 3px 3px 0 0;
		background: var(--accent);
		opacity: 0;
		transform: scaleX(0.6);
		transition:
			opacity 150ms ease,
			transform 200ms ease;
	}
	nav a[aria-current]::after {
		opacity: 1;
		transform: none;
	}
	nav b {
		border-radius: 999px;
		background: var(--bg-2);
		padding: 0.05rem 0.5rem;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--ink);
	}
	footer {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 1.5rem;
		margin-top: 2.5rem;
		border-top: 1px solid var(--line);
		padding-top: 0.75rem;
		font-size: 0.85rem;
		color: var(--muted);
	}
	@media (max-width: 40rem) {
		nav a {
			padding: 0 0.75rem;
			font-size: 0.875rem;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.view {
			animation: come 180ms ease-out;
		}
	}
	@keyframes come {
		from {
			opacity: 0;
			transform: translateY(0.4rem);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		nav a,
		nav a::after {
			transition: none;
		}
	}
</style>
