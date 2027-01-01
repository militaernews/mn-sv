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

<nav class="mb-3 flex flex-wrap gap-[0.4rem]" aria-label={m.navAccount()}>
	{#each links as link (link.href)}
		{const Icon = link.icon}
		{const current = isUnder(page.url.pathname, link.href)}
		<a
			href={link.href}
			class={[
				'inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border bg-card px-[0.9rem] text-[0.85rem] font-bold transition-[color,border-color,background-color] duration-150 motion-reduce:transition-none',
				current
					? 'border-accent bg-accent-soft text-accent'
					: 'border-line text-muted hover:border-accent hover:text-strong'
			]}
			aria-current={current ? 'page' : undefined}
		>
			<Icon class="size-4" aria-hidden="true" />
			{link.label()}
		</a>
	{/each}
</nav>
