<script lang="ts">
	/** The end of a guide: tick it off, see how many are read and what comes next. */
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconCheck from '~icons/lucide/check';
	import IconRotate from '~icons/lucide/rotate-ccw';
	import { docProgress } from './docProgress.svelte.js';
	import { nextUnread } from './docReading.js';
	import type { DocMeta } from './docsMeta.js';
	import { m } from './paraglide/messages.js';
	import type { Lang } from './projects.js';

	let { slug, ordered, lang }: { slug: string; ordered: DocMeta[]; lang: Lang } = $props();

	const done = $derived(Boolean(docProgress.all[slug]?.done));
	const read = $derived(ordered.filter((doc) => docProgress.all[doc.slug]?.done).length);
	const next = $derived(nextUnread(ordered, docProgress.all, slug));
</script>

<section
	class={[
		'flex flex-wrap items-center gap-4 rounded-[1.25rem] border px-5 py-[1.1rem] transition-[border-color,background-color] duration-[240ms]',
		done
			? 'border-[color-mix(in_srgb,var(--accent)_45%,var(--line))] bg-[color-mix(in_srgb,var(--accent)_7%,var(--card))]'
			: 'border-line bg-card'
	]}
	aria-label={m.docsReadProgress()}
>
	<span
		class={[
			'grid size-11 flex-none place-items-center rounded-full border-2 transition-[background-color,border-color,color] duration-[240ms]',
			done
				? 'border-accent bg-accent text-accent-ink motion-safe:animate-[tick-pop_420ms_cubic-bezier(0.2,1.5,0.3,1)]'
				: 'border-line text-line'
		]}
		aria-hidden="true"
	>
		{#key done}<IconCheck
				class={[
					'size-5',
					done &&
						'motion-safe:[&_path]:[stroke-dasharray:26] motion-safe:[&_path]:animate-[tick-draw_420ms_80ms_ease-out_both]'
				]}
			/>{/key}
	</span>
	<div class="min-w-0 flex-1 basis-52">
		<p class="font-extrabold text-strong" role="status">
			{done ? m.docsFinished() : m.docsNotFinished()}
		</p>
		<p class="mt-0.5 text-sm text-muted">
			{m.docsReadCount({ done: read, total: ordered.length })}
		</p>
		<!-- One step per guide, in reading order -->
		<span class="mt-[0.6rem] flex max-w-[20rem] gap-[3px]" aria-hidden="true">
			{#each ordered as doc (doc.slug)}
				<span
					class={[
						'h-[0.3rem] flex-1 rounded-full transition-colors duration-300',
						docProgress.all[doc.slug]?.done ? 'bg-accent' : 'bg-line',
						doc.slug === slug && 'shadow-[0_0_0_2px_var(--ring)]'
					]}
				></span>
			{/each}
		</span>
	</div>
	<div class="flex w-full flex-wrap gap-2 sm:w-auto">
		<button
			type="button"
			class="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line px-[1.1rem] text-sm font-bold text-muted transition-[border-color,color,filter] duration-150 hover:border-accent hover:text-accent max-[40rem]:flex-auto"
			onclick={() => docProgress.mark(slug, !done)}
		>
			{#if done}
				<IconRotate class="size-4" aria-hidden="true" />
				{m.docsMarkUnread()}
			{:else}
				<IconCheck class="size-4" aria-hidden="true" />
				{m.docsMarkRead()}
			{/if}
		</button>
		{#if next}
			<a
				href={next.href}
				class="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-accent px-[1.1rem] text-sm font-bold text-accent-ink transition-[border-color,color,filter] duration-150 hover:brightness-110 max-[40rem]:flex-auto"
				title={m.docsNextUnread()}
			>
				<span class="sr-only">{m.docsNextUnread()}:</span>
				{next.text[lang].name}
				<IconArrowRight class="size-4" aria-hidden="true" />
			</a>
		{:else if done}
			<p class="self-center text-sm font-semibold text-accent">{m.docsAllRead()}</p>
		{/if}
	</div>
</section>

<style>
	@keyframes -global-tick-pop {
		from {
			transform: scale(0.7);
		}
	}
	@keyframes -global-tick-draw {
		from {
			stroke-dashoffset: 26;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
</style>
