<script lang="ts">
	import '#lib/admin/admin.css';
	import type { Component } from 'svelte';
	import { goto } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import IconShield from '~icons/lucide/shield';
	import IconLayoutDashboard from '~icons/lucide/layout-dashboard';
	import IconChartColumn from '~icons/lucide/chart-column';
	import IconUsers from '~icons/lucide/users';
	import IconUserSearch from '~icons/lucide/user-search';
	import IconGift from '~icons/lucide/gift';
	import IconActivity from '~icons/lucide/activity';
	import IconRadar from '~icons/lucide/radar';
	import IconDatabase from '~icons/lucide/database';
	import { ADMIN_SECTIONS, adminHref, type AdminSection } from '#lib/admin/section.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { pageKey, shortcuts } from '#lib/shortcuts.svelte.js';

	let { children } = $props();

	const icons: Record<AdminSection, Component<{ class?: string; 'aria-hidden'?: 'true' }>> = {
		overview: IconLayoutDashboard,
		usage: IconChartColumn,
		users: IconUserSearch,
		access: IconUsers,
		gifts: IconGift,
		collectors: IconRadar,
		viz: IconDatabase,
		health: IconActivity
	};
	const labels: Record<AdminSection, () => string> = {
		overview: m.adminNavOverview,
		usage: m.adminNavUsage,
		users: m.adminNavUsers,
		access: m.adminNavAccess,
		gifts: m.adminNavGifts,
		collectors: m.adminNavCollectors,
		viz: m.adminNavViz,
		health: m.adminNavHealth
	};

	// Sub-pages (a user's detail) keep their section highlighted.
	const current = $derived(
		ADMIN_SECTIONS.find(
			(section) =>
				section !== 'overview' &&
				(page.url.pathname === adminHref(section) ||
					page.url.pathname.startsWith(`${adminHref(section)}/`))
		) ?? 'overview'
	);
	const loading = $derived(navigating.to?.url.pathname.startsWith('/admin') ?? false);

	// The digits open the sections in the order of the navigation.
	$effect(() =>
		shortcuts.register([{ keys: [`1 – ${ADMIN_SECTIONS.length}`], label: m.adminSectionKeys }])
	);
	function onkeydown(event: KeyboardEvent) {
		const section = ADMIN_SECTIONS[Number(pageKey(event) ?? NaN) - 1];
		if (section) goto(adminHref(section));
	}

	/** On a phone the navigation is a row that scrolls: the current page must be in view. */
	let row = $state<HTMLElement>();
	let before = $state(false);
	let after = $state(false);
	function measure() {
		if (!row) return;
		before = row.scrollLeft > 4;
		after = row.scrollLeft + row.clientWidth < row.scrollWidth - 4;
	}
	$effect(() => {
		if (!row) return;
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(row);
		return () => observer.disconnect();
	});
	$effect(() => {
		if (!row) return;
		const link = row.querySelector<HTMLElement>(`[data-section="${current}"]`);
		if (!link) return;
		if (row.scrollWidth > row.clientWidth) {
			row.scrollLeft = link.offsetLeft - (row.clientWidth - link.offsetWidth) / 2;
		}
		measure();
	});
</script>

<svelte:window {onkeydown} />

<svelte:head>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

{#key localeState.value}
	<div
		class="admin-console mx-auto w-full max-w-page min-w-0 px-[var(--page-gutter)] pt-[var(--page-top)] pb-[var(--page-bottom)]"
	>
		<div class="flex items-center gap-3">
			<IconShield class="size-7 shrink-0 text-accent" aria-hidden="true" />
			<div class="min-w-0">
				<p class="text-xs font-bold tracking-widest text-muted uppercase">
					{m.adminConsole()}
				</p>
				<!-- On a phone every line above the figures counts. -->
				<p class="hidden text-sm text-muted sm:block">{m.adminText()}</p>
			</div>
		</div>

		<div class="mt-5 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8">
			<nav class="group" aria-label={m.adminConsole()}>
				<ul
					bind:this={row}
					class="relative mx-[-1rem] mt-[-0.35rem] mb-0 flex list-none gap-1 overflow-x-auto px-4 pt-[0.35rem] pb-2 [mask-image:linear-gradient(to_right,transparent,#000_var(--from),#000_calc(100%_-_var(--to)),transparent)] [scrollbar-width:none] lg:sticky lg:top-[calc(var(--site-header)_+_0.75rem)] lg:m-0 lg:flex-col lg:p-0 lg:[mask-image:none]"
					style="--from: {before ? '2rem' : '0rem'}; --to: {after ? '2rem' : '0rem'}"
					onscroll={measure}
				>
					{#each ADMIN_SECTIONS as section, index (section)}
						{const Icon = $derived(icons[section])}
						<li>
							<a
								class="flex min-h-11 items-center gap-2 rounded-full border border-line bg-card px-3.5 py-1.5 text-sm font-bold whitespace-nowrap text-muted transition-colors duration-150 ease-[ease] hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent lg:rounded-xl lg:border-transparent lg:bg-transparent lg:hover:border-accent aria-[current=page]:border-accent aria-[current=page]:bg-accent aria-[current=page]:text-accent-ink aria-[current=page]:underline aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-4 aria-[current=page]:hover:border-accent aria-[current=page]:hover:bg-accent aria-[current=page]:hover:text-accent-ink lg:aria-[current=page]:border-accent lg:aria-[current=page]:bg-accent lg:aria-[current=page]:text-accent-ink lg:aria-[current=page]:no-underline lg:aria-[current=page]:shadow-[inset_4px_0_0_var(--strong)]"
								href={adminHref(section)}
								aria-current={current === section ? 'page' : undefined}
								aria-keyshortcuts={String(index + 1)}
								data-section={section}
								data-sveltekit-preload-data="hover"
							>
								<Icon class="size-[18px] shrink-0" aria-hidden="true" />
								{labels[section]()}
								<kbd
									class="hidden lg:ml-auto lg:block lg:font-mono lg:text-[0.7rem] lg:font-medium lg:opacity-0 lg:transition-opacity lg:duration-150 lg:ease-[ease] lg:group-hover:opacity-70 lg:group-focus-within:opacity-70"
									aria-hidden="true">{index + 1}</kbd
								>
							</a>
						</li>
					{/each}
				</ul>
			</nav>

			<main class="min-w-0" aria-busy={loading}>
				<div
					class={[
						'h-0.5 mb-3 rounded-full bg-transparent',
						loading &&
							'motion-safe:[background:linear-gradient(90deg,transparent,var(--accent),transparent)] motion-safe:[background-size:50%_100%] motion-safe:[background-repeat:no-repeat] motion-safe:animate-[admin-progress_1s_ease-in-out_infinite] motion-reduce:bg-accent motion-reduce:opacity-50'
					]}
					aria-hidden="true"
				></div>
				{@render children()}
			</main>
		</div>
	</div>
{/key}

<style>
	@keyframes -global-admin-progress {
		from {
			background-position: -50% 0;
		}
		to {
			background-position: 150% 0;
		}
	}
</style>
