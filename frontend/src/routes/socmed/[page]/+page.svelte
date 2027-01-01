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
				<span
					class="grid size-12 flex-none place-items-center rounded-2xl bg-accent-soft text-accent"
					><PageIcon page={data.page} class="size-6" /></span
				>
				<button
					type="button"
					class={[
						'inline-flex min-h-11 flex-none items-center justify-center gap-[0.45rem] rounded-full border px-[0.9rem] transition-[color,border-color] duration-150 ease-[ease] hover:border-accent hover:text-accent motion-reduce:transition-none',
						isPinned ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted'
					]}
					aria-pressed={isPinned}
					aria-label={isPinned ? m.socmedUnpin() : m.socmedPin()}
					title={isPinned ? m.socmedUnpin() : m.socmedPin()}
					onclick={() => pinned.toggle(data.page.id)}
				>
					<IconPin
						class={[
							'size-5 transition-[rotate] duration-[180ms] ease-[ease] motion-reduce:transition-none',
							isPinned && 'rotate-[-30deg] fill-current'
						]}
						aria-hidden="true"
					/>
					<span class="text-sm font-bold">{isPinned ? m.socmedUnpin() : m.socmedPin()}</span>
				</button>
			</div>
		</PageHeader>

		<div
			class={[
				'grid grid-cols-[minmax(0,1fr)] gap-6',
				searches.length > 0 &&
					'min-[62rem]:grid-cols-[19.5rem_minmax(0,1fr)] min-[62rem]:items-start'
			]}
		>
			{#if searches.length && !narrow}
				<aside
					class="hidden min-[62rem]:sticky min-[62rem]:top-[calc(var(--site-header)_+_1rem)] min-[62rem]:block min-[62rem]:max-h-[calc(100dvh_-_var(--site-header)_-_2rem)] min-[62rem]:overflow-y-auto min-[62rem]:rounded-[1.1rem] min-[62rem]:[scrollbar-width:thin]"
				>
					<KnownPanel hits={searches} />
				</aside>
			{/if}

			<div class="grid min-w-0 content-start gap-6">
				{#if searches.length && narrow}
					<button
						type="button"
						class="inline-flex min-h-11 items-center justify-self-start gap-2 rounded-full border border-line bg-card px-4 text-sm font-bold text-strong transition-[border-color,color] duration-150 ease-[ease] hover:border-accent hover:text-accent motion-reduce:transition-none min-[62rem]:hidden"
						onclick={() => (knownOpen = true)}
					>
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
						<ul class="flex flex-wrap gap-2" role="list">
							{#each sections as section (section.index)}
								<li>
									<a
										href="#section-{section.index}"
										class="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-card px-4 text-sm font-bold text-strong transition-[border-color,color] duration-150 ease-[ease] hover:border-accent hover:text-accent motion-reduce:transition-none"
									>
										{section.title}<span class="text-xs tabular-nums text-muted"
											>{section.hits.length}</span
										>
									</a>
								</li>
							{/each}
						</ul>
					</nav>
				{/if}

				{#each sections as section (section.index)}
					{const scripts = $derived(section.hits.filter((hit) => hit.tool.bookmarklet))}
					<section
						id="section-{section.index}"
						aria-labelledby="section-{section.index}-title"
						class="scroll-mt-[calc(var(--site-header)_+_1rem)]"
					>
						<h2
							id="section-{section.index}-title"
							class="mb-[0.65rem] text-[1.1rem] font-extrabold text-strong"
						>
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
							<p class="mb-3 text-sm leading-normal text-muted">{m.socmedBookmarkletHint()}</p>
							<ul
								class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] gap-3"
								role="list"
							>
								{#each scripts as hit (hit.id)}<BookmarkletCard {hit} anchored />{/each}
							</ul>
						{/if}
					</section>
				{:else}
					<div
						class="grid justify-items-center gap-3 rounded-[1.1rem] border border-dashed border-line px-4 py-8 text-center text-[0.9rem] text-muted"
					>
						{#if filtering}
							<IconSearch class="size-6 text-accent" aria-hidden="true" />
							<p>{m.socmedNoResults({ query: filter.trim() })}</p>
							<button
								type="button"
								class="inline-flex min-h-11 items-center rounded-full border border-line px-[1.1rem] font-bold text-strong hover:border-accent hover:text-accent"
								onclick={() => (filter = '')}
							>
								{m.socmedClearFilter()}
							</button>
						{:else}
							<IconUnplug class="size-6 text-muted" aria-hidden="true" />
							<p>{gone.length ? m.socmedGonePage() : m.socmedPageEmpty()}</p>
							<a
								href="/socmed"
								class="inline-flex min-h-11 items-center rounded-full border border-line px-[1.1rem] font-bold text-strong hover:border-accent hover:text-accent"
								>{m.socmedAllPages()}</a
							>
						{/if}
					</div>
				{/each}

				{#if operators.length > 1 && !filtering}
					<section
						class="rounded-[1.1rem] border border-line bg-card px-[1.15rem] py-[1.1rem]"
						aria-labelledby="words-title"
					>
						<h2 id="words-title" class="mb-3 text-base font-extrabold text-strong">
							{m.socmedWordsDo()}
						</h2>
						<OperatorList ids={operators} />
					</section>
				{/if}

				{#if gone.length && !filtering}
					<details open={working.length === 0 || undefined}>
						<summary
							class="flex min-h-11 cursor-pointer items-center text-[0.95rem] font-bold text-muted hover:text-accent"
							>{m.socmedGoneTitle({ count: gone.length })}</summary
						>
						<p class="mb-3 text-sm leading-normal text-muted">{m.socmedGoneText()}</p>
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

		<nav class="mt-10 border-t border-line pt-6" aria-labelledby="other-pages-title">
			<h2 id="other-pages-title" class="text-[0.95rem] font-extrabold text-strong">
				{m.socmedOtherPages()}
			</h2>
			<ul class="mt-3 flex flex-wrap gap-2" role="list">
				{#each data.others as other (other.id)}
					<li>
						<a
							href={pagePath(other)}
							class="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-card px-4 text-sm font-bold text-strong transition-[border-color,color] duration-150 ease-[ease] hover:border-accent hover:text-accent motion-reduce:transition-none"
						>
							<PageIcon page={other} class="size-4 text-accent" />
							{other.title}
						</a>
					</li>
				{/each}
			</ul>
		</nav>

		<p class="mt-6 text-[0.8rem] leading-[1.55] text-muted">
			{m.socmedSourceNote()}
			<a
				href="https://one-plus.github.io/"
				target="_blank"
				rel="noopener noreferrer"
				class="inline-flex items-center gap-1 font-bold text-accent hover:underline"
			>
				{m.socmedOpenSource()}
				<IconExternal class="size-3.5" aria-hidden="true" />
			</a>
		</p>
	</PageShell>
{/key}
