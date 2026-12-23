<script lang="ts">
	import { onNavigate } from '$app/navigation';
	import AppTheme from '#lib/AppTheme.svelte';
	import NewsmixNav from '#lib/newsmix/components/NewsmixNav.svelte';
	import PairTray from '#lib/newsmix/components/PairTray.svelte';
	import { favorites } from '#lib/newsmix/stores/favorites.svelte.js';
	import { pair } from '#lib/newsmix/stores/pair.svelte.js';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	// The saved ids stream in after the page; later layout reloads (form
	// actions) bring the server's view back in.
	$effect(() => {
		let current = true;
		void data.favoriteIds.then((ids) => {
			if (current) favorites.hydrate(ids);
		});
		return () => {
			current = false;
		};
	});

	const CHANNEL = /^\/newsmix\/channel\/(-?\d+)$/;

	/** Cross-fade between Newsmix pages; the channel avatar morphs between the
	 * list row and the detail page. Skipped without browser support and for
	 * reduced motion. */
	onNavigate((navigation) => {
		if (!document.startViewTransition) return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const from = navigation.from?.url.pathname ?? '';
		const to = navigation.to?.url.pathname ?? '';
		if (!to.startsWith('/newsmix') || from === to) return;

		const mark = (id: string | undefined) => {
			if (!id) return;
			const avatar = document.querySelector<HTMLElement>(`[data-nm-avatar="${id}"]`);
			if (avatar) avatar.style.viewTransitionName = 'nm-avatar';
		};
		const unmark = () =>
			document
				.querySelectorAll<HTMLElement>('[data-nm-avatar]')
				.forEach((avatar) => (avatar.style.viewTransitionName = ''));

		return new Promise((resolve) => {
			// Old state: the row being opened, or the hero being left.
			mark(CHANNEL.exec(to)?.[1]);
			const transition = document.startViewTransition(async () => {
				unmark();
				resolve();
				await navigation.complete;
				// New state: the hero being opened, or the row being returned to.
				mark(CHANNEL.exec(to)?.[1] ?? CHANNEL.exec(from)?.[1]);
			});
			transition.finished.finally(unmark);
		});
	});
</script>

<AppTheme>
	<main
		class={[
			'nm-main mx-auto flex w-full max-w-5xl min-w-0 flex-col px-4 pt-3 sm:px-6 sm:pt-6 lg:max-w-6xl',
			pair.on && 'picking'
		]}
	>
		<NewsmixNav member={data.member} canModerate={data.canModerate} />
		{@render children()}
	</main>
	{#if pair.on}<PairTray />{/if}
</AppTheme>

<style>
	/* Room for the fixed bottom navigation on phones. */
	.nm-main {
		padding-bottom: calc(4.75rem + env(safe-area-inset-bottom));
	}
	/* And for the two picked channels above it. */
	.picking {
		padding-bottom: calc(16rem + env(safe-area-inset-bottom));
	}
	@media (min-width: 640px) {
		.nm-main {
			padding-bottom: 3rem;
		}
		.picking {
			padding-bottom: 7rem;
		}
	}
	/* One box of a page, with its heading. */
	:global(.nm-panel) {
		min-width: 0;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		padding: 1.1rem 1rem;
	}
	:global(.nm-panel > h2, .nm-panel > h3, .nm-panel-head :is(h2, h3)) {
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--strong);
	}
	:global(.nm-panel-head) {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.6rem 1rem;
	}
	:global(.nm-panel-note) {
		margin-top: 0.2rem;
		max-width: 65ch;
		font-size: 0.875rem;
		color: var(--muted);
	}
	@media (width >= 48rem) {
		:global(.nm-panel) {
			padding: 1.35rem 1.5rem;
		}
	}
	/* The round buttons and links of all Newsmix pages. */
	:global(.nm-pill) {
		display: inline-flex;
		min-height: 2.75rem;
		flex: none;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding-inline: 1.05rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
		transition:
			transform 150ms ease,
			border-color 150ms ease,
			background-color 150ms ease;
	}
	:global(.nm-pill:hover) {
		border-color: var(--accent);
	}
	:global(.nm-pill:active) {
		transform: scale(0.97);
	}
	:global(.nm-pill:disabled) {
		pointer-events: none;
		opacity: 0.5;
	}
	:global(.nm-pill[aria-pressed='true']) {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	:global(.nm-pill.is-strong) {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
	:global(.nm-pill.is-small) {
		padding-inline: 0.85rem;
	}
	@media (prefers-reduced-motion: reduce) {
		:global(.nm-pill) {
			transition: none;
		}
		:global(.nm-pill:active) {
			transform: none;
		}
	}
	:global(::view-transition-group(nm-avatar)) {
		animation-duration: 260ms;
		animation-timing-function: cubic-bezier(0.2, 0, 0, 1);
	}
	:global(::view-transition-old(root)),
	:global(::view-transition-new(root)) {
		animation-duration: 180ms;
	}
</style>
