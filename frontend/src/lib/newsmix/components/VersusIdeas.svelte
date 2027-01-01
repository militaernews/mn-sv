<script lang="ts">
	/** What to compare: pairs to begin with, or channels that suit the one already picked. */
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { compact } from '#lib/newsmix/format.js';
	import { displayName } from '#lib/newsmix/names.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import type { ChannelSummary } from '#lib/newsmix/types.js';
	import ChannelAvatar from './ChannelAvatar.svelte';

	interface Props {
		/** The channel already picked, when only one side is empty. */
		picked: ChannelSummary | null;
		matches: ChannelSummary[];
		starts: { region: string; a: ChannelSummary; b: ChannelSummary }[];
		/** The address that compares two channels, in the order of the page. */
		href: (a: number, b: number) => string;
		/** The address with `channelId` on the empty side. */
		fill: (channelId: number) => string;
	}
	let { picked, matches, starts, href, fill }: Props = $props();

	const locale = $derived(localeState.value);
	const nameOf = (channel: ChannelSummary) =>
		displayName(channel.name, channel.username, channel.language);
</script>

{#snippet face(channel: ChannelSummary)}
	<ChannelAvatar
		name={nameOf(channel)}
		username={channel.username}
		avatarUrl={channel.avatar}
		size="sm"
	/>
{/snippet}

{#if picked && matches.length}
	<section>
		<h2 class="text-[1.05rem] font-extrabold text-strong">
			{m.nmVersusMatches({ name: nameOf(picked) })}
		</h2>
		<p class="mt-[0.15rem] text-[0.875rem] text-muted">{m.nmVersusMatchesText()}</p>
		<ul
			class="mt-[0.8rem] grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-[0.6rem]"
		>
			{#each matches as channel, i (channel.channelId)}
				<li
					class="motion-safe:animate-[nm-versus-rise_320ms_ease-out_calc(var(--i)*45ms)_backwards]"
					style:--i={i}
				>
					<a
						class="group flex h-full items-center gap-[0.8rem] rounded-2xl border border-line bg-card px-[0.9rem] py-[0.75rem] transition-[transform,border-color] duration-150 ease-[ease] hover:border-accent motion-safe:hover:[transform:translateY(-2px)] motion-reduce:transition-none"
						href={fill(channel.channelId)}
						data-sveltekit-reset="false"
					>
						{@render face(channel)}
						<span class="grid min-w-0 leading-[1.35]">
							<strong class="truncate font-bold text-strong">{nameOf(channel)}</strong>
							<small class="text-[0.8rem] text-muted">
								{regionFlag(channel.region) ?? ''}
								{#if channel.subscribers !== null}
									{m.nmSubscribers()}: {compact(channel.subscribers, locale)}
								{:else}
									{m.nmTimesCited()}: {compact(channel.cited, locale)}
								{/if}
							</small>
						</span>
					</a>
				</li>
			{/each}
		</ul>
	</section>
{:else if starts.length}
	<section>
		<h2 class="text-[1.05rem] font-extrabold text-strong">{m.nmVersusStarts()}</h2>
		<p class="mt-[0.15rem] text-[0.875rem] text-muted">{m.nmVersusStartsText()}</p>
		<ul
			class="mt-[0.8rem] grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-[0.6rem]"
		>
			{#each starts as { region, a, b }, i (region)}
				<li
					class="motion-safe:animate-[nm-versus-rise_320ms_ease-out_calc(var(--i)*45ms)_backwards]"
					style:--i={i}
				>
					<a
						class="group flex h-full items-center gap-[0.8rem] rounded-2xl border border-line bg-card px-[0.9rem] py-[0.75rem] transition-[transform,border-color] duration-150 ease-[ease] hover:border-accent motion-safe:hover:[transform:translateY(-2px)] motion-reduce:transition-none"
						href={href(a.channelId, b.channelId)}
					>
						<span class="grid flex-none">
							<span
								class="rounded-full border-[3px] border-card transition-transform duration-200 ease-[ease] motion-safe:group-hover:[transform:translate(-3px,-3px)] motion-reduce:transition-none"
								>{@render face(a)}</span
							>
							<span
								class="-mt-[0.9rem] ml-[1.3rem] rounded-full border-[3px] border-card transition-transform duration-200 ease-[ease] motion-safe:group-hover:[transform:translate(3px,3px)] motion-reduce:transition-none"
								>{@render face(b)}</span
							>
						</span>
						<span class="grid min-w-0 leading-[1.35]">
							<strong class="truncate font-bold text-strong">{nameOf(a)}</strong>
							<strong class="truncate font-bold text-strong">{nameOf(b)}</strong>
							<small class="text-[0.8rem] text-muted"
								>{regionFlag(region) ?? ''} {regionName(region, locale)}</small
							>
						</span>
					</a>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	@keyframes -global-nm-versus-rise {
		from {
			opacity: 0;
			transform: translateY(10px);
		}
	}
</style>
