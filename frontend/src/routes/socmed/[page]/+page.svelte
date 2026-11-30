<script lang="ts">
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import ToolCard from '#lib/apps/socmed/lib/ToolCard.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
</script>

{#key localeState.value}
	<SeoHead
		title="{data.page.title} · {s('socmedTitle')}"
		description={data.page.intro || s('socmedText')}
		path="/socmed/{data.page.id}"
	/>

	<main class="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
		<a
			href="/socmed"
			class="inline-flex items-center gap-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--accent)]"
		>
			<IconArrowLeft class="size-4" aria-hidden="true" />
			{s('socmedTitle')}
		</a>
		<h1
			class="mt-5 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl"
			style="font-family:var(--font-display)"
		>
			{data.page.title}
		</h1>
		{#if data.page.intro}
			<p class="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--muted)]">
				{data.page.intro}
			</p>
		{/if}

		{#each data.page.sections as section (section.title)}
			<section class="mt-8">
				<h2 class="text-lg font-extrabold text-[var(--strong)]">{section.title}</h2>
				<div class="mt-3 grid gap-3 sm:grid-cols-2">
					{#each section.tools as tool, index (tool.label + index)}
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

		<p class="mt-8 text-xs text-[var(--muted)]">{s('socmedSourceNote')}</p>
		<SiteFooter />
	</main>
{/key}
