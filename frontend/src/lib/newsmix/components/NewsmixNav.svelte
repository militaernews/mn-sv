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

	/* The dock is fixed only on phones; floating notices and back-to-top buttons clear it there. */
	$effect(() => {
		const phone = matchMedia('(width < 40rem)');
		const root = document.documentElement.style;
		const apply = () => {
			if (phone.matches) root.setProperty('--dock-height', '4.5rem');
			else root.removeProperty('--dock-height');
		};
		apply();
		phone.addEventListener('change', apply);
		return () => {
			phone.removeEventListener('change', apply);
			root.removeProperty('--dock-height');
		};
	});

	const glass = `isolate bg-base-100/60 backdrop-blur-[32px] backdrop-saturate-[1.8] [-webkit-backdrop-filter:blur(32px)_saturate(1.8)] border border-white/25 shadow-[inset_0_1px_1px_rgb(255_255_255_/_0.35),inset_0_-1px_1px_rgb(255_255_255_/_0.08),0_20px_50px_-16px_rgb(0_0_0_/_0.55)] before:pointer-events-none before:absolute before:inset-0 before:rounded-[inherit] before:bg-[linear-gradient(to_bottom,rgb(255_255_255_/_0.16),rgb(255_255_255_/_0)_45%)] before:content-[''] after:pointer-events-none after:absolute after:inset-0 after:z-[2] after:rounded-[inherit] after:shadow-[inset_0_1px_0_rgb(255_255_255_/_0.55),inset_0_-1px_0_rgb(255_255_255_/_0.14)] after:content-['']`;
	const lens =
		'shadow-[inset_0_1px_1px_rgb(255_255_255_/_0.4),inset_0_-1px_1px_rgb(255_255_255_/_0.1),0_2px_10px_-2px_rgb(0_0_0_/_0.35)] backdrop-blur-[8px] [-webkit-backdrop-filter:blur(8px)]';
</script>

{#snippet badge(href: string)}
	{#if href === '/newsmix/favorites' && favorites.count > 0}
		<span
			class="badge badge-xs badge-primary font-mono tabular-nums motion-safe:animate-[nm-bump_260ms_ease]"
		>
			{favorites.count}
		</span>
	{/if}
{/snippet}

<nav aria-label={m.nmNavLabel()} class="mb-5 hidden sm:block [view-transition-name:nm-tabs]">
	<ul class="relative flex gap-1 rounded-full p-1 {glass}">
		{#each sections.filter((section) => section.show) as section (section.href)}
			{const Icon = $derived(section.icon)}
			{const isActive = $derived(active(section.href))}
			<li class="min-w-0 flex-1">
				<a
					href={section.href}
					aria-current={isActive ? 'page' : undefined}
					class="flex h-10 min-w-0 items-center justify-center gap-2 rounded-full px-3 text-sm font-medium transition-all {isActive
						? `${lens} bg-base-100/80 text-base-content`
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
	class="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-lg rounded-[1.75rem] sm:hidden {glass} [view-transition-name:nm-bottom-nav]"
>
	<ul class="mx-auto flex max-w-lg px-1">
		{#each sections.filter((section) => section.show) as section (section.href)}
			{const Icon = $derived(section.icon)}
			{const isActive = $derived(active(section.href))}
			<li class="min-w-0 flex-1">
				<a
					href={section.href}
					aria-current={isActive ? 'page' : undefined}
					class="relative flex h-14 min-w-0 flex-col items-center justify-center gap-0.5 text-[min(11px,3.05vw)] font-medium transition-colors {isActive
						? 'text-primary'
						: 'text-base-content/60'}"
				>
					<span
						class="relative flex min-w-11 items-center justify-center rounded-2xl px-3 py-1 transition-all {isActive
							? `${lens} bg-primary/20 ring-1 ring-primary/25`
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
	@keyframes -global-nm-bump {
		from {
			transform: scale(0.6);
		}
	}
</style>
