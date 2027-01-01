<script lang="ts">
	/** How two channels are connected: citations in both directions, how much their audiences of
	 *  citing channels overlap, and who cites both. */
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { displayName } from '#lib/newsmix/names.js';
	import type { ChannelSummary } from '#lib/newsmix/types.js';
	import ChannelAvatar from './ChannelAvatar.svelte';

	interface Props {
		a: ChannelSummary;
		b: ChannelSummary;
		links: {
			aCitesB: number;
			bCitesA: number;
			onlyA: number;
			both: number;
			onlyB: number;
			shared: { channel: ChannelSummary; citations: number }[];
		};
	}
	let { a, b, links }: Props = $props();

	const locale = $derived(localeState.value);
	const nameOf = (channel: ChannelSummary) =>
		displayName(channel.name, channel.username, channel.language);
	const names = $derived({ a: nameOf(a), b: nameOf(b) });

	const most = $derived(Math.max(links.aCitesB, links.bCitesA));
	/** Both ways, the first channel's citations above. */
	const ways = $derived([
		{ side: 'a', from: names.a, to: names.b, count: links.aCitesB },
		{ side: 'b', from: names.b, to: names.a, count: links.bCitesA }
	]);
	/** Citations are spread unevenly, so the square root keeps the thin way visible. */
	const width = (count: number) => (count ? 3 + 7 * Math.sqrt(count / most) : 1);

	const parts = $derived(
		[
			{ id: 'a', label: m.nmVersusOnly({ name: names.a }), count: links.onlyA },
			{ id: 'both', label: m.nmVersusBoth(), count: links.both },
			{ id: 'b', label: m.nmVersusOnly({ name: names.b }), count: links.onlyB }
		].filter((part) => part.count > 0)
	);
	const fill = (id: string) =>
		id === 'a'
			? 'bg-[var(--nm-c1)]'
			: id === 'b'
				? 'bg-[var(--nm-c2)]'
				: '[background:repeating-linear-gradient(-45deg,var(--nm-c1)_0_5px,var(--nm-c2)_5px_10px)]';
</script>

<section
	class="min-w-0 rounded-[1.1rem] border border-line bg-card px-4 py-[1.1rem] md:px-6 md:py-[1.35rem]"
	aria-labelledby="nm-versus-links"
>
	<h2 id="nm-versus-links" class="text-[1.05rem] font-extrabold text-strong">
		{m.nmVersusLinks()}
	</h2>
	<div class="mt-[0.9rem] grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
		<ChannelAvatar name={names.a} username={a.username} avatarUrl={a.avatar} size="md" />
		<ul class="grid gap-[0.35rem]">
			{#each ways as way (way.side)}
				<li
					class={[
						`relative flex h-[1.9rem] items-center justify-center after:absolute after:top-[calc(50%_-_0.45rem)] after:border-y-[0.45rem] after:border-l-[0.45rem] after:border-r-0 after:border-solid after:border-t-transparent after:border-b-transparent after:border-r-transparent after:border-l-[color:var(--tone)] after:content-['']`,
						way.side === 'b'
							? 'after:right-auto after:left-0 after:[transform:scaleX(-1)]'
							: 'after:right-0'
					]}
					style:--thick="{width(way.count)}px"
					style:--tone={!way.count
						? 'var(--line)'
						: way.side === 'b'
							? 'var(--nm-c2)'
							: 'var(--nm-c1)'}
					aria-label={m.nmVersusCites({
						from: way.from,
						to: way.to,
						count: full(way.count, locale)
					})}
				>
					<span
						class={[
							'absolute top-[calc(50%_-_var(--thick)_/_2)] h-[var(--thick)] overflow-hidden',
							way.side === 'b' ? 'right-0 left-[0.55rem]' : 'right-[0.55rem] left-0'
						]}
						aria-hidden="true"
					>
						<i
							class={[
								'absolute inset-x-[-18px] inset-y-0 [background:repeating-linear-gradient(90deg,var(--tone)_0_12px,transparent_12px_18px)]',
								way.count > 0 &&
									(way.side === 'b'
										? 'motion-safe:animate-[nm-versus-travel_0.7s_linear_9_reverse]'
										: 'motion-safe:animate-[nm-versus-travel_0.7s_linear_9]')
							]}
						></i>
					</span>
					<b
						class={[
							'relative rounded-full border border-line bg-card px-[0.6rem] py-[0.05rem] text-[0.875rem] tabular-nums',
							way.count ? 'text-strong' : 'text-muted'
						]}
						aria-hidden="true">{full(way.count, locale)}</b
					>
				</li>
			{/each}
		</ul>
		<ChannelAvatar name={names.b} username={b.username} avatarUrl={b.avatar} size="md" />
	</div>
	{#if !most}<p class="mt-2 text-center text-[0.875rem] text-muted">{m.nmVersusNoLink()}</p>{/if}

	{#if parts.length}
		<h3 class="mt-5 mb-2 text-[0.8rem] font-bold text-muted">{m.nmVersusAudience()}</h3>
		<div class="flex h-[0.9rem] gap-[2px] overflow-hidden rounded-[0.3rem]" aria-hidden="true">
			{#each parts as part (part.id)}
				<span class={['min-w-[4px] basis-0', fill(part.id)]} style:flex-grow={part.count}></span>
			{/each}
		</div>
		<ul class="mt-[0.55rem] flex flex-wrap gap-x-4 gap-y-1 text-[0.85rem]">
			{#each parts as part (part.id)}
				<li class="inline-flex items-center gap-[0.4rem]">
					<span
						class={['size-[0.7rem] flex-none rounded-[0.2rem]', fill(part.id)]}
						aria-hidden="true"
					></span>
					{part.label} <b class="tabular-nums text-strong">{full(part.count, locale)}</b>
				</li>
			{/each}
		</ul>
	{/if}

	{#if links.shared.length}
		<h3 class="mt-5 mb-2 text-[0.8rem] font-bold text-muted">{m.nmVersusShared()}</h3>
		<ul class="flex flex-wrap gap-[0.4rem]">
			{#each links.shared as { channel, citations } (channel.channelId)}
				<li class="max-w-full">
					<a
						class="flex min-h-11 items-center gap-2 rounded-full border border-line py-[0.2rem] pr-[0.8rem] pl-[0.4rem] text-[0.85rem] font-semibold text-strong transition-[border-color] duration-150 ease-[ease] hover:border-accent motion-reduce:transition-none"
						href="/newsmix/channel/{channel.channelId}"
					>
						<ChannelAvatar
							name={nameOf(channel)}
							username={channel.username}
							avatarUrl={channel.avatar}
							size="xs"
						/>
						<span class="truncate">{nameOf(channel)}</span>
						<small class="text-[0.75rem] tabular-nums text-muted">{full(citations, locale)}×</small>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	@keyframes -global-nm-versus-travel {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(18px);
		}
	}
</style>
