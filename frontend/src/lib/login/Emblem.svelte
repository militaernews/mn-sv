<script lang="ts">
	/** The radar of the login page. It stands still until there is something to look for, sweeps
	 *  while the page waits for a sign-in and shows a tick once somebody is signed in. */
	import IconCheck from '~icons/lucide/check';
	import type { Target } from './target.js';

	interface Props {
		mode: 'still' | 'looking' | 'found';
		/** The page behind the sign-in, docked at the edge. */
		target?: Pick<Target, 'image' | 'icon'> | null;
	}
	let { mode, target = null }: Props = $props();
	const Icon = $derived(target?.icon);
</script>

<div
	class="login-emblem relative grid size-[var(--size)] flex-none place-items-center [--size:6rem]"
	aria-hidden="true"
>
	<span
		class="absolute inset-0 rounded-full border border-[color:color-mix(in_oklab,var(--accent)_22%,transparent)]"
	></span>
	<span
		class="absolute inset-[11%] rounded-full border border-dashed border-[color:color-mix(in_oklab,var(--accent)_40%,transparent)]"
	></span>
	{#if mode === 'looking'}
		<span
			class="absolute inset-0 rounded-full bg-[conic-gradient(transparent_270deg,color-mix(in_oklab,var(--accent)_45%,transparent))] motion-safe:animate-[emblem-turn_2.4s_linear_infinite]"
		></span>
		<span
			class="absolute inset-[18%] rounded-full border-[1.5px] border-accent motion-safe:animate-[emblem-echo_2.4s_ease-out_infinite]"
		></span>
	{/if}
	<img
		src="/img/channels/MilitaerNews.webp"
		alt=""
		width="64"
		height="64"
		loading="eager"
		fetchpriority="high"
		class="relative size-[64%] rounded-full object-cover shadow-[0_0.5rem_1.25rem_-0.5rem_rgb(0_0_0/0.5)]"
	/>
	{#if mode === 'found'}
		<span
			class="absolute right-[-4%] bottom-[-2%] grid size-[40%] place-items-center rounded-full border-[3px] border-[color:var(--dock-line,var(--card))] bg-accent text-[calc(var(--size)*0.2)] text-accent-ink motion-safe:animate-[emblem-dock_220ms_ease-out_both]"
		>
			<IconCheck class="size-[1em]" />
		</span>
	{:else if target}
		<span
			class="absolute right-[-4%] bottom-[-2%] grid size-[40%] place-items-center rounded-full border-[3px] border-[color:var(--dock-line,var(--card))] bg-accent-soft text-[calc(var(--size)*0.2)] text-accent motion-safe:animate-[emblem-dock_220ms_ease-out_both]"
		>
			{#if target.image}
				<img
					src={target.image}
					alt=""
					width="40"
					height="40"
					class="size-full rounded-full object-cover"
				/>
			{:else if Icon}
				<Icon class="size-[1em]" />
			{/if}
		</span>
	{/if}
</div>

<style>
	@keyframes -global-emblem-turn {
		to {
			transform: rotate(1turn);
		}
	}
	@keyframes -global-emblem-echo {
		from {
			opacity: 0.8;
		}
		to {
			opacity: 0;
			transform: scale(1.7);
		}
	}
	@keyframes -global-emblem-dock {
		from {
			opacity: 0;
			transform: scale(0.6);
		}
	}
</style>
