<script lang="ts">
	/** A channel nobody asked for: drawn at random from the list as it is filtered right now. The
	 *  next one is fetched while this one is read, so "another one" answers at once. */
	import { onMount } from 'svelte';
	import { fly, slide } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconDices from '~icons/lucide/dices';
	import IconX from '~icons/lucide/x';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { pageKey } from '#lib/shortcuts.svelte.js';
	import { categoryLabel, isCategory } from '#lib/newsmix/analysis.js';
	import { compact, full } from '#lib/newsmix/format.js';
	import { languageLabel } from '#lib/newsmix/languages.js';
	import { displayName } from '#lib/newsmix/names.js';
	import { queryParams, type ChannelQuery } from '#lib/newsmix/query.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import type { DrawnChannel } from '#lib/newsmix/types.js';
	import ChannelAvatar from './ChannelAvatar.svelte';
	import FavoriteButton from './FavoriteButton.svelte';
	import OfficialBadge from './OfficialBadge.svelte';

	let { query, onclose }: { query: ChannelQuery; onclose: () => void } = $props();

	const locale = $derived(localeState.value);
	let drawn = $state.raw<DrawnChannel | null>(null);
	let busy = $state(false);
	let failed = $state(false);
	/** How often a channel was drawn; turns the dice. */
	let turns = $state(0);
	let seen: number[] = [];
	/** The list a waiting channel was drawn from: after a filter changed it is no use. */
	let waiting: { from: string; answer: Promise<DrawnChannel | null> } | null = null;

	const address = $derived(queryParams(query).toString());

	async function ask(from: string): Promise<DrawnChannel | null> {
		const params = new URLSearchParams(from);
		if (seen.length) params.set('seen', seen.join(','));
		const response = await fetch(`/newsmix/api/channels/random?${params}`);
		if (response.status === 404) return null;
		if (!response.ok) throw new Error(`HTTP ${response.status}`);
		return (await response.json()) as DrawnChannel;
	}

	async function draw() {
		if (busy) return;
		busy = true;
		failed = false;
		turns += 1;
		const from = address;
		try {
			const ready = waiting?.from === from ? waiting.answer : ask(from);
			waiting = null;
			drawn = await ready;
			failed = drawn === null;
			if (drawn) {
				seen = [...seen, drawn.channel.channelId].slice(-40);
				const answer = ask(from);
				// Handled when it is needed; a failed preparation just asks again.
				answer.catch(() => (waiting = null));
				waiting = { from, answer };
			}
		} catch {
			failed = true;
		} finally {
			busy = false;
		}
	}
	onMount(() => void draw());

	const label = $derived(
		drawn ? displayName(drawn.channel.name, drawn.channel.username, drawn.channel.language) : ''
	);
	const facts = $derived(
		drawn
			? [
					{ value: drawn.channel.subscribers, label: m.nmFigureSubscribers() },
					{ value: drawn.channel.cited, label: m.nmFigureCited() },
					{ value: drawn.channel.perDay, label: m.nmFigureActive() }
				].filter((fact) => fact.value != null)
			: []
	);
	const move = $derived(
		prefersReducedMotion.current ? { duration: 0 } : { x: 28, duration: 220, delay: 60 }
	);
</script>

<svelte:window
	onkeydown={(event) => {
		if (pageKey(event) !== 'r') return;
		event.preventDefault();
		void draw();
	}}
/>

<section
	class="drawn"
	aria-label={m.nmSurpriseTitle()}
	transition:slide={{ duration: prefersReducedMotion.current ? 0 : 220 }}
