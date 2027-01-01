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
	<main class={['nm-main page-shell flex w-full min-w-0 flex-col', pair.on && 'picking']}>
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
	:global(::view-transition-group(nm-avatar)) {
		animation-duration: 260ms;
		animation-timing-function: cubic-bezier(0.2, 0, 0, 1);
	}
	:global(::view-transition-old(root)),
	:global(::view-transition-new(root)) {
		animation-duration: 180ms;
	}
</style>
