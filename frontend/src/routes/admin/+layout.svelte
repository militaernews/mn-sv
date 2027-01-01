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
	<div class="admin-console page-shell">
		<div class="flex items-center gap-3">
			<IconShield class="size-7 shrink-0 text-[var(--accent)]" aria-hidden="true" />
			<div class="min-w-0">
				<p class="text-xs font-bold tracking-widest text-[var(--muted)] uppercase">
					{m.adminConsole()}
				</p>
				<!-- On a phone every line above the figures counts. -->
				<p class="hidden text-sm text-[var(--muted)] sm:block">{m.adminText()}</p>
			</div>
		</div>

		<div class="mt-5 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8">
			<nav class="admin-nav" aria-label={m.adminConsole()}>
				<ul
					bind:this={row}
					class={[before && 'has-before', after && 'has-after']}
					onscroll={measure}
				>
					{#each ADMIN_SECTIONS as section, index (section)}
						{const Icon = $derived(icons[section])}
						<li>
							<a
								href={adminHref(section)}
								aria-current={current === section ? 'page' : undefined}
								aria-keyshortcuts={String(index + 1)}
								data-section={section}
								data-sveltekit-preload-data="hover"
							>
								<Icon class="size-[18px] shrink-0" aria-hidden="true" />
								{labels[section]()}
								<kbd aria-hidden="true">{index + 1}</kbd>
							</a>
						</li>
					{/each}
				</ul>
			</nav>

			<main class="min-w-0" aria-busy={loading}>
				<div class={['admin-progress', loading && 'is-loading']} aria-hidden="true"></div>
				{@render children()}
			</main>
		</div>
	</div>
{/key}

<style>
	.admin-nav ul {
		--from: 0rem;
		--to: 0rem;
		position: relative;
		display: flex;
		gap: 0.25rem;
		overflow-x: auto;
		margin: -0.35rem -1rem 0;
		padding: 0.35rem 1rem 0.5rem;
		scrollbar-width: none;
		mask-image: linear-gradient(
			to right,
			transparent,
			#000 var(--from),
			#000 calc(100% - var(--to)),
			transparent
		);
		list-style: none;
	}
	.admin-nav ul.has-before {
		--from: 2rem;
	}
	.admin-nav ul.has-after {
		--to: 2rem;
	}
	.admin-nav a {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		padding: 0.375rem 0.875rem;
		font-size: 0.875rem;
		font-weight: 700;
		white-space: nowrap;
		color: var(--muted);
		background: var(--card);
		transition:
			color 150ms ease,
			border-color 150ms ease;
	}
	.admin-nav a:hover {
		color: var(--accent);
		border-color: var(--accent);
	}
	/* Current page: filled, bold and outlined, not colour alone. */
	.admin-nav a[aria-current='page'] {
		color: var(--accent-ink);
		background: var(--accent);
		border-color: var(--accent);
		text-decoration: underline;
		text-decoration-thickness: 2px;
		text-underline-offset: 4px;
	}
	.admin-nav a:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.admin-nav kbd {
		display: none;
	}
	@media (min-width: 1024px) {
		.admin-nav kbd {
			display: block;
			margin-left: auto;
			font-family: var(--font-mono);
			font-size: 0.7rem;
			font-weight: 500;
			opacity: 0;
			transition: opacity 150ms ease;
		}
		.admin-nav:hover kbd,
		.admin-nav:focus-within kbd {
			opacity: 0.7;
		}
		.admin-nav ul {
			position: sticky;
			top: calc(var(--site-header) + 0.75rem);
			flex-direction: column;
			margin: 0;
			padding: 0;
			mask-image: none;
		}
		.admin-nav a {
			border-radius: 0.75rem;
			border-color: transparent;
			background: transparent;
		}
		.admin-nav a[aria-current='page'] {
			text-decoration: none;
			box-shadow: inset 4px 0 0 var(--strong);
		}
	}
	.admin-progress {
		height: 2px;
		margin-bottom: 0.75rem;
		border-radius: 999px;
		background: transparent;
	}
	.admin-progress.is-loading {
		background: linear-gradient(90deg, transparent, var(--accent), transparent);
		background-size: 50% 100%;
		background-repeat: no-repeat;
		animation: admin-progress 1s ease-in-out infinite;
	}
	@keyframes admin-progress {
		from {
			background-position: -50% 0;
		}
		to {
			background-position: 150% 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.admin-progress.is-loading {
			animation: none;
			background: var(--accent);
			opacity: 0.5;
		}
	}
</style>
