<script lang="ts">
	/** Newsmix sections: tabs on wide screens, a floating glass dock on phones. */
	import { page } from '$app/state';
	import IconList from '~icons/lucide/list';
	import IconHeart from '~icons/lucide/heart';
	import IconNetwork from '~icons/lucide/network';
	import IconChart from '~icons/lucide/chart-column';
	import IconInbox from '~icons/lucide/inbox';
	import { m } from '#lib/paraglide/messages.js';
	import { favorites } from '#lib/newsmix/stores/favorites.svelte.js';

	interface Props {
		member: boolean;
		canModerate: boolean;
	}

	let { member, canModerate }: Props = $props();

	const sections = $derived([
		{ href: '/newsmix', label: m.nmNavChannels(), icon: IconList, show: true },
		{ href: '/newsmix/favorites', label: m.nmNavFavorites(), icon: IconHeart, show: member },
		{ href: '/newsmix/network', label: m.nmNavNetwork(), icon: IconNetwork, show: true },
		{ href: '/newsmix/stats', label: m.nmNavStats(), icon: IconChart, show: true },
		{
			href: '/newsmix/pending',
			label: canModerate ? m.nmNavPending() : m.nmNavMine(),
			icon: IconInbox,
			show: member
		}
	]);

	function active(href: string): boolean {
		const path = page.url.pathname;
		// One channel, a comparison of two and the channels in one language belong to the list.
		if (href === '/newsmix') return /^\/newsmix(\/(channel|compare|language)(\/.*)?)?$/.test(path);
		return path === href || path.startsWith(`${href}/`);
	}
</script>

{#snippet badge(href: string)}
	{#if href === '/newsmix/favorites' && favorites.count > 0}
		<span class="nm-count badge font-mono badge-xs tabular-nums badge-primary">
			{favorites.count}
		</span>
	{/if}
{/snippet}

<nav aria-label={m.nmNavLabel()} class="nm-tabs mb-5 hidden sm:block">
	<ul class="nm-glass relative flex gap-1 rounded-full p-1">
		{#each sections.filter((section) => section.show) as section (section.href)}
			{const Icon = $derived(section.icon)}
			{const isActive = $derived(active(section.href))}
			<li class="min-w-0 flex-1">
				<a
					href={section.href}
					aria-current={isActive ? 'page' : undefined}
					class="nm-tab flex h-10 min-w-0 items-center justify-center gap-2 rounded-full px-3 text-sm font-medium transition-all {isActive
						? 'nm-lens bg-base-100/80 text-base-content'
						: 'text-base-content/70 hover:bg-white/5 hover:text-base-content'}"
				>
					<Icon class="size-[18px]" aria-hidden="true" />
					<span class="truncate">{section.label}</span>
					{@render badge(section.href)}
				</a>
			</li>
		{/each}
	</ul>
</nav>

<nav
	aria-label={m.nmNavLabel()}
	class="nm-bottom nm-glass fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-lg rounded-[1.75rem] sm:hidden"
>
	<ul class="mx-auto flex max-w-lg px-1">
		{#each sections.filter((section) => section.show) as section (section.href)}
			{const Icon = $derived(section.icon)}
			{const isActive = $derived(active(section.href))}
			<li class="min-w-0 flex-1">
				<a
					href={section.href}
					aria-current={isActive ? 'page' : undefined}
					class="nm-tab relative flex h-14 min-w-0 flex-col items-center justify-center gap-0.5 text-[min(11px,3.05vw)] font-medium transition-colors {isActive
						? 'text-primary'
						: 'text-base-content/60'}"
				>
					<span
						class="relative flex min-w-11 items-center justify-center rounded-2xl px-3 py-1 transition-all {isActive
							? 'nm-lens bg-primary/20 ring-1 ring-primary/25'
							: ''}"
					>
						<Icon class="size-5" aria-hidden="true" />
						<span class="absolute -top-1.5 left-3.5">{@render badge(section.href)}</span>
					</span>
					<span class="max-w-full truncate">{section.label}</span>
				</a>
			</li>
		{/each}
	</ul>
</nav>

<style>
	/* Liquid glass: a frosted, saturated pane with a light sheen, a refractive
	   rim and a soft shadow, over whatever the page shows behind it. */
	.nm-glass {
		isolation: isolate;
		background:
			linear-gradient(to bottom, rgb(255 255 255 / 0.16), rgb(255 255 255 / 0) 45%),
			color-mix(in oklab, var(--color-base-100) 60%, transparent);
		backdrop-filter: blur(32px) saturate(1.8);
		-webkit-backdrop-filter: blur(32px) saturate(1.8);
		border: 1px solid color-mix(in oklab, white 26%, transparent);
		box-shadow:
			inset 0 1px 1px rgb(255 255 255 / 0.35),
			inset 0 -1px 1px rgb(255 255 255 / 0.08),
			0 20px 50px -16px rgb(0 0 0 / 0.55);
	}
	.nm-glass::after {
		/* The rim: a hairline that is bright at the top and fades to the sides. */
		content: '';
		position: absolute;
		inset: 0;
		z-index: 2;
		border-radius: inherit;
		padding: 1px;
		background: linear-gradient(
			to bottom,
			rgb(255 255 255 / 0.55),
			rgb(255 255 255 / 0.06) 32%,
			rgb(255 255 255 / 0.14)
		);
		-webkit-mask:
			linear-gradient(#000 0 0) content-box,
			linear-gradient(#000 0 0);
		mask:
			linear-gradient(#000 0 0) content-box,
			linear-gradient(#000 0 0);
		-webkit-mask-composite: xor;
		mask-composite: exclude;
		pointer-events: none;
	}
	/* The selected item is a small glass lens of its own. */
	.nm-lens {
		box-shadow:
			inset 0 1px 1px rgb(255 255 255 / 0.4),
			inset 0 -1px 1px rgb(255 255 255 / 0.1),
			0 2px 10px -2px rgb(0 0 0 / 0.35);
		backdrop-filter: blur(8px);
	}
	.nm-bottom {
		view-transition-name: nm-bottom-nav;
	}
	/* Other floating things, such as the way back to the top, stay above the dock. */
	@media (width < 40rem) {
		:global(:root:has(.nm-bottom)) {
			--dock-height: 4.5rem;
		}
	}
	.nm-tabs {
		view-transition-name: nm-tabs;
	}
	.nm-count {
		animation: nm-bump 260ms ease;
	}
	@keyframes nm-bump {
		from {
			transform: scale(0.6);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.nm-count {
			animation: none;
		}
	}
</style>
