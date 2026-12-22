<script lang="ts">
	/** The pages this browser opened last, so a visit can go on where the last one ended.
	 *  Nothing is shown (and nothing takes up space) before there is something to go back to. */
	import { slide } from 'svelte/transition';
	import IconClock from '~icons/lucide/clock';
	import { m } from './paraglide/messages.js';
	import { isUnder, SITE_PAGES } from './sitePages.js';
	import { trail } from './trail.svelte.js';

	let { limit = 6 }: { limit?: number } = $props();

	$effect(() => trail.ensureLoaded());

	/** The section a page belongs to: the longest address above it. */
	const sections = SITE_PAGES.toSorted((a, b) => b.href.length - a.href.length);
	const cards = $derived(
		trail.entries.slice(0, limit).map((entry) => {
			const path = entry.href.split(/[?#]/)[0];
			const section = sections.find((page) => page.href !== '/' && isUnder(path, page.href));
			const name = section?.label();
			// "Viz · Docs" already says the section, which has its own line here.
			const title = entry.title.endsWith(` · ${name}`)
				? entry.title.slice(0, -(name?.length ?? 0) - 3)
				: entry.title;
			return {
				href: entry.href,
				title,
				icon: section?.icon ?? IconClock,
				section: section && section.href !== path ? name : undefined
			};
		})
	);

	const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
</script>

{#if cards.length}
	<section aria-labelledby="back-title" transition:slide={{ duration: calm() ? 0 : 240 }}>
		<div class="head">
			<h2 id="back-title">{m.homeBackTitle()}</h2>
			<button type="button" onclick={() => trail.clear()}>{m.cmdClearRecent()}</button>
		</div>
		<ul>
			{#each cards as card (card.href)}
				{const Icon = $derived(card.icon)}
				<li>
					<a href={card.href}>
						<Icon class="size-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
						<span class="min-w-0">
							<strong>{card.title}</strong>
							{#if card.section}<small>{card.section}</small>{/if}
						</span>
					</a>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	section {
		padding-bottom: 2.5rem;
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
	h2 {
		font-size: 1.05rem;
		font-weight: 800;
		letter-spacing: -0.01em;
		color: var(--strong);
	}
	.head button {
		min-height: 2.75rem;
		border-radius: 0.6rem;
		padding-inline: 0.75rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--muted);
	}
	.head button:hover {
		color: var(--accent);
	}
	/* One row that scrolls sideways; the last card peeks out where there are more. */
	ul {
		display: flex;
		gap: 0.6rem;
		overflow-x: auto;
		margin-inline: -1rem;
		padding: 0.15rem 1rem 0.35rem;
		scroll-snap-type: x proximity;
		scroll-padding-inline: 1rem;
		scrollbar-width: none;
	}
	li {
		flex: 0 0 min(15rem, 70vw);
		scroll-snap-align: start;
	}
	a {
		display: flex;
		height: 100%;
		min-height: 3.75rem;
		align-items: center;
		gap: 0.75rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.6rem 0.9rem;
		transition:
			border-color 150ms ease,
			transform 150ms ease;
	}
	a:hover,
	a:focus-visible {
		border-color: var(--accent);
		transform: translateY(-2px);
	}
	strong {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.92rem;
		font-weight: 700;
		color: var(--strong);
	}
	small {
		display: block;
		font-size: 0.78rem;
		color: var(--muted);
	}
	@media (width >= 64rem) {
		ul {
			display: grid;
			grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
			margin-inline: 0;
			padding-inline: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		a {
			transition: none;
		}
		a:hover {
			transform: none;
		}
	}
</style>
