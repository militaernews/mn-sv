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
	let dock = $state<HTMLElement>();
	let viewEl = $state<HTMLElement>();
	let arrived = false;
	let tabsBefore = $state(false);
	let tabsAfter = $state(false);
	function measureTabs() {
		if (!nav || !nav.clientWidth) {
			tabsBefore = false;
			tabsAfter = false;
			return;
		}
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
		if (!nav || !nav.clientWidth) return;
		const active = nav.querySelector<HTMLElement>('[aria-current]');
		if (active) {
			const row = nav.getBoundingClientRect();
			const box = active.getBoundingClientRect();
			if (box.left < row.left) nav.scrollLeft -= row.left - box.left + 8;
			else if (box.right > row.right) nav.scrollLeft += box.right - row.right + 8;
		}
		measureTabs();
	});

	/* The phone dock is fixed above the page; floating notices and back-to-top clear it there. */
	$effect(() => {
		if (views.length <= 1) return;
		const phone = matchMedia('(width < 40rem)');
		const root = document.documentElement.style;
		const apply = () => {
			if (phone.matches) root.setProperty('--dock-height', '4.5rem');
			else root.removeProperty('--dock-height');
		};
		apply();
		phone.addEventListener('change', apply);
		return () => {
			phone.removeEventListener('change', apply);
			root.removeProperty('--dock-height');
		};
	});

	$effect(() => {
		const next = page.url.hash.slice(1);
		if (next || arrived) untrack(() => void open(next, arrived));
		arrived = true;
	});
	function headerOffset() {
		const value = parseFloat(
			getComputedStyle(document.documentElement).getPropertyValue('--site-header')
		);
		return (Number.isFinite(value) ? value : 64) + 8;
	}
	async function open(next: string, moved: boolean) {
		if (next === wanted) return;
		wanted = next;
		await tick();
		if (!moved) return;
		if (!matchMedia('(min-width: 40rem)').matches) {
			if (viewEl && viewEl.getBoundingClientRect().top < headerOffset()) {
				viewEl.scrollIntoView({ block: 'start' });
			}
			if (document.activeElement === document.body)
				dock?.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true });
			return;
		}
		if (!nav) return;
		// A link further down can lead to another view; it is gone then, and so is its place.
		if (nav.getBoundingClientRect().top < 0) nav.scrollIntoView({ block: 'start' });
		if (document.activeElement === document.body)
			nav.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true });
	}

	const glass = `isolate bg-base-100/60 backdrop-blur-[32px] backdrop-saturate-[1.8] [-webkit-backdrop-filter:blur(32px)_saturate(1.8)] border border-white/25 shadow-[inset_0_1px_1px_rgb(255_255_255_/_0.35),inset_0_-1px_1px_rgb(255_255_255_/_0.08),0_20px_50px_-16px_rgb(0_0_0_/_0.55)] before:pointer-events-none before:absolute before:inset-0 before:rounded-[inherit] before:bg-[linear-gradient(to_bottom,rgb(255_255_255_/_0.16),rgb(255_255_255_/_0)_45%)] before:content-[''] after:pointer-events-none after:absolute after:inset-0 after:z-[2] after:rounded-[inherit] after:shadow-[inset_0_1px_0_rgb(255_255_255_/_0.55),inset_0_-1px_0_rgb(255_255_255_/_0.14)] after:content-['']`;
	const lens =
		'shadow-[inset_0_1px_1px_rgb(255_255_255_/_0.4),inset_0_-1px_1px_rgb(255_255_255_/_0.1),0_2px_10px_-2px_rgb(0_0_0_/_0.35)] backdrop-blur-[8px] [-webkit-backdrop-filter:blur(8px)]';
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
			<div
				class="relative mb-6 hidden min-w-0 border-b border-line [mask-image:linear-gradient(to_right,transparent,#000_var(--from),#000_calc(100%_-_var(--to)),transparent)] sm:block"
				style:--from={tabsBefore ? '2rem' : '0rem'}
				style:--to={tabsAfter ? '2rem' : '0rem'}
			>
				<nav
					bind:this={nav}
					class="flex gap-1 overflow-x-auto overscroll-x-contain scroll-mt-[calc(var(--site-header)+0.5rem)] [scroll-snap-type:x_proximity] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
					aria-label={m.litfassViewsNav()}
					onscroll={measureTabs}
				>
					{#each views as { id, icon: Icon, label, count } (id)}
						<a
							href="#{id}"
							aria-current={view === id ? 'location' : undefined}
							class="relative inline-flex min-h-12 flex-none snap-start items-center gap-[0.45rem] px-[0.9rem] text-[0.95rem] font-bold whitespace-nowrap text-muted transition-colors hover:text-strong focus-visible:outline-offset-[-3px] motion-reduce:transition-none [&[aria-current]]:text-strong after:absolute after:inset-x-2 after:bottom-0 after:h-[3px] after:origin-center after:scale-x-[0.6] after:rounded-t-[3px] after:bg-accent after:opacity-0 after:transition-[opacity,transform] after:duration-200 after:content-[''] [&[aria-current]]:after:scale-x-100 [&[aria-current]]:after:opacity-100 motion-reduce:after:transition-none"
						>
							<Icon class="size-4.5" aria-hidden="true" />
							<span>{label()}</span>
							{#if count}<b
									class="rounded-full bg-page-2 px-2 py-[0.05rem] text-xs tabular-nums text-ink"
									>{count}</b
								>{/if}
						</a>
					{/each}
				</nav>
			</div>
		{/if}

		{#key view}
			<div
				bind:this={viewEl}
				class="scroll-mt-[calc(var(--site-header)+0.5rem)] motion-safe:animate-[come_180ms_ease-out]"
			>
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
			<footer
				class="mt-10 flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-line pt-3 text-[0.85rem] text-muted"
			>
				<a
					class="inline-flex min-h-11 items-center justify-center gap-[0.45rem] text-[0.9rem] font-bold text-accent hover:underline"
					href="/docs/litfass"
				>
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

		{#if views.length > 1}
			<div
				class="h-[calc(var(--dock-height,0px)_+_env(safe-area-inset-bottom))] sm:hidden"
				aria-hidden="true"
			></div>

			<nav
				bind:this={dock}
				aria-label={m.litfassViewsNav()}
				class="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-lg rounded-[1.75rem] sm:hidden {glass}"
			>
				<ul class="relative mx-auto flex max-w-lg px-1">
					{#each views as { id, icon: Icon, label, count } (id)}
						<li class="min-w-0 flex-1">
							<a
								href="#{id}"
								aria-current={view === id ? 'location' : undefined}
								class="relative flex h-14 min-w-0 flex-col items-center justify-center gap-0.5 text-[min(11px,3.05vw)] font-medium transition-colors {view ===
								id
									? 'text-primary'
									: 'text-base-content/60'}"
							>
								<span
									class="relative flex min-w-11 items-center justify-center rounded-2xl px-3 py-1 transition-all {view ===
									id
										? `${lens} bg-primary/20 ring-1 ring-primary/25`
										: ''}"
								>
									<Icon class="size-5" aria-hidden="true" />
									{#if count}
										<span
											class="badge badge-xs badge-primary absolute -top-1.5 left-3.5 font-mono tabular-nums"
										>
											{count}
										</span>
									{/if}
								</span>
								<span class="max-w-full truncate">{label()}</span>
							</a>
						</li>
					{/each}
				</ul>
			</nav>
		{/if}
	</Page>
{/key}

<style>
	@keyframes -global-come {
		from {
			opacity: 0;
			transform: translateY(0.4rem);
		}
	}
</style>
