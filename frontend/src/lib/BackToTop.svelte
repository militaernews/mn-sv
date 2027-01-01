<script lang="ts">
	/** Round button at the bottom right of long pages: back to the top, with a ring that
	 *  shows how far down the page is. */
	import IconArrowUp from '~icons/lucide/arrow-up';
	import { m } from './paraglide/messages.js';
	import { localeState } from './locale.svelte.js';

	let shown = $state(false);
	let frame = 0;

	function measure() {
		frame = 0;
		const page = document.documentElement;
		// Only where the way back is long, and never next to a short page's end.
		shown = window.scrollY > window.innerHeight * 1.2 && page.scrollHeight > window.innerHeight * 3;
	}

	$effect(() => {
		const onScroll = () => {
			frame ||= requestAnimationFrame(measure);
		};
		measure();
		window.addEventListener('scroll', onScroll, { passive: true });
		return () => {
			window.removeEventListener('scroll', onScroll);
			cancelAnimationFrame(frame);
		};
	});

	function up() {
		window.scrollTo({ top: 0 });
		// The button disappears at the top; the focus must not fall back to nowhere.
		document.getElementById('main')?.focus({ preventScroll: true });
	}

	const visibility = (on: boolean) =>
		on
			? 'visible opacity-100 [transform:none] [transition:opacity_180ms_ease,transform_240ms_cubic-bezier(0.2,1.2,0.4,1),visibility_0s_0s]'
			: 'invisible opacity-0 [transform:translateY(0.75rem)_scale(0.9)] [transition:opacity_180ms_ease,transform_240ms_cubic-bezier(0.2,1.2,0.4,1),visibility_0s_180ms]';
</script>

{#key localeState.value}
	<button
		type="button"
		class={[
			'to-top group fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[calc(max(1rem,env(safe-area-inset-bottom))_+_var(--dock-height,0px))] z-40 grid size-11 place-items-center rounded-full bg-card text-accent shadow-[0_8px_28px_rgb(0_0_0/0.18)] print:hidden motion-reduce:[transition:none]',
			visibility(shown)
		]}
		aria-label={m.toTop()}
		title={m.toTop()}
		tabindex={shown ? 0 : -1}
		onclick={up}
	>
		<svg viewBox="0 0 44 44" aria-hidden="true" class="absolute inset-0 [transform:rotate(-90deg)]">
			<circle
				class="fill-none stroke-line [stroke-width:2.5]"
				cx="22"
				cy="22"
				r="20"
				pathLength="1"
			/>
			<circle
				class="fill-none stroke-accent [stroke-width:2.5] [stroke-linecap:round] [stroke-dasharray:1] [stroke-dashoffset:1] supports-[animation-timeline:scroll()]:animate-[ring_linear_both] supports-[animation-timeline:scroll()]:[animation-timeline:scroll(root)]"
				cx="22"
				cy="22"
				r="20"
				pathLength="1"
			/>
		</svg>
		<IconArrowUp
			class="size-5 [transition:transform_160ms_ease] group-hover:[transform:translateY(-2px)] motion-reduce:[transition:none]"
			aria-hidden="true"
		/>
	</button>
{/key}

<style>
	@keyframes -global-ring {
		to {
			stroke-dashoffset: 0;
		}
	}
</style>
