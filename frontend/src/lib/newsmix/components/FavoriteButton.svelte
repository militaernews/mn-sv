<script lang="ts">
	import { prefersReducedMotion } from 'svelte/motion';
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
	let button = $state<HTMLButtonElement>();

	function toggle(event: MouseEvent) {
		// Rows are links; the heart must not open the channel.
		event.preventDefault();
		event.stopPropagation();
		if (!active && !prefersReducedMotion.current) {
			button
				?.querySelector('svg')
				?.animate(
					[
						{ transform: 'scale(1)' },
						{ transform: 'scale(1.35)', offset: 0.45 },
						{ transform: 'scale(1)' }
					],
					{ duration: 320, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }
				);
		}
		void favorites.toggle(channelId);
	}
</script>

<button
	bind:this={button}
	type="button"
	class={variant === 'icon'
		? [
				'btn btn-circle btn-ghost btn-sm size-11 sm:size-9',
				active
					? 'border-transparent bg-transparent text-error shadow-none hover:border-[color-mix(in_oklab,var(--color-error)_45%,var(--line))] hover:bg-[color-mix(in_oklab,var(--color-error)_10%,var(--card))] disabled:border-transparent disabled:bg-transparent disabled:shadow-none disabled:hover:border-transparent disabled:hover:bg-transparent'
					: 'text-base-content opacity-55 hover:opacity-100 disabled:border-transparent disabled:bg-transparent disabled:shadow-none'
			]
		: [
				'btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55',
				active
					? 'border-[color-mix(in_oklab,var(--color-error)_45%,var(--line))] bg-[color-mix(in_oklab,var(--color-error)_10%,var(--card))] text-error'
					: 'hover:border-accent hover:bg-card hover:text-accent'
			]}
	aria-pressed={active}
	aria-label={active ? m.nmFavRemove({ name }) : m.nmFavAdd({ name })}
	title={active ? m.nmFavRemoveShort() : m.nmFavAddShort()}
	disabled={!favorites.ready}
	onclick={toggle}
>
	<IconHeart
		class={[
			'size-5 ease-[ease] transition-[fill] duration-200 sm:size-[18px] [&_path]:transition-[fill] [&_path]:duration-200 [&_path]:ease-[ease]',
			active && '[&_path]:fill-current'
		]}
		aria-hidden="true"
	/>
	{#if variant === 'pill'}
		<span>{active ? m.nmFavSaved() : m.nmFavSave()}</span>
	{/if}
</button>
