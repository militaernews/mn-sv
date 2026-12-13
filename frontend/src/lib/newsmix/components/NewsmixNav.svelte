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
	<ul
		class="flex gap-1 rounded-full border border-white/20 bg-base-200/45 p-1 shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_6px_24px_-12px_rgb(0_0_0/0.4)] backdrop-blur-xl backdrop-saturate-150 dark:border-white/10"
	>
		{#each sections.filter((section) => section.show) as section (section.href)}
			{@const Icon = section.icon}
			{@const isActive = active(section.href)}
			<li class="min-w-0 flex-1">
				<a
					href={section.href}
					aria-current={isActive ? 'page' : undefined}
					class="nm-tab flex h-10 min-w-0 items-center justify-center gap-2 rounded-full px-3 text-sm font-medium transition-all {isActive
						? 'bg-base-100/85 text-base-content shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_2px_8px_-2px_rgb(0_0_0/0.25)] backdrop-blur-md'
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
	class="nm-bottom fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-lg rounded-[1.6rem] border border-white/20 bg-base-100/55 shadow-[inset_0_1px_0_rgb(255_255_255/0.28),inset_0_-1px_0_rgb(0_0_0/0.12),0_16px_40px_-12px_rgb(0_0_0/0.5)] backdrop-blur-2xl backdrop-saturate-150 sm:hidden dark:border-white/10 dark:bg-base-200/45"
>
	<ul class="mx-auto flex max-w-lg px-1">
		{#each sections.filter((section) => section.show) as section (section.href)}
			{@const Icon = section.icon}
			{@const isActive = active(section.href)}
			<li class="min-w-0 flex-1">
				<a
					href={section.href}
					aria-current={isActive ? 'page' : undefined}
					class="nm-tab relative flex h-14 min-w-0 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors {isActive
						? 'text-primary'
						: 'text-base-content/60'}"
				>
					<span
						class="relative flex min-w-11 items-center justify-center rounded-2xl px-3 py-1 transition-all {isActive
							? 'bg-primary/15 shadow-[inset_0_1px_0_rgb(255_255_255/0.25)]'
							: ''}"
					>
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
		view-transition-name: nm-bottom-nav;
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
