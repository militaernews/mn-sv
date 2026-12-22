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

<article aria-labelledby="{id}-name" {@attach whenSeen}>
	<header>
		<span class="kind" aria-hidden="true"><Icon class="size-5" /></span>
		<div>
			<h3 id="{id}-name">{place.name}</h3>
			<p>
				{[
					kind.label(),
					categoryNames(place.categories) || m.litfassEveryTopic(),
					place.audience_size && m.litfassReaches({ people: number.format(place.audience_size) })
				]
					.filter(Boolean)
					.join(' · ')}
			</p>
			{#if days}
				<p>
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
		<p class="blocked">{m.litfassPlaceBlocked()}</p>
	{/if}

	<div class="work">
		<section aria-labelledby="{id}-rules">
			<h4 id="{id}-rules">{m.litfassRules()}</h4>
			<label>
				<Switch
					checked={Boolean(place.allow_free)}
					onchange={(event) => rule({ allow_free: event.currentTarget.checked })}
				/>
				<span>{m.litfassAllowFree()}<small>{m.litfassAllowFreeHint()}</small></span>
			</label>
			<label>
				<Switch
					checked={Boolean(place.boost_only)}
					onchange={(event) => rule({ boost_only: event.currentTarget.checked })}
				/>
				<span>{m.litfassBoostOnly()}<small>{m.litfassBoostOnlyHint()}</small></span>
			</label>
			<form
				onsubmit={(event) => {
					event.preventDefault();
					if (priceOk) void manager.setPlace(place, { price_per_click: price });
				}}
			>
				<label for="{id}-price">
					<span>{m.litfassPricePerClick()}<small>{m.litfassPriceHint()}</small></span>
				</label>
				<input
					id="{id}-price"
					type="number"
					inputmode="numeric"
					min="0"
					step="1"
					required
					bind:value={price}
				/>
				{#if priceOk && price !== (place.price_per_click ?? 1)}
					<button class="lf-button is-main">{m.litfassSave()}</button>
				{/if}
			</form>
		</section>

		{#if !place.blocked}
			<section aria-labelledby="{id}-now" aria-busy={busy}>
				<h4 id="{id}-now">{m.litfassHereNow()}</h4>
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
						<ul>
							{#each running.slice(0, 6) as { ad, share } (ad.id)}
								<li style:--share={share}>
									<span>{nameOf(ad)}</span><b>{percent.format(share)}</b>
								</li>
							{/each}
						</ul>
						<p class="note">
							{running.length > 6
								? m.litfassMoreAdverts({ count: String(running.length - 6) })
								: ''}
							{m.litfassShareHint()}
						</p>
						{#if drawn}
							<div class="drawn">
								{#key drawn.id}<AdCard ad={drawn} lang={locale} />{/key}
							</div>
							{#if running.length > 1}
								<button type="button" class="lf-button is-small" onclick={draw}>
									<IconDices class="size-4" aria-hidden="true" />{m.litfassDrawAnother()}
								</button>
							{/if}
						{/if}
					{:else}
						<p class="note">
							{place.allow_free ? m.litfassNothingRuns() : m.litfassNothingPaidRuns()}
						</p>
					{/if}
				{:else}
					<div class="ghost"></div>
				{/if}
			</section>
		{/if}
	</div>

	<details>
		<summary>{m.litfassBuildIn()}</summary>
		{#if place.kind === 'channel'}
			<p>{m.litfassBuildInChannel()}</p>
		{:else}
			<p>{m.litfassBuildInText()} <a href="/docs/litfass">{m.litfassReadGuide()}</a></p>
			<pre><code>{snippet}</code></pre>
			<button
				type="button"
				class="lf-button is-small"
				onclick={() => copyText(snippet, m.litfassCodeCopied(), m.toastCopyFailed())}
			>
				<IconCopy class="size-4" aria-hidden="true" />{m.litfassCopyCode()}
			</button>
		{/if}
		<p class="key">
			<span>{m.litfassKey()} <code>{place.key}</code></span>
			<button
				type="button"
				class="lf-button is-small"
				onclick={() => copyText(place.key, m.litfassKeyCopied(), m.toastCopyFailed())}
			>
				<IconCopy class="size-4" aria-hidden="true" />{m.litfassCopyKey()}
			</button>
		</p>
	</details>
</article>

<style>
	article {
		display: grid;
		gap: 1rem;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
		padding: 1.1rem;
	}
	header {
		display: flex;
		align-items: flex-start;
		gap: 0.85rem;
	}
	header div {
		min-width: 0;
	}
	.kind {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		flex: none;
		place-items: center;
		border-radius: 0.85rem;
		background: var(--accent-soft);
		color: var(--accent);
	}
	h3 {
		font-size: 1.15rem;
		line-height: 1.3;
		font-weight: 800;
		color: var(--strong);
		overflow-wrap: anywhere;
	}
	header p {
		margin-top: 0.15rem;
		font-size: 0.85rem;
		color: var(--muted);
	}
	.blocked {
		border-radius: 0.85rem;
		background: color-mix(in srgb, var(--doubt) 12%, transparent);
		padding: 0.6rem 0.85rem;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--doubt);
	}
	.work {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
		gap: 1.25rem 2rem;
	}
	section {
		display: grid;
		min-width: 0;
		align-content: start;
		gap: 0.6rem;
	}
	h4 {
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
	}
	section > label {
		display: flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		gap: 0.8rem;
	}
	label span {
		font-size: 0.925rem;
		font-weight: 700;
		color: var(--strong);
	}
	small {
		display: block;
		font-size: 0.8rem;
		font-weight: 500;
		color: var(--muted);
	}
	form {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem;
	}
	form label {
		flex: 1 1 12rem;
	}
	input[type='number'] {
		width: 5.5rem;
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		background: var(--bg);
		padding: 0 0.8rem;
		font-size: 1rem;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	input[type='number']:user-invalid {
		border-color: var(--bad);
	}
	section ul {
		display: grid;
		gap: 0.3rem;
	}
	/* The bar behind a name is its share of all showings. */
	section li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		border-radius: 0.6rem;
		background: linear-gradient(
			to right,
			var(--accent-soft) calc(var(--share) * 100%),
			var(--bg-2) calc(var(--share) * 100%)
		);
		padding: 0.35rem 0.7rem;
		font-size: 0.875rem;
	}
	li span {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	b {
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.note {
		font-size: 0.8rem;
		line-height: 1.45;
		color: var(--muted);
	}
	.drawn {
		width: min(100%, 23rem);
	}
	section .lf-button {
		justify-self: start;
	}
	details {
		border-top: 1px solid var(--line);
		padding-top: 0.35rem;
	}
	summary {
		display: flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--accent);
	}
	details p {
		font-size: 0.875rem;
		line-height: 1.5;
	}
	details a {
		font-weight: 700;
		color: var(--accent);
		text-decoration: underline;
	}
	pre {
		margin: 0.6rem 0;
		overflow-x: auto;
		border-radius: 0.85rem;
		background: var(--code);
		padding: 0.85rem 1rem;
		font-size: 0.8rem;
		line-height: 1.55;
	}
	.key {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.75rem;
		margin-top: 0.75rem;
		overflow-wrap: anywhere;
	}
	.ghost {
		height: 9rem;
		border-radius: 0.85rem;
		background: var(--bg-2);
	}
	@media (prefers-reduced-motion: no-preference) {
		.drawn {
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
