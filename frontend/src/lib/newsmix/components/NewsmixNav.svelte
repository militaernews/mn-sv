<script lang="ts">
	/** Newsmix sections: tabs on wide screens, a fixed bottom bar on phones. */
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
			label: canModerate ? m.nmNavPending() : m.nmNavSubmissions(),
			icon: IconInbox,
			show: member
		}
	]);

	function active(href: string): boolean {
		const path = page.url.pathname;
		if (href === '/newsmix') return path === '/newsmix' || path.startsWith('/newsmix/channel/');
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
	<ul class="flex gap-1 rounded-full border border-base-300/60 bg-base-200 p-1">
		{#each sections.filter((section) => section.show) as section (section.href)}
			{@const Icon = section.icon}
			<li class="min-w-0 flex-1">
				<a
					href={section.href}
					aria-current={active(section.href) ? 'page' : undefined}
					class="nm-tab flex h-10 min-w-0 items-center justify-center gap-2 rounded-full px-3 text-sm font-medium text-base-content/70 transition-colors hover:text-base-content"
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
	class="nm-bottom fixed inset-x-0 bottom-0 z-30 border-t border-base-300/60 bg-base-200/95 backdrop-blur sm:hidden"
>
	<ul class="mx-auto flex max-w-lg">
		{#each sections.filter((section) => section.show) as section (section.href)}
			{@const Icon = section.icon}
			<li class="min-w-0 flex-1">
				<a
					href={section.href}
					aria-current={active(section.href) ? 'page' : undefined}
					class="nm-tab relative flex h-14 min-w-0 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-base-content/60"
				>
					<span class="relative">
						<Icon class="size-5" aria-hidden="true" />
						<span class="absolute -top-1.5 left-3.5">{@render badge(section.href)}</span>
					</span>
					<span class="max-w-full truncate px-1">{section.label}</span>
				</a>
			</li>
		{/each}
	</ul>
</nav>

<style>
	.nm-bottom {
		padding-bottom: env(safe-area-inset-bottom);
		view-transition-name: nm-bottom-nav;
	}
	.nm-tabs {
		view-transition-name: nm-tabs;
	}
	.nm-tabs .nm-tab[aria-current='page'] {
		background: var(--color-base-100);
		color: var(--color-base-content);
		box-shadow: 0 1px 3px #0002;
	}
	.nm-bottom .nm-tab[aria-current='page'] {
		color: var(--color-primary);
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
