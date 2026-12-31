<script lang="ts">
	/** All prepared searches of one platform. What is known is typed once in the panel; the
	 *  searches below show the address they would open and light up when they are ready. */
	import { onMount } from 'svelte';
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconExternal from '~icons/lucide/external-link';
	import IconPin from '~icons/lucide/pin';
	import IconSearch from '~icons/lucide/search';
	import IconSliders from '~icons/lucide/sliders-horizontal';
	import IconUnplug from '~icons/lucide/unplug';
	import BottomSheet from '#lib/BottomSheet.svelte';
	import SearchField from '#lib/SearchField.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import BookmarkletCard from '#lib/socmed/BookmarkletCard.svelte';
	import KnownPanel from '#lib/socmed/KnownPanel.svelte';
	import OperatorList from '#lib/socmed/OperatorList.svelte';
	import PageHeader from '#lib/PageHeader.svelte';
	import PageShell from '#lib/PageShell.svelte';
	import PageIcon from '#lib/socmed/PageIcon.svelte';
	import SearchList from '#lib/socmed/SearchList.svelte';
	import SearchLogList from '#lib/socmed/SearchLogList.svelte';
	import { loadMemory, rememberLastPage } from '#lib/socmed/memory.svelte.js';
	import { OPERATORS, operatorsIn } from '#lib/socmed/operators.js';
	import { pinned } from '#lib/socmed/pinned.svelte.js';
	import { allTools, pagePath, searchToolkit } from '#lib/socmed/search.js';
	import { isGone } from '#lib/socmed/state.js';
	import { pageIntro } from '#lib/socmed/wording.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	/** From this many searches on, a filter helps more than it costs. */
	const MANY = 12;

	let filter = $state('');
	let knownOpen = $state(false);
	let narrow = $state(false);
	$effect(() => {
		const media = matchMedia('(max-width: 61.99rem)');
		const update = () => (narrow = media.matches);
		update();
		media.addEventListener('change', update);
		return () => media.removeEventListener('change', update);
	});

	const tools = $derived(allTools([data.page]));
	const working = $derived(tools.filter(({ tool }) => !isGone(tool)));
	const gone = $derived(tools.filter(({ tool }) => isGone(tool)));
	const searches = $derived(working.filter(({ tool }) => !tool.bookmarklet));
	const filtering = $derived(filter.trim().length > 0);

	/** Working tools by section, narrowed by the filter. */
	const matching = $derived(
		filtering ? new Set(searchToolkit([data.page], filter).map((hit) => hit.id)) : null
	);
	const sections = $derived(
		data.page.sections
			.map((section, index) => ({
				title: section.title,
				index,
				hits: working.filter(
					(hit) => hit.sectionIndex === index && (!matching || matching.has(hit.id))
				)
			}))
			.filter((section) => section.hits.length > 0)
	);
	const found = $derived(sections.reduce((sum, section) => sum + section.hits.length, 0));

	/** The search words this page uses, for the overview at its end. */
	const operators = $derived.by(() => {
		const used = new Set(searches.flatMap(({ tool }) => operatorsIn(tool.url ?? '')));
		return OPERATORS.filter((id) => used.has(id));
	});
	const isPinned = $derived(pinned.has(data.page.id));

	onMount(() => {
		loadMemory();
		pinned.ensureLoaded();
	});
	$effect(() => rememberLastPage(data.page.id));

	// A new page starts unfiltered.
	$effect.pre(() => {
		void data.page.id;
		filter = '';
	});
</script>

