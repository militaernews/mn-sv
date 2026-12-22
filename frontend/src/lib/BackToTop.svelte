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
</script>

{#key localeState.value}
	<button
		type="button"
		class={['to-top', shown && 'is-shown']}
		aria-label={m.toTop()}
		title={m.toTop()}
		tabindex={shown ? 0 : -1}
		onclick={up}
	>
		<svg viewBox="0 0 44 44" aria-hidden="true">
			<circle class="track" cx="22" cy="22" r="20" pathLength="1" />
			<circle class="value" cx="22" cy="22" r="20" pathLength="1" />
		</svg>
		<IconArrowUp class="size-5" aria-hidden="true" />
	</button>
{/key}

<style>
	.to-top {
		position: fixed;
		right: max(1rem, env(safe-area-inset-right));
		bottom: calc(max(1rem, env(safe-area-inset-bottom)) + var(--dock-height, 0px));
		z-index: 40;
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		border-radius: 999px;
		background: var(--card);
		color: var(--accent);
		box-shadow: 0 8px 28px rgb(0 0 0 / 0.18);
		opacity: 0;
		visibility: hidden;
		transform: translateY(0.75rem) scale(0.9);
		transition:
			opacity 180ms ease,
			transform 240ms cubic-bezier(0.2, 1.2, 0.4, 1),
			visibility 0s 180ms;
	}
	.to-top.is-shown {
		opacity: 1;
		visibility: visible;
		transform: none;
		transition-delay: 0s;
	}
	.to-top:hover :global(svg:last-child) {
		transform: translateY(-2px);
	}
	.to-top :global(svg:last-child) {
		transition: transform 160ms ease;
	}
	.to-top > svg:first-child {
		position: absolute;
		inset: 0;
		transform: rotate(-90deg);
	}
	circle {
		fill: none;
		stroke-width: 2.5;
	}
	.track {
		stroke: var(--line);
	}
	.value {
		stroke: var(--accent);
		stroke-linecap: round;
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
	}
	/* The ring follows the page's own scroll position; without support it stays plain. */
	@supports (animation-timeline: scroll()) {
		.value {
			animation: ring linear both;
			animation-timeline: scroll(root);
		}
	}
	@keyframes ring {
		to {
			stroke-dashoffset: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.to-top,
		.to-top :global(svg:last-child) {
			transition: none;
		}
	}
	@media print {
		.to-top {
			display: none;
		}
	}
</style>
