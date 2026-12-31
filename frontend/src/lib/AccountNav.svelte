<script lang="ts">
	/** Tabs shared by the account pages, so profile, settings and pricing lead to each other. */
	import { page } from '$app/state';
	import IconGem from '~icons/lucide/gem';
	import IconSettings from '~icons/lucide/settings';
	import IconUser from '~icons/lucide/user-round';
	import { m } from './paraglide/messages.js';
	import { isUnder } from './sitePages.js';

	const links = [
		{ href: '/profile', label: m.navProfile, icon: IconUser },
		{ href: '/settings', label: m.navSettings, icon: IconSettings },
		{ href: '/pricing', label: m.navPricing, icon: IconGem }
	];
</script>

<nav class="account-nav" aria-label={m.navAccount()}>
	{#each links as link (link.href)}
		{const Icon = link.icon}
		{const current = isUnder(page.url.pathname, link.href)}
		<a
			href={link.href}
			class={[current && 'is-active']}
			aria-current={current ? 'page' : undefined}
		>
			<Icon class="size-4" aria-hidden="true" />
			{link.label()}
		</a>
	{/each}
</nav>

<style>
	.account-nav {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin-bottom: 0.75rem;
	}
	a {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0 0.9rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--muted);
		transition:
			color 150ms ease,
			border-color 150ms ease,
			background-color 150ms ease;
	}
	a:hover {
		border-color: var(--accent);
		color: var(--strong);
	}
	a.is-active {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent);
	}
	@media (prefers-reduced-motion: reduce) {
		a {
			transition: none;
		}
	}
</style>
