<script lang="ts">
	/** Who cites a channel and whom it cites. Everything runs from left to right: the channels
	 *  citing it, the channel itself, the channels it cites. A narrow screen shows one side at
	 *  a time. */
	import IconArrowDownLeft from '~icons/lucide/arrow-down-left';
	import IconArrowUpRight from '~icons/lucide/arrow-up-right';
	import IconBoth from '~icons/lucide/arrow-left-right';
	import IconNetwork from '~icons/lucide/network';
	import FilterChips from '#lib/FilterChips.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import ChannelAvatar from './ChannelAvatar.svelte';

	interface Link {
		channelId: number;
		name: string;
		username: string | null;
		citations: number;
		avatar: string | null;
		/** The two cite each other. */
		mutual: boolean;
	}
	interface Props {
		channel: { channelId: number; username: string | null; avatar: string | null };
		name: string;
		incoming: Link[];
		outgoing: Link[];
		/** Over every link, not only the ones listed. */
		totals: {
			incoming: number;
			outgoing: number;
			citingChannels: number;
			citedChannels: number;
			mutual: number;
		};
	}
	let { channel, name, incoming, outgoing, totals }: Props = $props();

	const locale = $derived(localeState.value);
	type Side = 'in' | 'out';
	let side = $state<Side | null>(null);
	/** The side a narrow screen shows. */
	const open = $derived(side ?? (incoming.length || !outgoing.length ? 'in' : 'out'));

	const sides = $derived([
		{
			id: 'in' as const,
			title: m.nmCitedBy(),
			empty: m.nmCitedByEmpty(),
			links: incoming,
			channels: totals.citingChannels,
			sum: totals.incoming,
			icon: IconArrowDownLeft
		},
		{
			id: 'out' as const,
			title: m.nmCites(),
			empty: m.nmCitesEmpty(),
			links: outgoing,
			channels: totals.citedChannels,
			sum: totals.outgoing,
			icon: IconArrowUpRight
		}
	]);
	// One scale for both sides, so a width means the same everywhere.
	const most = $derived(Math.max(1, ...[...incoming, ...outgoing].map((link) => link.citations)));

	/** A channel that nearly all citations come from says more than their number. */
	const main = $derived.by(() => {
		const first = incoming[0];
		if (!first || totals.citingChannels < 2) return null;
		const percent = Math.round((first.citations / totals.incoming) * 100);
		return percent >= 40 ? { name: first.name, percent } : null;
	});

	let map = $state<HTMLElement>();
	let hot = $state<string | null>(null);
	let wires = $state<{ id: string; side: Side; count: number; d: string }[]>([]);

	/** The wires follow the rows as they were laid out. */
	function measure(host: HTMLElement) {
		const hub = host.querySelector<HTMLElement>('[data-hub]')?.getBoundingClientRect();
		const box = host.getBoundingClientRect();
		if (!hub || !box.width) return;
		const next: typeof wires = [];
		for (const row of host.querySelectorAll<HTMLElement>('[data-wire]')) {
			const place = row.getBoundingClientRect();
			// Hidden, or all on top of each other: nothing to connect.
			if (!place.width || place.right > hub.left === place.left < hub.right) continue;
			const id = row.dataset.wire ?? '';
			const from = id.startsWith('in');
			const x = (from ? place.right : place.left) - box.left;
			const y = place.top + place.height / 2 - box.top;
			const hx = (from ? hub.left : hub.right) - box.left;
			const hy = hub.top + hub.height / 2 - box.top;
			const bend = (x + hx) / 2;
			next.push({
				id,
				side: from ? 'in' : 'out',
				count: Number(row.dataset.count),
				// Drawn the way the citation runs, so the dashes travel with it.
				d: from
					? `M${x},${y} C${bend},${y} ${bend},${hy} ${hx},${hy}`
					: `M${hx},${hy} C${bend},${hy} ${bend},${y} ${x},${y}`
			});
		}
		wires = next;
	}
	$effect(() => {
		const host = map;
		if (!host) return;
		void incoming;
		void outgoing;
		const observer = new ResizeObserver(() => measure(host));
		observer.observe(host);
		return () => observer.disconnect();
	});
	const thick = (count: number) => 1.5 + 5.5 * Math.sqrt(count / most);

	const network = $derived(
		`/newsmix/network?channel=${channel.username ? `@${channel.username}` : channel.channelId}`
	);
