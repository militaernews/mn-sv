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
	class="overflow-clip"
	aria-label={m.nmSurpriseTitle()}
	transition:slide={{ duration: prefersReducedMotion.current ? 0 : 220 }}
>
	<div
		class="mb-4 rounded-[1.1rem] border [border-color:color-mix(in_srgb,var(--accent)_45%,var(--line))] px-4 pt-[0.6rem] pb-4 [background:radial-gradient(120%_160%_at_0%_0%,var(--accent-soft),transparent_60%),var(--card)]"
	>
		<header class="flex items-center gap-2 text-accent">
			<IconDices class="size-4 shrink-0" aria-hidden="true" />
			<p class="min-w-0 flex-1 text-[0.85rem] text-muted">
				<b class="text-strong">{m.nmSurpriseTitle()}</b>
				{#if drawn}<span>{m.nmSurpriseFrom({ count: full(drawn.from, locale) })}</span>{/if}
			</p>
			<button
				type="button"
				class="grid size-11 flex-none place-items-center -mr-[0.6rem] rounded-full text-muted hover:bg-page-2 hover:text-strong"
				aria-label={m.uiClose()}
				onclick={onclose}
			>
				<IconX class="size-4" aria-hidden="true" />
			</button>
		</header>

		<div class="grid min-h-[9.5rem] overflow-clip" aria-live="polite" aria-busy={busy}>
			{#if drawn}
				{const channel = $derived(drawn.channel)}
				{#key channel.channelId}
					<div
						class="flex flex-wrap items-start gap-x-4 gap-y-[0.6rem] md:flex-nowrap"
						in:fly={move}
					>
						<ChannelAvatar
							name={label}
							username={channel.username}
							avatarUrl={channel.avatar}
							size="lg"
							priority
						/>
						<div class="min-w-0 flex-[1_1_14rem]">
							<h2
								class="flex flex-wrap items-center gap-x-2 gap-y-[0.3rem] text-[1.25rem] font-extrabold leading-[1.25] text-strong"
							>
								<a class="hover:text-accent" href="/newsmix/channel/{channel.channelId}">{label}</a>
								{#if channel.official}<OfficialBadge size="xs" />{/if}
							</h2>
							<p class="mt-[0.2rem] text-[0.875rem] text-muted">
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
							<p class="mt-[0.45rem] line-clamp-3 text-[0.95rem] leading-[1.5] text-ink">
								{drawn.description ?? m.nmSurpriseNoText()}
							</p>
							{#if drawn.topics.length}
								<ul class="mt-[0.6rem] flex flex-wrap gap-[0.35rem]">
									{#each drawn.topics as topic (topic)}<li
											class="rounded-full bg-accent-soft px-[0.6rem] py-[0.1rem] text-[0.78rem] font-semibold text-strong"
										>
											{topic}
										</li>{/each}
								</ul>
							{/if}
						</div>
						{#if facts.length}
							<dl
								class="flex gap-x-[1.4rem] gap-y-[0.4rem] md:flex-none md:gap-y-[1.4rem] md:text-right"
							>
								{#each facts as fact (fact.label)}
									<div class="grid">
										<dd
											class="text-[1.25rem] font-extrabold leading-[1.2] tabular-nums text-strong"
										>
											{compact(fact.value ?? 0, locale)}
										</dd>
										<dt class="row-start-2 text-[0.75rem] text-muted">{fact.label}</dt>
									</div>
								{/each}
							</dl>
						{/if}
					</div>
				{/key}
			{:else if failed}
				<p class="mt-[0.45rem] line-clamp-3 text-[0.95rem] leading-[1.5] text-ink">
					{m.nmSurpriseFailed()}
				</p>
			{:else}
				<div
					class="flex flex-wrap items-start gap-x-4 gap-y-[0.6rem] md:flex-nowrap"
					aria-hidden="true"
				>
					<span
						class="block size-16 rounded-full bg-[color-mix(in_srgb,var(--muted)_18%,transparent)] motion-safe:animate-[nm-drawn-pulse_1.2s_ease-in-out_infinite_alternate]"
					></span>
					<div class="min-w-0 flex-[1_1_14rem]">
						<span
							class="mt-[0.7rem] block h-[0.9rem] w-[70%] rounded-[0.4rem] bg-[color-mix(in_srgb,var(--muted)_18%,transparent)] motion-safe:animate-[nm-drawn-pulse_1.2s_ease-in-out_infinite_alternate]"
						></span><span
							class="mt-[0.7rem] block h-[0.9rem] w-[70%] rounded-[0.4rem] bg-[color-mix(in_srgb,var(--muted)_18%,transparent)] motion-safe:animate-[nm-drawn-pulse_1.2s_ease-in-out_infinite_alternate]"
						></span><span
							class="mt-[0.7rem] block h-[0.9rem] w-[70%] rounded-[0.4rem] bg-[color-mix(in_srgb,var(--muted)_18%,transparent)] motion-safe:animate-[nm-drawn-pulse_1.2s_ease-in-out_infinite_alternate]"
						></span>
					</div>
				</div>
			{/if}
		</div>

		<div class="mt-[0.8rem] flex flex-wrap items-center gap-2">
			{#if drawn}
				<a
					class="inline-flex min-h-[2.75rem] items-center gap-2 rounded-full bg-accent px-[1.1rem] text-[0.9rem] font-bold text-accent-ink transition-[transform,background-color,border-color] duration-150 ease-[ease] active:[transform:scale(0.97)] motion-reduce:transition-none"
					href="/newsmix/channel/{drawn.channel.channelId}"
				>
					{m.nmSurpriseOpen()}<IconArrowRight class="size-4" aria-hidden="true" />
				</a>
			{/if}
			<button
				type="button"
				class="inline-flex min-h-[2.75rem] items-center gap-2 rounded-full border border-line bg-card px-[1.1rem] text-[0.9rem] font-bold text-strong transition-[transform,background-color,border-color] duration-150 ease-[ease] hover:border-accent active:[transform:scale(0.97)] motion-reduce:transition-none"
				onclick={draw}
			>
				<span
					class="inline-flex transition-[rotate] duration-[350ms] ease-[cubic-bezier(0.3,1.4,0.5,1)] motion-safe:rotate-[calc(var(--turns)*180deg)] motion-reduce:rotate-0 motion-reduce:transition-none"
					style:--turns={turns}><IconDices class="size-4" aria-hidden="true" /></span
				>
				{m.nmSurpriseNext()}
				<kbd
					class="rounded-[0.4rem] border border-line px-[0.4rem] [font-family:inherit] text-[0.75rem] text-muted [@media(hover:none)]:hidden"
					aria-hidden="true">R</kbd
				>
			</button>
			{#if drawn}
				<span class="ml-auto"
					><FavoriteButton channelId={drawn.channel.channelId} name={label} /></span
				>
			{/if}
		</div>
	</div>
</section>

<style>
	@keyframes -global-nm-drawn-pulse {
		to {
			opacity: 0.45;
		}
	}
</style>
