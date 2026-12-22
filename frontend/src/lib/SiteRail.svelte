<script lang="ts">
	/** Desktop navigation rail: the site's sections stacked on the left, so the
	 *  top bar stays slim and the page keeps its vertical space. */
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { isUnder, SITE_PAGES, type SitePage } from '#lib/sitePages.js';
	import { whatsNew } from '#lib/whatsNew.svelte.js';

	const main = SITE_PAGES.filter((item) => item.rail === 'main');
	const bottom = SITE_PAGES.filter((item) => item.rail === 'bottom');

	const activeIn = (list: SitePage[]) =>
		list.findIndex((item) => isUnder(page.url.pathname, item.href));
</script>

{#snippet links(list: SitePage[])}
	{const active = $derived(activeIn(list))}
	<!-- One marker per list: it slides to the open section instead of blinking there. -->
	<li
		class={['rail-marker', active < 0 && 'is-off']}
		style:--at={Math.max(active, 0)}
		aria-hidden="true"
	></li>
	{#each list as item, index (item.href)}
		{const Icon = $derived(item.icon)}
		{const fresh = $derived(item.href === '/changelog' && whatsNew.fresh)}
		<li>
			<a
				href={item.href}
				aria-label={fresh ? `${item.label()} – ${m.navWhatsNew()}` : item.label()}
				class={['rail-link', index === active && 'is-active']}
				aria-current={index === active ? 'page' : undefined}
			>
				<Icon class="size-5" aria-hidden="true" />
				{#if fresh}<span class="rail-dot" aria-hidden="true"></span>{/if}
				<span class="rail-tip" aria-hidden="true">
					{item.label()}
					{#if item.key}<kbd>G {item.key.toUpperCase()}</kbd>{/if}
				</span>
			</a>
		</li>
	{/each}
{/snippet}

{#key localeState.value}
	<nav class="site-rail" aria-label={m.navMenu()}>
		<a href="/" class="rail-brand" aria-label="MilitärNews">
			<img src="/icon.svg" alt="" width="32" height="32" />
		</a>
		<ul class="rail-list">{@render links(main)}</ul>
		<ul class="rail-list rail-bottom">{@render links(bottom)}</ul>
	</nav>
{/key}

<style>
	/* Only wide screens: the top bar keeps doing the job below that. */
	.site-rail {
		position: fixed;
		top: 0;
		bottom: 0;
		left: 0;
		z-index: 46;
		display: none;
		width: var(--rail-width);
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
		border-right: 1px solid var(--line);
		background: var(--bg-glass);
		padding: 0.75rem 0.5rem;
		backdrop-filter: blur(12px);
		view-transition-name: site-rail;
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
		transition: box-shadow 200ms ease;
	}
	.rail-brand:hover img {
		box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 35%, transparent);
	}
	.rail-list {
		--step: 3rem;
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		align-items: center;
	}
	.rail-bottom {
		margin-top: auto;
	}
	.rail-marker {
		position: absolute;
		top: 0;
		left: 0;
		width: 2.75rem;
		height: 2.75rem;
		border-radius: 0.9rem;
		background: var(--accent-soft);
		transform: translateY(calc(var(--at) * var(--step)));
		transition:
			transform 280ms cubic-bezier(0.3, 1.2, 0.4, 1),
			opacity 160ms ease;
	}
	.rail-marker::before {
		content: '';
		position: absolute;
		top: 25%;
		bottom: 25%;
		left: -0.5rem;
		width: 3px;
		border-radius: 0 3px 3px 0;
		background: var(--accent);
	}
	.rail-marker.is-off {
		opacity: 0;
	}
	.rail-link {
		position: relative;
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
		background: transparent;
	}
	.rail-link:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.rail-dot {
		position: absolute;
		top: 0.55rem;
		right: 0.55rem;
		width: 0.5rem;
		height: 0.5rem;
		border: 2px solid var(--bg);
		border-radius: 999px;
		background: var(--nm-c2);
		box-sizing: content-box;
	}
	/* The label belongs to the link, so moving onto it keeps it open. */
	.rail-tip {
		position: absolute;
		top: 50%;
		left: calc(100% + 0.6rem);
		display: flex;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 0.7rem;
		background: var(--card);
		padding: 0.4rem 0.7rem;
		font-size: 0.85rem;
		font-weight: 700;
		white-space: nowrap;
		color: var(--strong);
		box-shadow: 0 8px 28px rgb(0 0 0 / 0.16);
		opacity: 0;
		visibility: hidden;
		pointer-events: none;
		transform: translate(-6px, -50%);
		transition:
			opacity 120ms ease,
			transform 160ms cubic-bezier(0.2, 1, 0.3, 1),
			visibility 0s 120ms;
	}
	.rail-tip::before {
		/* Bridges the gap to the icon. */
		content: '';
		position: absolute;
		inset: -0.4rem auto -0.4rem -0.8rem;
		width: 0.8rem;
	}
	.rail-tip kbd {
		border: 1px solid var(--line);
		border-radius: 0.3rem;
		background: var(--bg-2);
		padding: 0 0.3rem;
		font-family: inherit;
		font-size: 0.65rem;
		color: var(--muted);
	}
	.rail-link:hover .rail-tip,
	.rail-link:focus-visible .rail-tip {
		opacity: 1;
		visibility: visible;
		pointer-events: auto;
		transform: translate(0, -50%);
		transition-delay: 80ms, 80ms, 80ms;
	}
	@media (prefers-reduced-motion: reduce) {
		.rail-marker,
		.rail-tip,
		.rail-link,
		.rail-brand img {
			transition: none;
		}
	}
</style>