</script>

<section
	class="min-w-0 rounded-card border border-line bg-card px-4 py-[1.1rem] md:px-6 md:py-[1.35rem] @container"
	aria-labelledby="nm-citations"
>
	<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-[0.6rem]">
		<h2 id="nm-citations" class="text-[1.05rem] font-extrabold text-strong">
			{m.nmCitationsTitle()}
		</h2>
		<a
			class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5"
			href={network}
		>
			<IconNetwork class="size-4" aria-hidden="true" />{m.nmFlowNetwork()}
		</a>
	</div>
	<p class="mt-[0.2rem] max-w-[65ch] text-sm text-muted">{m.nmCitationsText()}</p>

	{#if totals.incoming + totals.outgoing > 0}
		<div
			class="mt-[0.9rem] flex h-[0.7rem] gap-[2px] overflow-hidden rounded-full"
			aria-hidden="true"
		>
			{#each sides as part (part.id)}
				{#if part.sum}<span
						class={[
							'min-w-[4px] basis-0',
							part.id === 'in' ? 'bg-[var(--nm-in)]' : 'bg-[var(--nm-out)]'
						]}
						style:flex-grow={part.sum}
					></span>{/if}
			{/each}
		</div>
		<ul class="mt-2 flex flex-wrap gap-x-5 gap-y-[0.15rem] text-[0.875rem]">
			<li class="inline-flex items-center gap-[0.45rem]">
				<i
					class="h-[0.7rem] w-[0.7rem] flex-none rounded-[0.2rem] bg-[var(--nm-in)]"
					aria-hidden="true"
				></i>
				{m.nmFlowIn({
					count: full(totals.incoming, locale),
					channels: full(totals.citingChannels, locale)
				})}
			</li>
			<li class="inline-flex items-center gap-[0.45rem]">
				<i
					class="h-[0.7rem] w-[0.7rem] flex-none rounded-[0.2rem] bg-[var(--nm-out)]"
					aria-hidden="true"
				></i>
				{m.nmFlowOut({
					count: full(totals.outgoing, locale),
					channels: full(totals.citedChannels, locale)
				})}
			</li>
			{#if totals.mutual}
				<li class="inline-flex items-center gap-[0.45rem]">
					<IconBoth class="size-3.5" aria-hidden="true" />
					{m.nmFlowMutual({ count: full(totals.mutual, locale) })}
				</li>
			{/if}
		</ul>
		{#if main}<p class="mt-2 text-[0.875rem] font-bold text-strong">{m.nmFlowMain(main)}</p>{/if}
	{/if}

	<div class="mt-[0.8rem] @min-[44rem]:hidden">
		<FilterChips
			label={m.nmCitationsTitle()}
			options={sides.map(({ id, title, channels }) => ({ id, label: title, count: channels }))}
			small
			bind:value={() => open, (value) => (side = value)}
		/>
	</div>

	<div
		class="relative mt-[0.7rem] @min-[44rem]:mt-[1.1rem] @min-[44rem]:grid @min-[44rem]:grid-cols-[minmax(0,1fr)_minmax(9rem,13rem)_minmax(0,1fr)] @min-[44rem]:items-center"
		bind:this={map}
	>
		<svg
			class="pointer-events-none absolute inset-0 hidden h-full w-full overflow-visible @min-[44rem]:block"
			aria-hidden="true"
		>
			{#each wires as wire (wire.id)}
				<path
					class={[
						'fill-none [stroke-linecap:round] [stroke-dasharray:9_8] transition-[stroke-opacity] duration-150 ease-[ease] motion-reduce:transition-none',
						wire.side === 'in' ? '[stroke:var(--nm-in)]' : '[stroke:var(--nm-out)]',
						hot === wire.id
							? '[stroke-opacity:1] motion-safe:animate-[nm-flow-travel_0.6s_linear_infinite]'
							: hot
								? '[stroke-opacity:0.12] motion-safe:animate-[nm-flow-travel_0.8s_linear_8]'
								: '[stroke-opacity:0.5] motion-safe:animate-[nm-flow-travel_0.8s_linear_8]'
					]}
					d={wire.d}
					stroke-width={thick(wire.count)}
				/>
			{/each}
		</svg>
		{#each sides as part (part.id)}
			{const Icon = $derived(part.icon)}
			<div class={['relative min-w-0', open !== part.id && 'hidden @min-[44rem]:block']}>
				<h3
					class="mb-[0.4rem] hidden items-center gap-[0.4rem] text-[0.85rem] font-bold text-muted @min-[44rem]:flex"
				>
					<Icon
						class={['size-4', part.id === 'in' ? 'text-[var(--nm-in)]' : 'text-[var(--nm-out)]']}
						aria-hidden="true"
					/>{part.title}
				</h3>
				{#if part.links.length}
					<ol class="grid gap-[0.3rem]">
						{#each part.links as link (link.channelId)}
							{const id = $derived(`${part.id}-${link.channelId}`)}
							<li>
								<a
									href="/newsmix/channel/{link.channelId}"
									data-wire={id}
									data-count={link.citations}
									class={[
										'relative flex min-h-[2.75rem] items-center gap-[0.6rem] overflow-hidden rounded-[0.8rem] border border-line bg-card pr-[0.8rem] pl-[0.55rem] text-[0.9rem] text-muted transition-[opacity,border-color] duration-150 ease-[ease] hover:border-accent motion-reduce:transition-none',
										hot && hot !== id && 'opacity-45'
									]}
									onpointerenter={() => (hot = id)}
									onpointerleave={() => (hot = null)}
									onfocus={() => (hot = id)}
									onblur={() => (hot = null)}
								>
									<ChannelAvatar
										name={link.name}
										username={link.username}
										avatarUrl={link.avatar}
										size="xs"
									/>
									<span
										class="min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap font-semibold text-strong"
										>{link.name}</span
									>
									{#if link.mutual}
										<IconBoth class="size-3.5 shrink-0" aria-hidden="true" />
										<span class="sr-only">{m.nmFlowEach()}</span>
									{/if}
									<b class="tabular-nums text-strong">{full(link.citations, locale)}</b>
									<i
										class={[
											'absolute bottom-0 left-0 h-[0.18rem]',
											part.id === 'out' ? 'bg-[var(--nm-out)]' : 'bg-[var(--nm-in)]'
										]}
										style:width="{(link.citations / most) * 100}%"
										aria-hidden="true"
									></i>
								</a>
							</li>
						{/each}
					</ol>
					{#if part.channels > part.links.length}
						<a
							class="inline-flex min-h-[2.75rem] items-center text-[0.875rem] font-bold text-accent"
							href={network}
						>
							{m.nmFlowMore({ count: full(part.channels - part.links.length, locale) })}
						</a>
					{/if}
				{:else}
					<p
						class="rounded-[0.8rem] border border-dashed border-line bg-card p-4 text-[0.875rem] text-muted"
					>
						{part.empty}
					</p>
				{/if}
			</div>
			{#if part.id === 'in'}
				<div
					class="relative hidden @min-[44rem]:grid @min-[44rem]:justify-items-center @min-[44rem]:gap-[0.4rem] @min-[44rem]:text-center"
				>
					<span class="rounded-full shadow-[0_0_0_5px_var(--card)]" data-hub>
						<ChannelAvatar
							{name}
							username={channel.username}
							avatarUrl={channel.avatar}
							size="lg"
						/>
					</span>
					<b
						class="max-w-36 rounded-[0.5rem] bg-card px-[0.3rem] text-[0.875rem] leading-[1.25] [overflow-wrap:anywhere] text-strong"
						>{name}</b
					>
				</div>
			{/if}
		{/each}
	</div>
</section>

<style>
	@keyframes -global-nm-flow-travel {
		from {
			stroke-dashoffset: 17;
		}
	}
</style>
