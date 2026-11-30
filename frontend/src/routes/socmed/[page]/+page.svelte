<script lang="ts">
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconExternal from '~icons/lucide/external-link';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import ToolCard from '#lib/apps/socmed/lib/ToolCard.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	const total = $derived(
		data.page.sections.reduce((sum, section) => sum + section.tools.length, 0)
	);
</script>

{#key localeState.value}
	<SeoHead
		title="{data.page.title} · {s('socmedTitle')}"
		description={data.page.intro || s('socmedText')}
		path="/socmed/{data.page.id}"
	/>

	<main class="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
		<a
			href="/socmed"
			class="inline-flex items-center gap-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--accent)]"
		>
			<IconArrowLeft class="size-4" aria-hidden="true" />
			{s('socmedTitle')}
		</a>

		<section
			class="about-rise mt-5 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm"
		>
			<div class="flex flex-wrap items-start justify-between gap-4">
				<div>
					<h1 class="text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
						{data.page.title}
					</h1>
					{#if data.page.intro}
						<p class="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--muted)]">
							{data.page.intro}
						</p>
					{/if}
				</div>
				<span class="badge border-none bg-[var(--accent-soft)] text-[var(--accent)]">
					{total}
					{s('socmedToolsLabel')}
				</span>
			</div>
			{#if data.page.sections.length > 1}
				<nav
					class="mt-5 flex flex-wrap gap-2 border-t border-[var(--line)] pt-4"
					aria-label={s('socmedSections')}
				>
					{#each data.page.sections as section, index (section.title)}
						<a
							href="#section-{index}"
							class="rounded-full border border-[var(--line)] px-3 py-1.5 text-xs font-semibold text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
						>
							{section.title}
						</a>
					{/each}
				</nav>
			{/if}
		</section>

		{#each data.page.sections as section, index (section.title)}
			<section
				id="section-{index}"
				class="about-rise mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-sm sm:p-6"
			>
				<div class="flex items-center justify-between gap-3">
					<h2 class="text-lg font-extrabold text-[var(--strong)]">{section.title}</h2>
					<span class="text-xs text-[var(--muted)]">
						{section.tools.length}
						{s('socmedToolsLabel')}
					</span>
				</div>
				<div class="mt-4 grid gap-3 lg:grid-cols-2">
					{#each section.tools as tool, toolIndex (tool.label + toolIndex)}
						<ToolCard {tool} />
					{/each}
				</div>
			</section>
		{:else}
			<p
				class="mt-6 rounded-2xl border border-dashed border-[var(--line)] p-6 text-sm text-[var(--muted)]"
			>
				{s('socmedToolsText')}
			</p>
		{/each}

		<p class="mt-8 border-t border-[var(--line)] pt-6 text-xs text-[var(--muted)]">
			{s('socmedSourceNote')}
			<a
				href="https://one-plus.github.io/"
				target="_blank"
				rel="noopener noreferrer"
				class="inline-flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline"
			>
				{s('socmedOpenSource')}
				<IconExternal class="size-3.5" aria-hidden="true" />
			</a>
		</p>
		<SiteFooter />
	</main>
{/key}
