<script lang="ts">
	/** The wrapped gift. The lid lifts and what was in it comes up; nothing moves after that. */
	import type { Snippet } from 'svelte';

	interface Props {
		phase: 'closed' | 'opening' | 'open';
		/** What was in it. */
		children?: Snippet;
	}
	let { phase, children }: Props = $props();
</script>

<div
	class="relative aspect-[200/150] w-[12.5rem] flex-none [--paper:color-mix(in_oklab,var(--accent)_26%,var(--card))] [@media(max-height:30rem)]:w-[9.5rem]"
>
	<svg viewBox="0 0 200 150" aria-hidden="true" class="absolute inset-0 size-full overflow-visible">
		<ellipse
			class="[fill:color-mix(in_oklab,var(--strong)_12%,transparent)]"
			cx="100"
			cy="143"
			rx="72"
			ry="6"
		/>
		<rect
			class="[fill:color-mix(in_oklab,var(--accent)_55%,black)]"
			x="44"
			y="66"
			width="112"
			height="16"
			rx="4"
		/>
	</svg>
	{#if phase === 'open'}<div
			class="absolute inset-x-0 -top-[4%] grid justify-center motion-safe:animate-[emerge_520ms_cubic-bezier(0.22,1,0.36,1)_160ms_backwards]"
		>
			{@render children?.()}
		</div>{/if}
	<svg viewBox="0 0 200 150" aria-hidden="true" class="absolute inset-0 size-full overflow-visible">
		<rect class="[fill:var(--paper)]" x="40" y="74" width="120" height="66" rx="9" />
		<rect class="[fill:var(--accent)]" x="91" y="74" width="18" height="66" />
		<g
			class={[
				'[transform-box:fill-box] [transform-origin:50%_100%]',
				phase === 'opening' && 'motion-safe:animate-[loosen_420ms_ease-in-out_infinite_alternate]',
				phase === 'open' &&
					'opacity-0 [transform:translate(-18%,-60%)_rotate(-16deg)] motion-safe:animate-[lift_380ms_cubic-bezier(0.3,0,0.6,1)_backwards]'
			]}
		>
			<path
				class="fill-none [stroke:var(--accent)] [stroke-width:7] [stroke-linejoin:round]"
				d="M100 52C88 26 60 24 62 40c1 10 20 13 38 12Z"
			/>
			<path
				class="fill-none [stroke:var(--accent)] [stroke-width:7] [stroke-linejoin:round]"
				d="M100 52c12-26 40-28 38-12-1 10-20 13-38 12Z"
			/>
			<rect
				class="[fill:color-mix(in_oklab,var(--accent)_36%,var(--card))]"
				x="33"
				y="52"
				width="134"
				height="25"
				rx="7"
			/>
			<rect class="[fill:var(--accent)]" x="91" y="52" width="18" height="25" />
			<rect class="[fill:var(--accent)]" x="92" y="43" width="16" height="13" rx="5" />
		</g>
	</svg>
</div>

<style>
	@keyframes -global-loosen {
		from {
			transform: rotate(-1.4deg);
		}
		to {
			transform: translateY(-3%) rotate(1.4deg);
		}
	}
	@keyframes -global-lift {
		from {
			opacity: 1;
			transform: none;
		}
		60% {
			opacity: 1;
		}
	}
	@keyframes -global-emerge {
		from {
			opacity: 0;
			transform: translateY(55%) scale(0.86);
		}
	}
</style>