{#key localeState.value}
	<SeoHead
		title="{data.page.title} · {m.socmedTitle()}"
		description={pageIntro(data.page.id) || m.socmedText()}
		path={pagePath(data.page)}
	/>

	<PageShell>
		<PageHeader
			title={data.page.title}
			lead={pageIntro(data.page.id)}
			back={{ href: '/socmed', label: m.socmedAllPages() }}
		>
			<div class="mt-4 flex items-center gap-3">
				<span class="emblem"><PageIcon page={data.page} class="size-6" /></span>
				<button
					type="button"
					class="pin"
					aria-pressed={isPinned}
					aria-label={isPinned ? m.socmedUnpin() : m.socmedPin()}
					title={isPinned ? m.socmedUnpin() : m.socmedPin()}
					onclick={() => pinned.toggle(data.page.id)}
				>
					<IconPin class="size-5" aria-hidden="true" />
					<span class="text-sm font-bold">{isPinned ? m.socmedUnpin() : m.socmedPin()}</span>
				</button>
			</div>
		</PageHeader>

		<div class={['layout', searches.length > 0 && 'has-panel']}>
			{#if searches.length && !narrow}
				<aside><KnownPanel hits={searches} /></aside>
			{/if}

			<div class="grid min-w-0 content-start gap-6">
				{#if searches.length && narrow}
					<button type="button" class="known-open" onclick={() => (knownOpen = true)}>
						<IconSliders class="size-4" aria-hidden="true" />
						{m.socmedKnown()}
					</button>
				{/if}
				{#if working.length > MANY}
					<SearchField
						bind:value={filter}
						label={m.socmedPageFilter()}
						found={m.toolsCount({ count: found, total: working.length })}
					/>
				{/if}

				{#if data.page.sections.length > 1 && sections.length > 1}
					<nav aria-label={m.socmedSections()}>
						<ul class="jumps" role="list">
							{#each sections as section (section.index)}
								<li>
									<a href="#section-{section.index}">
										{section.title}<span>{section.hits.length}</span>
									</a>
								</li>
							{/each}
						</ul>
					</nav>
				{/if}

				{#each sections as section (section.index)}
					{const scripts = $derived(section.hits.filter((hit) => hit.tool.bookmarklet))}
					<section id="section-{section.index}" aria-labelledby="section-{section.index}-title">
						<h2 id="section-{section.index}-title" class="section-title">
							{sections.length > 1 || data.page.sections.length > 1
								? section.title
								: searches.length
									? m.socmedWorking({ count: section.hits.length })
									: m.socmedToolCount({ count: section.hits.length })}
						</h2>
						{#if section.hits.length > scripts.length}
							<SearchList hits={section.hits.filter((hit) => !hit.tool.bookmarklet)} anchored />
						{/if}
						{#if scripts.length}
							<p class="advice">{m.socmedBookmarkletHint()}</p>
							<ul class="scripts" role="list">
								{#each scripts as hit (hit.id)}<BookmarkletCard {hit} anchored />{/each}
							</ul>
						{/if}
					</section>
				{:else}
					<div class="nothing">
						{#if filtering}
							<IconSearch class="size-6 text-[var(--accent)]" aria-hidden="true" />
							<p>{m.socmedNoResults({ query: filter.trim() })}</p>
							<button type="button" onclick={() => (filter = '')}>
								{m.socmedClearFilter()}
							</button>
						{:else}
							<IconUnplug class="size-6 text-[var(--muted)]" aria-hidden="true" />
							<p>{gone.length ? m.socmedGonePage() : m.socmedPageEmpty()}</p>
							<a href="/socmed">{m.socmedAllPages()}</a>
						{/if}
					</div>
				{/each}

				{#if operators.length > 1 && !filtering}
					<section class="words" aria-labelledby="words-title">
						<h2 id="words-title">{m.socmedWordsDo()}</h2>
						<OperatorList ids={operators} />
					</section>
				{/if}

				{#if gone.length && !filtering}
					<details class="gone" open={working.length === 0 || undefined}>
						<summary>{m.socmedGoneTitle({ count: gone.length })}</summary>
						<p class="advice">{m.socmedGoneText()}</p>
						<SearchList hits={gone} anchored />
					</details>
				{/if}
			</div>
		</div>

		{#if searches.length && narrow}
			<BottomSheet bind:open={knownOpen} title={m.socmedKnown()}>
				{#if knownOpen}<KnownPanel hits={searches} inDialog />{/if}
			</BottomSheet>
		{/if}

		<div class="mt-8"><SearchLogList /></div>

		<nav class="others" aria-labelledby="other-pages-title">
			<h2 id="other-pages-title">{m.socmedOtherPages()}</h2>
			<ul role="list">
				{#each data.others as other (other.id)}
					<li>
						<a href={pagePath(other)}>
							<PageIcon page={other} class="size-4 text-[var(--accent)]" />
							{other.title}
						</a>
					</li>
				{/each}
			</ul>
		</nav>

		<p class="source">
			{m.socmedSourceNote()}
			<a href="https://one-plus.github.io/" target="_blank" rel="noopener noreferrer">
				{m.socmedOpenSource()}
				<IconExternal class="size-3.5" aria-hidden="true" />
			</a>
		</p>
	</PageShell>
{/key}

<style>
	.emblem {
		display: grid;
		width: 3rem;
		height: 3rem;
		flex: none;
		place-items: center;
		border-radius: 1rem;
		background: var(--accent-soft);
		color: var(--accent);
	}
	.pin {
		display: inline-flex;
		min-height: 2.75rem;
		flex: none;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding-inline: 0.9rem;
		color: var(--muted);
		transition:
			color 150ms ease,
			border-color 150ms ease;
	}
	.pin :global(svg) {
		transition: transform 180ms ease;
	}
	.pin:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.pin[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent);
	}
	.pin[aria-pressed='true'] :global(svg) {
		transform: rotate(-30deg);
		fill: currentColor;
	}
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.5rem;
	}
	aside {
		display: none;
	}
	.known-open {
		display: inline-flex;
		justify-self: start;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0 1rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			color 150ms ease;
	}
	.known-open:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.section-title {
		margin-bottom: 0.65rem;
		font-size: 1.1rem;
		font-weight: 800;
		color: var(--strong);
	}
	section[id] {
		scroll-margin-top: calc(var(--site-header) + 1rem);
	}
	.jumps {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.jumps a,
	.others a {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding-inline: 1rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			color 150ms ease;
	}
	.jumps a:hover,
	.others a:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.jumps span {
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.advice {
		margin-bottom: 0.75rem;
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.scripts {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 19rem), 1fr));
		gap: 0.75rem;
	}
	.nothing {
		display: grid;
		justify-items: center;
		gap: 0.75rem;
		border: 1px dashed var(--line);
		border-radius: 1.1rem;
		padding: 2rem 1rem;
		text-align: center;
		font-size: 0.9rem;
		color: var(--muted);
	}
	.nothing > :is(a, button) {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding-inline: 1.1rem;
		font-weight: 700;
		color: var(--strong);
	}
	.nothing > :is(a, button):hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.words {
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		padding: 1.1rem 1.15rem;
	}
	.words h2 {
		margin-bottom: 0.75rem;
		font-size: 1rem;
		font-weight: 800;
		color: var(--strong);
	}
	.gone summary {
		display: flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		font-size: 0.95rem;
		font-weight: 700;
		color: var(--muted);
	}
	.gone summary:hover {
		color: var(--accent);
	}
	.others {
		margin-top: 2.5rem;
		border-top: 1px solid var(--line);
		padding-top: 1.5rem;
	}
	.others h2 {
		font-size: 0.95rem;
		font-weight: 800;
		color: var(--strong);
	}
	.others ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.75rem;
	}
	.source {
		margin-top: 1.5rem;
		font-size: 0.8rem;
		line-height: 1.55;
		color: var(--muted);
	}
	.source a {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		font-weight: 700;
		color: var(--accent);
	}
	.source a:hover {
		text-decoration: underline;
	}
	@media (min-width: 62rem) {
		.has-panel {
			grid-template-columns: 19.5rem minmax(0, 1fr);
			align-items: start;
		}
		aside {
			display: block;
			position: sticky;
			top: calc(var(--site-header) + 1rem);
			max-height: calc(100dvh - var(--site-header) - 2rem);
			overflow-y: auto;
			border-radius: 1.1rem;
			scrollbar-width: thin;
		}
		.known-open {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.pin,
		.pin :global(svg),
		.known-open,
		.jumps a,
		.others a {
			transition: none;
		}
	}
</style>
