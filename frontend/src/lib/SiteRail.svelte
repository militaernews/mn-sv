<script lang="ts">
	/** Desktop navigation: the site's sections and tools in one labelled sidebar. */
	import { page } from '$app/state';
	import IconChartColumn from '~icons/lucide/chart-column';
	import IconGem from '~icons/lucide/gem';
	import IconGlobe from '~icons/lucide/globe';
	import IconMap from '~icons/lucide/map';
	import IconMegaphone from '~icons/lucide/megaphone';
	import IconPalette from '~icons/lucide/palette';
	import IconRadar from '~icons/lucide/radar';
	import IconScanEye from '~icons/lucide/scan-eye';
	import IconSettings from '~icons/lucide/settings';
	import IconUser from '~icons/lucide/user-round';
	import { contentLang, localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { PROJECTS } from '#lib/projects.js';
	import { isUnder, SITE_PAGES, type NavIcon } from '#lib/sitePages.js';
	import { whatsNew } from '#lib/whatsNew.svelte.js';

	const workspaceHrefs = ['/', '/tools', '/newsmix', '/intel', '/research'];
	const libraryHrefs = ['/docs', '/changelog', '/about'];
	const TOOL_ICONS = [
		{ id: 'viz', icon: IconScanEye },
		{ id: 'geo', icon: IconMap },
		{ id: 'chart', icon: IconChartColumn },
		{ id: 'osint2', icon: IconRadar },
		{ id: 'socmed', icon: IconGlobe },
		{ id: 'litfass', icon: IconMegaphone },
		{ id: 'brand', icon: IconPalette }
	];

	type RailLink = { href: string; label: string; icon: NavIcon; fresh?: boolean };
	const linksFor = (hrefs: readonly string[]) =>
		hrefs.flatMap((href) => {
			const item = SITE_PAGES.find((page) => page.href === href);
			return item
				? [
						{
							href: item.href,
							label: item.label(),
							icon: item.icon,
							fresh: false
						} satisfies RailLink
					]
				: [];
		});
	const workspace = $derived.by(() => {
		void localeState.value;
		return linksFor(workspaceHrefs);
	});
	const library = $derived.by(() => {
		void localeState.value;
		return linksFor(libraryHrefs);
	});
	const tools = $derived.by<RailLink[]>(() => {
		const value = localeState.value;
		const current = contentLang(value);
		return TOOL_ICONS.flatMap(({ id, icon }) => {
			const project = PROJECTS.find((item) => item.id === id);
			if (project) {
				return [{ href: project.href, label: project.text[current].name, icon, fresh: false }];
			}
			/* The brand page is not one of the project cards, but it belongs with the tools. */
			const page = id === 'brand' ? SITE_PAGES.find((item) => item.href === '/brand') : undefined;
			return page ? [{ href: page.href, label: page.label(), icon, fresh: false }] : [];
		});
	});
	const bottom = $derived.by<RailLink[]>(() => {
		void localeState.value;
		return [
			{ href: '/pricing', label: m.navPricing(), icon: IconGem, fresh: false },
			{ href: '/settings', label: m.navSettings(), icon: IconSettings, fresh: false },
			{ href: '/profile', label: m.navProfile(), icon: IconUser, fresh: false }
		];
	});
	const copy = $derived.by(() => {
		void localeState.value;
		return {
			menu: m.navMenu(),
			tagline: m.uiDescription().split(':')[0],
			workspace: m.navWorkspace(),
			tools: m.navTools(),
			library: m.navLibrary(),
			account: m.navAccount()
		};
	});

	const active = (href: string) => isUnder(page.url.pathname, href);
</script>

{#snippet links(list: RailLink[])}
	<ul class="rail-list">
		{#each list as item (item.href)}
			{const Icon = $derived(item.icon)}
			{const current = $derived(active(item.href))}
			{const fresh = $derived(item.fresh ?? (item.href === '/changelog' && whatsNew.fresh))}
			<li>
				<a
					href={item.href}
					class={['rail-link', current && 'is-active']}
					aria-current={current ? 'page' : undefined}
				>
					<Icon class="size-[18px] shrink-0" aria-hidden="true" />
					<span class="rail-label">{item.label}</span>
					{#if fresh && item.href === '/changelog'}
						<span class="rail-dot" aria-hidden="true"></span>
					{/if}
					{#if item.href === '/tools'}
						<span class="rail-meta" aria-hidden="true">G T</span>
					{:else if item.href === '/'}
						<span class="rail-meta" aria-hidden="true">G H</span>
					{/if}
				</a>
			</li>
		{/each}
	</ul>
{/snippet}

<nav class="site-rail" aria-label={copy.menu}>
	<a href="/" class="rail-brand" aria-label="MilitärNews">
		<img src="/icon.svg" alt="" width="32" height="32" />
		<span class="rail-brand-text">
			<strong>MilitärNews</strong>
			<small>{copy.tagline}</small>
		</span>
	</a>

	<div class="rail-scroll">
		<section class="rail-group" aria-labelledby="rail-workspace">
			<p id="rail-workspace" class="rail-heading">{copy.workspace}</p>
			{@render links(workspace)}
		</section>
		<section class="rail-group" aria-labelledby="rail-tools">
			<p id="rail-tools" class="rail-heading">{copy.tools}</p>
			{@render links(tools)}
		</section>
		<section class="rail-group" aria-labelledby="rail-library">
			<p id="rail-library" class="rail-heading">{copy.library}</p>
			{@render links(library)}
		</section>
	</div>

	<div class="rail-bottom">
		<p class="rail-heading">{copy.account}</p>
		{@render links(bottom)}
	</div>
</nav>

<style>
	.site-rail {
		position: fixed;
		top: 0;
		bottom: 0;
		left: 0;
		z-index: 46;
		display: none;
		width: var(--rail-width);
		flex-direction: column;
		border-right: 1px solid var(--line);
		background: var(--bg-glass);
		padding: 0.85rem 0.75rem 0.65rem;
		backdrop-filter: blur(14px);
		view-transition-name: site-rail;
	}
	@media (min-width: 64rem) {
		.site-rail {
			display: flex;
		}
	}
	.rail-brand {
		display: flex;
		align-items: center;
		gap: 0.65rem;
		min-height: 2.75rem;
		border-radius: 0.85rem;
		padding: 0.25rem 0.35rem;
		color: var(--strong);
	}
	.rail-brand img {
		width: 2rem;
		height: 2rem;
		flex: none;
		border-radius: 999px;
		box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 30%, transparent);
		transition: box-shadow 200ms ease;
	}
	.rail-brand:hover img {
		box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 35%, transparent);
	}
	.rail-brand-text {
		display: grid;
		min-width: 0;
		line-height: 1.15;
	}
	.rail-brand-text strong {
		font-size: 0.95rem;
		font-weight: 800;
		letter-spacing: -0.02em;
	}
	.rail-brand-text small {
		overflow: hidden;
		text-overflow: ellipsis;
		font-size: 0.68rem;
		color: var(--muted);
		white-space: nowrap;
	}
	.rail-scroll {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
		gap: 0.7rem;
		overflow-y: auto;
		margin: 0.7rem -0.25rem 0;
		padding: 0 0.25rem;
		scrollbar-width: thin;
	}
	.rail-group {
		display: grid;
		gap: 0.15rem;
	}
	.rail-heading {
		margin: 0.25rem 0.55rem 0.15rem;
		font-size: 0.65rem;
		font-weight: 800;
		letter-spacing: 0.11em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.rail-list {
		display: grid;
		gap: 0.1rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.rail-link {
		position: relative;
		display: flex;
		min-height: 2.35rem;
		align-items: center;
		gap: 0.65rem;
		border-radius: 0.7rem;
		padding: 0.25rem 0.55rem;
		font-size: 0.86rem;
		font-weight: 600;
		color: var(--muted);
		transition:
			color 150ms ease,
			background-color 150ms ease;
	}
	.rail-link:hover {
		background: color-mix(in srgb, var(--accent) 9%, transparent);
		color: var(--strong);
	}
	@media (any-pointer: coarse) {
		.rail-link {
			min-height: 2.75rem;
		}
	}
	.rail-link.is-active {
		background: var(--accent-soft);
		color: var(--accent);
		font-weight: 700;
	}
	.rail-link.is-active::before {
		content: '';
		position: absolute;
		top: 22%;
		bottom: 22%;
		left: -0.75rem;
		width: 3px;
		border-radius: 0 3px 3px 0;
		background: var(--accent);
	}
	.rail-link:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.rail-label {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.rail-meta {
		font-size: 0.6rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		color: var(--muted);
		opacity: 0;
		transition: opacity 150ms ease;
	}
	.rail-link:hover .rail-meta,
	.rail-link:focus-visible .rail-meta {
		opacity: 0.75;
	}
	.rail-dot {
		width: 0.5rem;
		height: 0.5rem;
		flex: none;
		border-radius: 999px;
		background: var(--nm-c2);
	}
	.rail-bottom {
		display: grid;
		gap: 0.15rem;
		margin-top: 0.4rem;
		border-top: 1px solid var(--line);
		padding-top: 0.6rem;
	}
	@media (prefers-reduced-motion: reduce) {
		.rail-link,
		.rail-meta,
		.rail-brand img {
			transition: none;
		}
	}
</style>
