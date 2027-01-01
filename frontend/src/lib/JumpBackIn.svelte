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
	<section
		aria-labelledby="back-title"
		class="pb-10"
		transition:slide={{ duration: calm() ? 0 : 240 }}
	>
		<div class="flex items-center justify-between gap-4">
			<h2 id="back-title" class="text-[1.05rem] font-extrabold tracking-[-0.01em] text-strong">
				{m.homeBackTitle()}
			</h2>
			<button
				type="button"
				class="min-h-11 rounded-[0.6rem] px-3 text-[0.85rem] font-semibold text-muted hover:text-accent"
				onclick={() => trail.clear()}>{m.cmdClearRecent()}</button
			>
		</div>
		<ul
			class="mx-[-1rem] flex snap-x snap-proximity gap-[0.6rem] overflow-x-auto px-4 pt-[0.15rem] pb-[0.35rem] [scroll-padding-inline:1rem] [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] lg:px-0"
		>
			{#each cards as card (card.href)}
				{const Icon = $derived(card.icon)}
				<li class="shrink-0 grow-0 basis-[min(15rem,70vw)] snap-start">
					<a
						href={card.href}
						class="flex h-full min-h-[3.75rem] items-center gap-3 rounded-2xl border border-line bg-card px-[0.9rem] py-[0.6rem] transition-[border-color,transform] duration-150 ease-[ease] hover:border-accent hover:[transform:translateY(-2px)] focus-visible:border-accent focus-visible:[transform:translateY(-2px)] motion-reduce:transition-none motion-reduce:hover:[transform:none] motion-reduce:focus-visible:[transform:none]"
					>
						<Icon class="size-5 shrink-0 text-accent" aria-hidden="true" />
						<span class="min-w-0">
							<strong class="block truncate text-[0.92rem] font-bold text-strong"
								>{card.title}</strong
							>
							{#if card.section}<small class="block text-[0.78rem] text-muted">{card.section}</small
								>{/if}
						</span>
					</a>
				</li>
			{/each}
		</ul>
	</section>
{/if}