>
	<div class="inner">
		<header>
			<IconDices class="size-4 shrink-0" aria-hidden="true" />
			<p>
				<b>{m.nmSurpriseTitle()}</b>
				{#if drawn}<span>{m.nmSurpriseFrom({ count: full(drawn.from, locale) })}</span>{/if}
			</p>
			<button type="button" class="shut" aria-label={m.uiClose()} onclick={onclose}>
				<IconX class="size-4" aria-hidden="true" />
			</button>
		</header>

		<div class="stage" aria-live="polite" aria-busy={busy}>
			{#if drawn}
				{const channel = $derived(drawn.channel)}
				{#key channel.channelId}
					<div class="person" in:fly={move}>
						<ChannelAvatar
							name={label}
							username={channel.username}
							avatarUrl={channel.avatar}
							size="lg"
							priority
						/>
						<div class="words">
							<h2>
								<a href="/newsmix/channel/{channel.channelId}">{label}</a>
								{#if channel.official}<OfficialBadge size="xs" />{/if}
							</h2>
							<p class="meta">
								{[
									channel.region
										? `${regionFlag(channel.region) ?? ''} ${regionName(channel.region, locale)}`.trim()
										: null,
									channel.language ? languageLabel(channel.language, locale) : null,
									isCategory(channel.category) ? categoryLabel(channel.category) : null
								]
									.filter(Boolean)
									.join(' · ')}
							</p>
							<p class="text">{drawn.description ?? m.nmSurpriseNoText()}</p>
							{#if drawn.topics.length}
								<ul class="topics">
									{#each drawn.topics as topic (topic)}<li>{topic}</li>{/each}
								</ul>
							{/if}
						</div>
						{#if facts.length}
							<dl>
								{#each facts as fact (fact.label)}
									<div>
										<dd>{compact(fact.value ?? 0, locale)}</dd>
										<dt>{fact.label}</dt>
									</div>
								{/each}
							</dl>
						{/if}
					</div>
				{/key}
			{:else if failed}
				<p class="text">{m.nmSurpriseFailed()}</p>
			{:else}
				<div class="person wait" aria-hidden="true">
					<span class="blank round"></span>
					<div class="words">
						<span class="blank"></span><span class="blank"></span><span class="blank"></span>
					</div>
				</div>
			{/if}
		</div>

		<div class="deeds">
			{#if drawn}
				<a class="go" href="/newsmix/channel/{drawn.channel.channelId}">
					{m.nmSurpriseOpen()}<IconArrowRight class="size-4" aria-hidden="true" />
				</a>
			{/if}
			<button type="button" class="again" onclick={draw}>
				<span class="dice" style:--turns={turns}
					><IconDices class="size-4" aria-hidden="true" /></span
				>
				{m.nmSurpriseNext()}
				<kbd aria-hidden="true">R</kbd>
			</button>
			{#if drawn}
				<span class="heart"
					><FavoriteButton channelId={drawn.channel.channelId} name={label} /></span
				>
			{/if}
		</div>
	</div>
</section>

<style>
	.drawn {
		overflow: clip;
	}
	.inner {
		margin-bottom: 1rem;
		border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--line));
		border-radius: 1.1rem;
		background:
			radial-gradient(120% 160% at 0% 0%, var(--accent-soft), transparent 60%), var(--card);
		padding: 0.6rem 1rem 1rem;
	}
	header {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		color: var(--accent);
	}
	header p {
		min-width: 0;
		flex: 1;
		font-size: 0.85rem;
		color: var(--muted);
	}
	header b {
		color: var(--strong);
	}
	.shut {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		flex: none;
		place-items: center;
		margin-right: -0.6rem;
		border-radius: 999px;
		color: var(--muted);
	}
	.shut:hover {
		background: var(--bg-2);
		color: var(--strong);
	}
	/* Channels say more or less about themselves; the buttons below must not jump each time. */
	.stage {
		display: grid;
		min-height: 9.5rem;
		overflow: clip;
	}
	.person {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: 0.6rem 1rem;
	}
	.words {
		min-width: 0;
		flex: 1 1 14rem;
	}
	h2 {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.3rem 0.5rem;
		font-size: 1.25rem;
		font-weight: 800;
		line-height: 1.25;
		color: var(--strong);
	}
	h2 a:hover {
		color: var(--accent);
	}
	.meta,
	.text {
		margin-top: 0.2rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.text {
		display: -webkit-box;
		overflow: hidden;
		margin-top: 0.45rem;
		font-size: 0.95rem;
		line-height: 1.5;
		color: var(--ink);
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
	}
	.topics {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		margin-top: 0.6rem;
	}
	.topics li {
		border-radius: 999px;
		background: var(--accent-soft);
		padding: 0.1rem 0.6rem;
		font-size: 0.78rem;
		font-weight: 600;
		color: var(--strong);
	}
	dl {
		display: flex;
		gap: 0.4rem 1.4rem;
	}
	dl div {
		display: grid;
	}
	dd {
		font-size: 1.25rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		line-height: 1.2;
		color: var(--strong);
	}
	dt {
		grid-row: 2;
		font-size: 0.75rem;
		color: var(--muted);
	}
	.deeds {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		margin-top: 0.8rem;
	}
	.go,
	.again {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		border-radius: 999px;
		padding-inline: 1.1rem;
		font-size: 0.9rem;
		font-weight: 700;
		transition:
			transform 150ms ease,
			background-color 150ms ease,
			border-color 150ms ease;
	}
	.go {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.again {
		border: 1px solid var(--line);
		background: var(--card);
		color: var(--strong);
	}
	.again:hover {
		border-color: var(--accent);
	}
	.go:active,
	.again:active {
		transform: scale(0.97);
	}
	.dice {
		display: inline-flex;
		rotate: calc(var(--turns) * 180deg);
		transition: rotate 350ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}
	kbd {
		border: 1px solid var(--line);
		border-radius: 0.4rem;
		padding: 0 0.4rem;
		font-family: inherit;
		font-size: 0.75rem;
		color: var(--muted);
	}
	.heart {
		margin-left: auto;
	}
	.blank {
		display: block;
		width: 70%;
		height: 0.9rem;
		margin-top: 0.7rem;
		border-radius: 0.4rem;
		background: color-mix(in srgb, var(--muted) 18%, transparent);
		animation: pulse 1.2s ease-in-out infinite alternate;
	}
	.round {
		width: 4rem;
		height: 4rem;
		margin-top: 0;
		border-radius: 999px;
	}
	@keyframes pulse {
		to {
			opacity: 0.45;
		}
	}
	@media (hover: none) {
		kbd {
			display: none;
		}
	}
	@media (width >= 48rem) {
		.person {
			flex-wrap: nowrap;
		}
		dl {
			flex: none;
			gap: 1.4rem;
			text-align: right;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.dice {
			rotate: none;
			transition: none;
		}
		.blank {
			animation: none;
		}
		.go,
		.again {
			transition: none;
		}
	}
</style>
