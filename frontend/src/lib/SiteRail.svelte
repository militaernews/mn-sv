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

	const railLink =
		'group relative flex min-h-[2.35rem] items-center gap-[0.65rem] rounded-[0.7rem] px-[0.55rem] py-1 text-[0.86rem] transition-[color,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent motion-reduce:transition-none [@media(any-pointer:coarse)]:min-h-11';
	const railLinkTone = (on: boolean) =>
		on
			? "bg-accent-soft font-bold text-accent before:absolute before:top-[22%] before:bottom-[22%] before:left-[-0.75rem] before:w-[3px] before:rounded-r-[3px] before:bg-accent before:content-['']"
			: 'font-semibold text-muted hover:bg-[color-mix(in_srgb,var(--accent)_9%,transparent)] hover:text-strong';
	const railMeta =
		'text-[0.6rem] font-bold tracking-[0.04em] text-muted opacity-0 transition-[opacity] duration-150 group-hover:opacity-75 group-focus-visible:opacity-75 motion-reduce:transition-none';
	const railHeading =
		'mx-[0.55rem] mt-1 mb-[0.15rem] text-[0.65rem] font-extrabold tracking-[0.11em] text-muted uppercase';
</script>

{#snippet links(list: RailLink[])}
	<ul class="m-0 grid list-none gap-[0.1rem] p-0">
		{#each list as item (item.href)}
			{const Icon = $derived(item.icon)}
			{const current = $derived(active(item.href))}
			{const fresh = $derived(item.fresh ?? (item.href === '/changelog' && whatsNew.fresh))}
			<li>
				<a
					href={item.href}
					class={[railLink, railLinkTone(current)]}
					aria-current={current ? 'page' : undefined}
				>
					<Icon class="size-[18px] shrink-0" aria-hidden="true" />
					<span class="min-w-0 flex-1 truncate">{item.label}</span>
					{#if fresh && item.href === '/changelog'}
						<span class="size-2 flex-none rounded-full bg-[var(--nm-c2)]" aria-hidden="true"></span>
					{/if}
					{#if item.href === '/tools'}
						<span class={railMeta} aria-hidden="true">G T</span>
					{:else if item.href === '/'}
						<span class={railMeta} aria-hidden="true">G H</span>
					{/if}
				</a>
			</li>
		{/each}
	</ul>
{/snippet}

<nav
	class="site-rail fixed top-0 bottom-0 left-0 z-[46] hidden w-[var(--rail-width)] flex-col border-r border-line bg-glass px-3 pt-[0.85rem] pb-[0.65rem] backdrop-blur-[14px] [view-transition-name:site-rail] lg:flex"
	aria-label={copy.menu}
>
	<a
		href="/"
		class="group flex min-h-11 items-center gap-[0.65rem] rounded-[0.85rem] px-[0.35rem] py-1 text-strong"
		aria-label="MilitärNews"
	>
		<img
			src="/icon.svg"
			alt=""
			width="32"
			height="32"
			class="size-8 flex-none rounded-full shadow-[0_0_0_2px_color-mix(in_srgb,var(--accent)_30%,transparent)] transition-[box-shadow] duration-200 group-hover:shadow-[0_0_0_4px_color-mix(in_srgb,var(--accent)_35%,transparent)] motion-reduce:transition-none"
		/>
		<span class="grid min-w-0 leading-[1.15]">
			<strong class="text-[0.95rem] font-extrabold tracking-[-0.02em]">MilitärNews</strong>
			<small class="truncate text-[0.68rem] text-muted">{copy.tagline}</small>
		</span>
	</a>

	<div
		class="-mx-1 mt-[0.7rem] flex min-h-0 flex-1 flex-col gap-[0.7rem] overflow-y-auto px-1 [scrollbar-width:thin]"
	>
		<section class="grid gap-[0.15rem]" aria-labelledby="rail-workspace">
			<p id="rail-workspace" class={railHeading}>{copy.workspace}</p>
			{@render links(workspace)}
		</section>
		<section class="grid gap-[0.15rem]" aria-labelledby="rail-tools">
			<p id="rail-tools" class={railHeading}>{copy.tools}</p>
			{@render links(tools)}
		</section>
		<section class="grid gap-[0.15rem]" aria-labelledby="rail-library">
			<p id="rail-library" class={railHeading}>{copy.library}</p>
			{@render links(library)}
		</section>
	</div>

	<div class="mt-[0.4rem] grid gap-[0.15rem] border-t border-line pt-[0.6rem]">
		<p class={railHeading}>{copy.account}</p>
		{@render links(bottom)}
	</div>
</nav>
