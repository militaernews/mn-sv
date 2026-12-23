<script lang="ts">
	import IconHeart from '~icons/lucide/heart';
	import { m } from '#lib/paraglide/messages.js';
	import { favorites } from '#lib/newsmix/stores/favorites.svelte.js';

	interface Props {
		channelId: number;
		name: string;
		/** `icon` for list rows, `button` with a label on detail pages. */
		variant?: 'icon' | 'button';
	}

	let { channelId, name, variant = 'icon' }: Props = $props();

	const active = $derived(favorites.has(channelId));
	let pop = $state(false);

	function toggle(event: MouseEvent) {
		// Rows are links; the heart must not open the channel.
		event.preventDefault();
		event.stopPropagation();
		pop = !active;
		void favorites.toggle(channelId);
	}
</script>

<button
	type="button"
	class={variant === 'icon'
		? 'nm-fav btn btn-circle btn-ghost btn-sm size-11 sm:size-9'
		: 'nm-fav btn btn-md max-sm:btn-square rounded-full ' +
			(active ? 'border-error/40 bg-error/10 text-error' : 'btn-outline')}
	class:text-error={active}
	class:text-base-content={!active && variant === 'icon'}
	aria-pressed={active}
	aria-label={active ? m.nmFavRemove({ name }) : m.nmFavAdd({ name })}
	title={active ? m.nmFavRemoveShort() : m.nmFavAddShort()}
	disabled={!favorites.ready}
	onclick={toggle}
	onanimationend={() => (pop = false)}
>
	<IconHeart
		class="size-5 transition-[fill] duration-200 sm:size-[18px] {pop ? 'nm-pop' : ''}"
		aria-hidden="true"
	/>
	{#if variant === 'button'}
		<span class="max-sm:sr-only">{active ? m.nmFavSaved() : m.nmFavSave()}</span>
	{/if}
</button>

<style>
	.nm-fav:not(:hover):not([aria-pressed='true']) {
		opacity: 0.55;
	}
	/* Outline when not saved, filled when saved. The icon's path sets its own
	   `fill="none"`, so a fill on the <svg> would never reach it. */
	.nm-fav :global(path) {
		transition: fill 200ms ease;
	}
	.nm-fav[aria-pressed='true'] :global(path) {
		fill: currentColor;
	}
	/* In a list the filled heart says enough: no plate behind it. */
	.nm-fav.btn-circle[disabled],
	.nm-fav.btn-circle[aria-pressed='true']:not(:hover) {
		border-color: transparent;
		background: transparent;
		box-shadow: none;
	}
	:global(.nm-pop) {
		animation: nm-pop 320ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	@keyframes nm-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.35);
		}
		100% {
			transform: scale(1);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		:global(.nm-pop) {
			animation: none;
		}
	}
</style>
