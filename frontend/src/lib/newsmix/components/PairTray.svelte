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
	class="tray"
	role="group"
	aria-label={m.nmCompareTitle()}
	transition:fly={{ y: calm ? 0 : 24, duration: calm ? 0 : 200 }}
>
	<p class="hint" role="status">{hint}</p>
	<div class="slots">
		{#each [0, 1] as side (side)}
			{const channel = $derived(pair.picked[side])}
			{#if channel}
				{const label = $derived(displayName(channel.name, channel.username, channel.language))}
				{#key channel.channelId}
					<button
						type="button"
						class="slot"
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
						<span class="who">{label}</span>
						<IconX class="size-3.5 shrink-0" aria-hidden="true" />
					</button>
				{/key}
			{:else}
				<span class="slot empty" aria-hidden="true">{m.nmPickEmpty()}</span>
			{/if}
		{/each}
	</div>
	{#if pair.full}
		<a class="go" href={pair.href}>
			<IconScale class="size-4" aria-hidden="true" />{m.nmCompareOpen()}
		</a>
	{:else}
		<!-- Holds the place, so nothing moves when both sides are set. -->
		<span class="go off" aria-hidden="true"><IconScale class="size-4" />{m.nmCompareOpen()}</span>
	{/if}
	<button type="button" class="leave" aria-label={m.nmPickLeave()} onclick={() => pair.stop()}>
		<IconX class="size-5" aria-hidden="true" />
	</button>
</div>

<style>
	.tray {
		position: fixed;
		right: 0.75rem;
		bottom: calc(var(--dock-height, 0px) + env(safe-area-inset-bottom) + 0.75rem);
		left: 0.75rem;
		z-index: 35;
		display: grid;
		grid-template: 'hint leave' auto 'slots slots' auto 'go go' auto / minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.5rem;
		max-width: 46rem;
		margin-inline: auto;
		border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--line));
		border-radius: 1.25rem;
		background: var(--card);
		box-shadow: 0 18px 50px -18px rgb(0 0 0 / 0.6);
		padding: 0.4rem 0.6rem 0.6rem 0.9rem;
	}
	.hint {
		grid-area: hint;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--ink);
	}
	.slots {
		grid-area: slots;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.5rem;
	}
	.slot {
		display: flex;
		min-width: 0;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--bg-2);
		padding: 0 0.8rem 0 0.45rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--strong);
	}
	.slot:hover {
		border-color: var(--accent);
	}
	.who {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		text-align: left;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.empty {
		justify-content: center;
		border-style: dashed;
		background: transparent;
		padding-inline: 0.8rem;
		font-weight: 600;
		color: var(--muted);
	}
	.empty:hover {
		border-color: var(--line);
	}
	.go {
		grid-area: go;
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		border-radius: 999px;
		background: var(--accent);
		padding-inline: 1.2rem;
		font-size: 0.9rem;
		font-weight: 800;
		color: var(--accent-ink);
		transition:
			opacity 150ms ease,
			transform 150ms ease;
	}
	.go:active {
		transform: scale(0.97);
	}
	.off {
		pointer-events: none;
		opacity: 0.4;
	}
	.leave {
		grid-area: leave;
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		place-items: center;
		border-radius: 999px;
		color: var(--muted);
	}
	.leave:hover {
		background: var(--bg-2);
		color: var(--strong);
	}
	@media (width >= 40rem) {
		.tray {
			grid-template: 'hint slots go leave' auto / minmax(8rem, 12rem) minmax(0, 1fr) auto auto;
			gap: 0.75rem;
			padding: 0.6rem 0.6rem 0.6rem 1.1rem;
		}
	}
	@media (width >= 64rem) {
		.tray {
			/* Centred on the content, not on the window with the rail. */
			left: calc(var(--rail-width, 0px) + 0.75rem);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.go {
			transition: none;
		}
	}
</style>
