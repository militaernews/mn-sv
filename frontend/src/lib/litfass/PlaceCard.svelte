<script lang="ts">
	/** One placement: its rules, what visitors see there right now and how to build it in. */
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import IconCopy from '~icons/lucide/copy';
	import IconDices from '~icons/lucide/dices';
	import { activeAds, pickAd, parseFeed, type Feed } from '../../../../litfass/src/index.js';
	import FilterChips from '#lib/FilterChips.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { copyText } from '#lib/toast.svelte.js';
	import AdCard from './AdCard.svelte';
	import { PLACEMENTS } from './adForm.js';
	import Failed from './Failed.svelte';
	import type { Manager } from './manager.svelte.js';
	import { categoryNames, PLACE_KINDS, PLACEMENT_NAMES } from './names.js';
	import { snippetOf } from './snippet.js';
	import Switch from './Switch.svelte';
	import type { Ad, Publisher, Result } from './types.js';

	let {
		place,
		manager,
		result,
		days
	}: { place: Publisher; manager: Manager; result?: Result; days?: number } = $props();

	const id = $props.id();
	const locale = $derived(localeState.value);
	const kind = $derived(PLACE_KINDS[place.kind as keyof typeof PLACE_KINDS] ?? PLACE_KINDS.web);
	const Icon = $derived(kind.icon);
	const number = $derived(new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }));
	const percent = $derived(
		new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 })
	);

	// The same feed the website or the bot reads. Asking for it counts nothing.
	let feed = $state.raw<Feed>();
	let failed = $state(false);
	let busy = $state(false);
	let seen = $state(false);
	async function look() {
		busy = true;
		try {
			const answer = await fetch(`/litfass/v1/feed/${place.key}`, { cache: 'no-store' });
			if (!answer.ok) throw new Error(String(answer.status));
			feed = parseFeed(await answer.json());
			failed = false;
			draw();
		} catch {
			failed = true;
		} finally {
			busy = false;
		}
	}
	/** Long lists ask for a feed when its placement comes into view. */
	function whenSeen(card: HTMLElement) {
		const watch = new IntersectionObserver(
			([entry]) => {
				if (!entry.isIntersecting) return;
				watch.disconnect();
				seen = true;
			},
			{ rootMargin: '300px' }
		);
		watch.observe(card);
		return () => watch.disconnect();
	}
	const wanted = $derived(seen && !place.blocked);
	$effect(() => {
		if (wanted) untrack(look);
	});

	let picked = $state<(typeof PLACEMENTS)[number]>();
	const spot = $derived(picked ?? kind.spot);
	const running = $derived.by(() => {
		const ads = feed ? activeAds(feed, spot) : [];
		const total = ads.reduce((sum, ad) => sum + (ad.weight ?? 1), 0);
		return ads
			.map((ad) => ({ ad, share: (ad.weight ?? 1) / total }))
			.toSorted((a, b) => b.share - a.share);
	});
	let drawn = $state.raw<Ad | null>(null);
	/** Picks an advert the way a visit does: by chance, more often the higher its weight. */
	function draw() {
		drawn = feed ? pickAd(feed, { placement: spot, exclude: drawn ? [drawn.id] : [] }) : null;
	}
	const nameOf = (ad: Ad) => (ad.text[locale] ?? ad.text.en).title;

	async function rule(fields: Partial<Publisher>) {
		if (await manager.setPlace(place, fields)) void look();
	}

	let price = $derived(place.price_per_click ?? 1);
	const priceOk = $derived(Number.isInteger(price) && price >= 0);

	const snippet = $derived(snippetOf(place, page.url.origin));
</script>

<article
	aria-labelledby="{id}-name"
	{@attach whenSeen}
	class="grid gap-4 rounded-[1.25rem] border border-line bg-card p-[1.1rem]"
