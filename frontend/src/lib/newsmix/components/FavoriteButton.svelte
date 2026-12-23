<script lang="ts">
	import IconHeart from '~icons/lucide/heart';
	import { m } from '#lib/paraglide/messages.js';
	import { favorites } from '#lib/newsmix/stores/favorites.svelte.js';

	interface Props {
		channelId: number;
		name: string;
		/** `icon` for list rows, `pill` with a label on the channel page. */
		variant?: 'icon' | 'pill';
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
	class={[
		'nm-fav',
		variant === 'icon' ? 'btn btn-circle btn-ghost btn-sm size-11 sm:size-9' : 'nm-pill',
		active ? 'text-error' : variant === 'icon' && 'text-base-content'
	]}
	aria-pressed={active}
	aria-label={active ? m.nmFavRemove({ name }) : m.nmFavAdd({ name })}
	title={active ? m.nmFavRemoveShort() : m.nmFavAddShort()}
	disabled={!favorites.ready}
	onclick={toggle}
	onanimationend={() => (pop = false)}
>
	<IconHeart
		class={['size-5 transition-[fill] duration-200 sm:size-[18px]', pop && 'nm-pop']}
		aria-hidden="true"
	/>
	{#if variant === 'pill'}
		<span>{active ? m.nmFavSaved() : m.nmFavSave()}</span>
	{/if}
</button>

<style>
	.nm-fav.btn-circle:not(:hover):not([aria-pressed='true']) {
		opacity: 0.55;
	}
	/* The unlayered colour of the pill would win over the utility class. */
	.nm-fav.nm-pill[aria-pressed='true'] {
		border-color: color-mix(in oklab, var(--color-error) 45%, var(--line));
		background: color-mix(in oklab, var(--color-error) 10%, var(--card));
		color: var(--color-error);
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
