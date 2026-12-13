<script lang="ts">
	/** Desktop navigation rail: the header's links stacked on the left, so the
	 *  top bar stays slim and the page keeps its vertical space. */
	import type { Component } from 'svelte';
	import { page } from '$app/state';
	import IconHouse from '~icons/lucide/house';
	import IconGrid from '~icons/lucide/layout-grid';
	import IconNewspaper from '~icons/lucide/newspaper';
	import IconRadar from '~icons/lucide/radar';
	import IconBook from '~icons/lucide/book-open';
	import IconScroll from '~icons/lucide/scroll-text';
	import IconInfo from '~icons/lucide/info';
	import IconFlask from '~icons/lucide/flask-conical';
	import IconGem from '~icons/lucide/gem';
	import IconSettings from '~icons/lucide/settings';
	import { m } from '#lib/paraglide/messages.js';

	interface Item {
		href: string;
		label: string;
		icon: Component<{ class?: string; 'aria-hidden'?: 'true' }>;
	}

	const main: Item[] = [
		{ href: '/', label: m.navHome(), icon: IconHouse },
		{ href: '/tools', label: m.navTools(), icon: IconGrid },
		{ href: '/newsmix', label: m.nmNavChannels(), icon: IconNewspaper },
		{ href: '/intel', label: m.intelTitle(), icon: IconRadar },
		{ href: '/research', label: m.navResearch(), icon: IconFlask },
		{ href: '/docs', label: m.navDocs(), icon: IconBook },
		{ href: '/changelog', label: m.navChangelog(), icon: IconScroll },
		{ href: '/about', label: m.navAbout(), icon: IconInfo }
	];
	const bottom: Item[] = [
		{ href: '/pricing', label: m.navPricing(), icon: IconGem },
		{ href: '/settings', label: m.navSettings(), icon: IconSettings }
	];

	const active = (href: string) =>
		href === '/'
			? page.url.pathname === '/'
			: page.url.pathname === href || page.url.pathname.startsWith(`${href}/`);
</script>

<nav class="site-rail" aria-label={m.navMenu()}>
	<a href="/" class="rail-brand" aria-label="MilitärNews">
		<img src="/icon.svg" alt="" width="32" height="32" />
	</a>
	<ul class="rail-list">
		{#each main as item (item.href)}
			{@const Icon = item.icon}
			<li>
				<a
					href={item.href}
					title={item.label}
					aria-label={item.label}
					class="rail-link"
					class:is-active={active(item.href)}
					aria-current={active(item.href) ? 'page' : undefined}
				>
					<Icon class="size-5" aria-hidden="true" />
				</a>
			</li>
		{/each}
	</ul>
	<ul class="rail-list rail-bottom">
		{#each bottom as item (item.href)}
			{@const Icon = item.icon}
			<li>
				<a
					href={item.href}
					title={item.label}
					aria-label={item.label}
					class="rail-link"
					class:is-active={active(item.href)}
					aria-current={active(item.href) ? 'page' : undefined}
				>
					<Icon class="size-5" aria-hidden="true" />
				</a>
			</li>
		{/each}
	</ul>
</nav>

<style>
	/* Only wide screens: the top bar keeps doing the job below that. */
	.site-rail {
		position: fixed;
		top: 0;
		bottom: 0;
		left: 0;
		z-index: 44;
		display: none;
		width: var(--rail-width);
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
		border-right: 1px solid var(--line);
		background: var(--bg-glass);
		padding: 0.75rem 0.5rem;
		backdrop-filter: blur(12px);
	}
	@media (min-width: 64rem) {
		.site-rail {
			display: flex;
		}
	}
	.rail-brand {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		margin-bottom: 0.25rem;
	}
	.rail-brand img {
		width: 2rem;
		height: 2rem;
		border-radius: 999px;
		box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 30%, transparent);
	}
	.rail-list {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		align-items: center;
	}
	.rail-bottom {
		margin-top: auto;
	}
	.rail-link {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		border-radius: 0.9rem;
		color: var(--muted);
		transition:
			color 150ms ease,
			background-color 150ms ease;
	}
	.rail-link:hover {
		color: var(--accent);
		background: color-mix(in srgb, var(--accent) 10%, transparent);
	}
	.rail-link.is-active {
		color: var(--accent);
		background: var(--accent-soft);
	}
	.rail-link:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
</style>