>
	<header class="flex items-start gap-[0.85rem]">
		<span
			class="kind grid size-11 flex-none place-items-center rounded-[0.85rem] bg-accent-soft text-accent"
			aria-hidden="true"><Icon class="size-5" /></span
		>
		<div class="min-w-0">
			<h3
				id="{id}-name"
				class="text-[1.15rem] leading-[1.3] font-extrabold text-strong [overflow-wrap:anywhere]"
			>
				{place.name}
			</h3>
			<p class="mt-[0.15rem] text-[0.85rem] text-muted">
				{[
					kind.label(),
					categoryNames(place.categories) || m.litfassEveryTopic(),
					place.audience_size && m.litfassReaches({ people: number.format(place.audience_size) })
				]
					.filter(Boolean)
					.join(' · ')}
			</p>
			{#if days}
				<p class="mt-[0.15rem] text-[0.85rem] text-muted">
					{result?.views
						? m.litfassSummary({
								days: String(days),
								views: number.format(result.views),
								clicks: number.format(result.clicks),
								rate: percent.format(result.ctr / 100)
							})
						: m.litfassPlaceQuiet({ days: String(days) })}
				</p>
			{/if}
		</div>
	</header>

	{#if place.blocked}
		<p
			class="blocked rounded-[0.85rem] px-[0.85rem] py-[0.6rem] text-[0.9rem] font-semibold [color:var(--doubt)] [background:color-mix(in_srgb,var(--doubt)_12%,transparent)]"
		>
			{m.litfassPlaceBlocked()}
		</p>
	{/if}

	<div
		class="work grid gap-x-8 gap-y-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,20rem),1fr))]"
	>
		<section aria-labelledby="{id}-rules" class="grid min-w-0 content-start gap-[0.6rem]">
			<h4 id="{id}-rules" class="text-[0.8rem] font-bold text-muted">{m.litfassRules()}</h4>
			<label class="flex min-h-11 cursor-pointer items-center gap-[0.8rem]">
				<Switch
					checked={Boolean(place.allow_free)}
					onchange={(event) => rule({ allow_free: event.currentTarget.checked })}
				/>
				<span class="text-[0.925rem] font-bold text-strong"
					>{m.litfassAllowFree()}<small class="block text-[0.8rem] font-medium text-muted"
						>{m.litfassAllowFreeHint()}</small
					></span
				>
			</label>
			<label class="flex min-h-11 cursor-pointer items-center gap-[0.8rem]">
				<Switch
					checked={Boolean(place.boost_only)}
					onchange={(event) => rule({ boost_only: event.currentTarget.checked })}
				/>
				<span class="text-[0.925rem] font-bold text-strong"
					>{m.litfassBoostOnly()}<small class="block text-[0.8rem] font-medium text-muted"
						>{m.litfassBoostOnlyHint()}</small
					></span
				>
			</label>
			<form
				class="flex flex-wrap items-center gap-[0.6rem]"
				onsubmit={(event) => {
					event.preventDefault();
					if (priceOk) void manager.setPlace(place, { price_per_click: price });
				}}
			>
				<label for="{id}-price" class="flex-[1_1_12rem]">
					<span class="text-[0.925rem] font-bold text-strong"
						>{m.litfassPricePerClick()}<small class="block text-[0.8rem] font-medium text-muted"
							>{m.litfassPriceHint()}</small
						></span
					>
				</label>
				<input
					id="{id}-price"
					type="number"
					inputmode="numeric"
					min="0"
					step="1"
					required
					bind:value={price}
					class="min-h-11 w-[5.5rem] rounded-[0.8rem] border border-line bg-page px-[0.8rem] text-base [font-variant-numeric:tabular-nums] text-strong [&:user-invalid]:[border-color:var(--bad)]"
				/>
				{#if priceOk && price !== (place.price_per_click ?? 1)}
					<button
						class="btn btn-primary h-auto min-h-11 rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 justify-self-start"
						>{m.litfassSave()}</button
					>
				{/if}
			</form>
		</section>

		{#if !place.blocked}
			<section
				aria-labelledby="{id}-now"
				aria-busy={busy}
				class="grid min-w-0 content-start gap-[0.6rem]"
			>
				<h4 id="{id}-now" class="text-[0.8rem] font-bold text-muted">{m.litfassHereNow()}</h4>
				{#if failed}
					<Failed text={m.litfassFeedFailed()} {busy} retry={look} />
				{:else if feed}
					<FilterChips
						small
						label={m.litfassSpot()}
						options={PLACEMENTS.map((key) => ({ id: key, label: PLACEMENT_NAMES[key].label() }))}
						bind:value={() => spot, (next) => (picked = next)}
						onpick={() => draw()}
					/>
					{#if running.length}
						<ul class="grid gap-[0.3rem]">
							{#each running.slice(0, 6) as { ad, share } (ad.id)}
								<li
									class="flex items-center justify-between gap-3 rounded-[0.6rem] px-[0.7rem] py-[0.35rem] text-[0.875rem] [background:linear-gradient(to_right,var(--accent-soft)_calc(var(--share)*100%),var(--bg-2)_calc(var(--share)*100%))]"
									style:--share={share}
								>
									<span class="min-w-0 [overflow-wrap:anywhere]">{nameOf(ad)}</span><b
										class="[font-variant-numeric:tabular-nums] text-strong"
										>{percent.format(share)}</b
									>
								</li>
							{/each}
						</ul>
						<p class="note text-[0.8rem] leading-[1.45] text-muted">
							{running.length > 6
								? m.litfassMoreAdverts({ count: String(running.length - 6) })
								: ''}
							{m.litfassShareHint()}
						</p>
						{#if drawn}
							<div
								class="drawn w-[min(100%,23rem)] motion-safe:animate-[lf-place-drawn-arrive_200ms_ease-out]"
							>
								{#key drawn.id}<AdCard ad={drawn} lang={locale} />{/key}
							</div>
							{#if running.length > 1}
								<button
									type="button"
									class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 min-h-9 relative px-3.5 text-[0.825rem] after:absolute after:inset-x-0 after:-inset-y-1.5 justify-self-start"
									onclick={draw}
								>
									<IconDices class="size-4" aria-hidden="true" />{m.litfassDrawAnother()}
								</button>
							{/if}
						{/if}
					{:else}
						<p class="note text-[0.8rem] leading-[1.45] text-muted">
							{place.allow_free ? m.litfassNothingRuns() : m.litfassNothingPaidRuns()}
						</p>
					{/if}
				{:else}
					<div
						class="ghost h-36 animate-pulse rounded-[0.85rem] bg-page-2 motion-reduce:animate-none"
					></div>
				{/if}
			</section>
		{/if}
	</div>

	<details class="border-t border-line pt-[0.35rem]">
		<summary
			class="flex min-h-11 cursor-pointer items-center gap-[0.4rem] text-[0.9rem] font-bold text-accent"
			>{m.litfassBuildIn()}</summary
		>
		{#if place.kind === 'channel'}
			<p class="text-[0.875rem] leading-normal">{m.litfassBuildInChannel()}</p>
		{:else}
			<p class="text-[0.875rem] leading-normal">
				{m.litfassBuildInText()}
				<a href="/docs/litfass" class="font-bold text-accent underline">{m.litfassReadGuide()}</a>
			</p>
			<pre
				class="my-[0.6rem] overflow-x-auto rounded-[0.85rem] bg-code px-4 py-[0.85rem] text-[0.8rem] leading-[1.55]"><code
					>{snippet}</code
				></pre>
			<button
				type="button"
				class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 min-h-9 relative px-3.5 text-[0.825rem] after:absolute after:inset-x-0 after:-inset-y-1.5"
				onclick={() => copyText(snippet, m.litfassCodeCopied(), m.toastCopyFailed())}
			>
				<IconCopy class="size-4" aria-hidden="true" />{m.litfassCopyCode()}
			</button>
		{/if}
		<p
			class="key mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[0.875rem] leading-normal [overflow-wrap:anywhere]"
		>
			<span>{m.litfassKey()} <code>{place.key}</code></span>
			<button
				type="button"
				class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 min-h-9 relative px-3.5 text-[0.825rem] after:absolute after:inset-x-0 after:-inset-y-1.5"
				onclick={() => copyText(place.key, m.litfassKeyCopied(), m.toastCopyFailed())}
			>
				<IconCopy class="size-4" aria-hidden="true" />{m.litfassCopyKey()}
			</button>
		</p>
	</details>
</article>

<style>
	@keyframes -global-lf-place-drawn-arrive {
		from {
			opacity: 0;
			transform: translateY(0.3rem);
		}
	}
</style>
