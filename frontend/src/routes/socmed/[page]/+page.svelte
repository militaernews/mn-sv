<script lang="ts">
	import { onMount } from 'svelte';
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconExternal from '~icons/lucide/external-link';
	import IconFilter from '~icons/lucide/filter';
	import IconEraser from '~icons/lucide/eraser';
	import IconInfo from '~icons/lucide/info';
	import IconX from '~icons/lucide/x';
	import SeoHead from '#lib/SeoHead.svelte';
	import ToolCard from '#lib/socmed/ToolCard.svelte';
	import PageIcon from '#lib/socmed/PageIcon.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { pagePath, queryWords, toolAnchor, toolMatches } from '#lib/socmed/search.js';
	import { fieldMemory, rememberLastPage } from '#lib/socmed/memory.svelte.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let filter = $state('');

	const total = $derived(
		data.page.sections.reduce((sum, section) => sum + section.tools.length, 0)
	);

	/** Sections with their tools narrowed by the filter; indices stay stable for anchors. */
	const sections = $derived.by(() => {
		const words = queryWords(filter);
		return data.page.sections
			.map((section, sectionIndex) => ({
				title: section.title,
				sectionIndex,
				tools: section.tools
					.map((tool, toolIndex) => ({ tool, toolIndex }))
					.filter(({ tool }) =>
						toolMatches(
							words,
							[tool.label, section.title, ...(tool.fields ?? []).map((field) => field.placeholder)]
								.join(' ')
								.toLowerCase()
						)
					)
			}))
			.filter((section) => section.tools.length > 0);
	});
	const shown = $derived(sections.reduce((sum, section) => sum + section.tools.length, 0));
	const remembered = $derived(fieldMemory.has(data.page.id));

	onMount(() => fieldMemory.load());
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
		description={data.page.intro || m.socmedText()}
		path={pagePath(data.page)}
	/>

	<main class="mx-auto w-full max-w-5xl min-w-0 px-4 pt-9 pb-16 sm:px-6">
		<a class="s-back" href="/socmed">
			<IconArrowLeft class="size-4" aria-hidden="true" />
			{m.socmedAllPages()}
		</a>

		<header class="mt-3 flex flex-wrap items-end justify-between gap-3">
			<div class="min-w-0">
				<h1 class="text-2xl font-extrabold tracking-tight text-[var(--strong)] sm:text-3xl">
					{data.page.title}
				</h1>
				<p class="mt-1 text-sm text-[var(--muted)] tabular-nums">
					{m.socmedToolCount({ count: total })}
				</p>
			</div>
		</header>

		{#if data.page.intro}
			<details class="mt-4 rounded-2xl border border-[var(--line)] bg-[var(--card)] px-5 py-1">
				<summary
					class="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-[var(--accent)]"
				>
					<IconInfo class="size-4" aria-hidden="true" />
					{m.socmedTips()}
				</summary>
				<p class="pb-4 text-sm leading-relaxed text-[var(--muted)]" lang="en">
					{data.page.intro}
				</p>
			</details>
		{/if}

		{#if total > 0}
			<div
				class="mt-4 flex flex-col gap-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-3 sm:flex-row sm:items-center"
			>
				<div class="relative flex-1">
					<IconFilter
						class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[var(--muted)]"
						aria-hidden="true"
					/>
					<label class="sr-only" for="page-filter">{m.socmedPageFilter()}</label>
					<input
						id="page-filter"
						bind:value={filter}
						type="search"
						autocomplete="off"
						placeholder={m.socmedPageFilter()}
						class="input h-11 w-full rounded-full border-[var(--line)] bg-[var(--bg-2)] pl-10"
					/>
				</div>
				<button
					type="button"
					class="btn btn-outline btn-sm min-h-11 rounded-full"
					disabled={!remembered}
					onclick={() => fieldMemory.clear(data.page.id)}
				>
					<IconEraser class="size-4" aria-hidden="true" />
					{m.socmedClearFields()}
				</button>
			</div>
			<p class="mt-2 px-1 text-xs text-[var(--muted)]">{m.socmedFieldsNote()}</p>

			{#if data.page.sections.length > 1}
				<nav
					class="-mx-4 mt-4 overflow-x-auto px-4 sm:mx-0 sm:px-0"
					aria-label={m.socmedSections()}
				>
					<ul class="flex w-max gap-2 sm:w-auto sm:flex-wrap">
						{#each sections as section (section.sectionIndex)}
							<li>
								<a href="#section-{section.sectionIndex}" class="s-section-chip">
									{section.title}
									<span class="text-xs opacity-70 tabular-nums">{section.tools.length}</span>
								</a>
							</li>
						{/each}
					</ul>
				</nav>
			{/if}
		{/if}

		<p class="sr-only" aria-live="polite">
			{filter.trim() ? m.socmedResults({ count: shown }) : ''}
		</p>

		{#each sections as section (section.sectionIndex)}
			<section
				id="section-{section.sectionIndex}"
				class="mt-7 scroll-mt-20"
				aria-labelledby="section-{section.sectionIndex}-title"
			>
				<div class="flex items-baseline justify-between gap-3">
					<h2
						id="section-{section.sectionIndex}-title"
						class="text-lg font-extrabold text-[var(--strong)]"
					>
						{section.title}
					</h2>
					<span class="text-xs text-[var(--muted)] tabular-nums">
						{m.socmedToolCount({ count: section.tools.length })}
					</span>
				</div>
				<div class="mt-3 grid gap-3 md:grid-cols-2">
					{#each section.tools as { tool, toolIndex } (toolIndex)}
						<ToolCard
							{tool}
							pageId={data.page.id}
							anchor={toolAnchor(section.sectionIndex, toolIndex)}
						/>
					{/each}
				</div>
			</section>
		{:else}
			<div
				class="mt-6 rounded-2xl border border-dashed border-[var(--line)] bg-[var(--card)] p-6 text-sm text-[var(--muted)]"
			>
				{#if total > 0}
					<p>{m.socmedNoResults({ query: filter.trim() })}</p>
					<button
						type="button"
						class="btn btn-outline btn-sm mt-3 min-h-11 rounded-full"
						onclick={() => (filter = '')}
					>
						<IconX class="size-4" aria-hidden="true" />
						{m.socmedClearFilter()}
					</button>
				{:else}
					<p>{m.socmedPageEmpty()}</p>
					<a href="/socmed" class="btn btn-outline btn-sm mt-3 min-h-11 rounded-full">
						{m.socmedAllPages()}
					</a>
				{/if}
			</div>
		{/each}

		<nav class="mt-10 border-t border-[var(--line)] pt-6" aria-labelledby="other-pages-title">
			<h2
				id="other-pages-title"
				class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase"
			>
				{m.socmedOtherPages()}
			</h2>
			<ul class="mt-3 flex flex-wrap gap-2">
				{#each data.others as other (other.id)}
					<li>
						<a href={pagePath(other)} class="s-other">
							<PageIcon page={other} class="size-4 text-[var(--accent)]" />
							{other.title}
						</a>
					</li>
				{/each}
			</ul>
		</nav>

		<p class="mt-8 border-t border-[var(--line)] pt-6 text-xs text-[var(--muted)]">
			{m.socmedSourceNote()}
			<a
				href="https://one-plus.github.io/"
				target="_blank"
				rel="noopener noreferrer"
				class="inline-flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline"
			>
				{m.socmedOpenSource()}
				<IconExternal class="size-3.5" aria-hidden="true" />
			</a>
		</p>
	</main>
{/key}

<style>
	.s-back {
		display: inline-flex;
		min-height: 2.5rem;
		align-items: center;
		gap: 0.375rem;
		border-radius: 999px;
		padding: 0 0.75rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--muted);
		transition: color 150ms ease;
	}
	.s-back:hover {
		color: var(--accent);
	}
	.s-section-chip {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.375rem;
		white-space: nowrap;
		border-radius: 999px;
		border: 1px solid var(--line);
		padding: 0 1rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--muted);
		transition:
			border-color 150ms ease,
			color 150ms ease;
	}
	.s-section-chip:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.s-other {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		padding: 0 1rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--ink);
		transition:
			border-color 150ms ease,
			color 150ms ease;
	}
	.s-other:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
</style>
