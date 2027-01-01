<script lang="ts">
	/** The two channels picked for a comparison, always in reach above the lists. */
	import { fly, scale } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import IconScale from '~icons/lucide/scale';
	import IconX from '~icons/lucide/x';
	import { m } from '#lib/paraglide/messages.js';
	import { displayName } from '#lib/newsmix/names.js';
	import { pair } from '#lib/newsmix/stores/pair.svelte.js';
	import ChannelAvatar from './ChannelAvatar.svelte';

	const calm = $derived(prefersReducedMotion.current);
	const hint = $derived(
		pair.full ? m.nmPickReady() : pair.picked.length ? m.nmPickMore() : m.nmPickHint()
	);

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'Escape' || event.defaultPrevented) return;
		if (document.querySelector('dialog[open]')) return;
		pair.stop();
	}
</script>

<svelte:window {onkeydown} />

<div
	class="fixed right-3 bottom-[calc(var(--dock-height,0px)_+_env(safe-area-inset-bottom)_+_0.75rem)] left-3 z-[35] mx-auto grid max-w-[46rem] grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_auto_auto] items-center gap-2 rounded-[1.25rem] border border-[color-mix(in_srgb,var(--accent)_45%,var(--line))] bg-card pt-[0.4rem] pr-[0.6rem] pb-[0.6rem] pl-[0.9rem] shadow-[0_18px_50px_-18px_rgb(0_0_0/0.6)] sm:grid-cols-[minmax(8rem,12rem)_minmax(0,1fr)_auto_auto] sm:grid-rows-[auto] sm:gap-3 sm:pt-[0.6rem] sm:pr-[0.6rem] sm:pb-[0.6rem] sm:pl-[1.1rem] lg:left-[calc(var(--rail-width,0px)_+_0.75rem)]"
	role="group"
	aria-label={m.nmCompareTitle()}
	transition:fly={{ y: calm ? 0 : 24, duration: calm ? 0 : 200 }}
>
	<p class="col-start-1 col-end-2 row-start-1 text-[0.85rem] font-semibold text-ink" role="status">
		{hint}
	</p>
	<div
		class="col-start-1 col-end-3 row-start-2 grid grid-cols-2 gap-2 sm:col-start-2 sm:col-end-3 sm:row-start-1"
	>
		{#each [0, 1] as side (side)}
			{const channel = $derived(pair.picked[side])}
			{#if channel}
				{const label = $derived(displayName(channel.name, channel.username, channel.language))}
				{#key channel.channelId}
					<button
						type="button"
						class="flex min-w-0 min-h-11 items-center gap-2 rounded-full border border-line bg-page-2 pr-[0.8rem] pl-[0.45rem] text-[0.85rem] font-bold text-strong hover:border-accent"
						aria-label={m.nmPickDrop({ name: label })}
						onclick={() => pair.drop(channel.channelId)}
						in:scale={{ start: 0.85, duration: calm ? 0 : 180 }}
					>
						<ChannelAvatar
							name={label}
							username={channel.username}
							avatarUrl={channel.avatar}
							size="xs"
						/>
						<span class="min-w-0 flex-1 truncate text-left">{label}</span>
						<IconX class="size-3.5 shrink-0" aria-hidden="true" />
					</button>
				{/key}
			{:else}
				<span
					class="flex min-w-0 min-h-11 items-center justify-center gap-2 rounded-full border border-dashed border-line bg-transparent px-[0.8rem] text-[0.85rem] font-semibold text-muted hover:border-line"
					aria-hidden="true">{m.nmPickEmpty()}</span
				>
			{/if}
		{/each}
	</div>
	{#if pair.full}
		<a
			class="col-start-1 col-end-3 row-start-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-accent px-[1.2rem] text-[0.9rem] font-extrabold text-accent-ink transition-[opacity,transform] duration-150 ease-[ease] active:[transform:scale(0.97)] motion-reduce:transition-none sm:col-start-3 sm:col-end-4 sm:row-start-1"
			href={pair.href}
		>
			<IconScale class="size-4" aria-hidden="true" />{m.nmCompareOpen()}
		</a>
	{:else}
		<!-- Holds the place, so nothing moves when both sides are set. -->
		<span
			class="col-start-1 col-end-3 row-start-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-accent px-[1.2rem] text-[0.9rem] font-extrabold text-accent-ink pointer-events-none opacity-40 sm:col-start-3 sm:col-end-4 sm:row-start-1"
			aria-hidden="true"><IconScale class="size-4" />{m.nmCompareOpen()}</span
		>
	{/if}
	<button
		type="button"
		class="col-start-2 col-end-3 row-start-1 grid size-11 place-items-center rounded-full text-muted hover:bg-page-2 hover:text-strong sm:col-start-4 sm:col-end-5 sm:row-start-1"
		aria-label={m.nmPickLeave()}
		onclick={() => pair.stop()}
	>
		<IconX class="size-5" aria-hidden="true" />
	</button>
</div>
