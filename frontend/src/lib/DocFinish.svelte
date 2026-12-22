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

<section class={['finish', done && 'is-done']} aria-label={m.docsReadProgress()}>
	<span class="tick" aria-hidden="true">
		{#key done}<IconCheck class="size-5" />{/key}
	</span>
	<div class="min-w-0 flex-1 basis-52">
		<p class="font-extrabold text-[var(--strong)]" role="status">
			{done ? m.docsFinished() : m.docsNotFinished()}
		</p>
		<p class="mt-0.5 text-sm text-[var(--muted)]">
			{m.docsReadCount({ done: read, total: ordered.length })}
		</p>
		<!-- One step per guide, in reading order -->
		<span class="path" aria-hidden="true">
			{#each ordered as doc (doc.slug)}
				<span
					class={[
						'path-bit',
						docProgress.all[doc.slug]?.done && 'is-read',
						doc.slug === slug && 'is-here'
					]}
				></span>
			{/each}
		</span>
	</div>
	<div class="flex w-full flex-wrap gap-2 sm:w-auto">
		<button type="button" class="quiet" onclick={() => docProgress.mark(slug, !done)}>
			{#if done}
				<IconRotate class="size-4" aria-hidden="true" />
				{m.docsMarkUnread()}
			{:else}
				<IconCheck class="size-4" aria-hidden="true" />
				{m.docsMarkRead()}
			{/if}
		</button>
		{#if next}
			<a href={next.href} class="next" title={m.docsNextUnread()}>
				<span class="sr-only">{m.docsNextUnread()}:</span>
				{next.text[lang].name}
				<IconArrowRight class="size-4" aria-hidden="true" />
			</a>
		{:else if done}
			<p class="self-center text-sm font-semibold text-[var(--accent)]">{m.docsAllRead()}</p>
		{/if}
	</div>
</section>

<style>
	.finish {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 1rem;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
		padding: 1.1rem 1.25rem;
		transition:
			border-color 240ms ease,
			background-color 240ms ease;
	}
	.is-done {
		border-color: color-mix(in srgb, var(--accent) 45%, var(--line));
		background: color-mix(in srgb, var(--accent) 7%, var(--card));
	}
	.tick {
		display: grid;
		flex: none;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		border: 2px solid var(--line);
		border-radius: 999px;
		color: var(--line);
		transition:
			background-color 240ms ease,
			border-color 240ms ease,
			color 240ms ease;
	}
	.is-done .tick {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
	.path {
		display: flex;
		max-width: 20rem;
		gap: 3px;
		margin-top: 0.6rem;
	}
	.path-bit {
		height: 0.3rem;
		flex: 1;
		border-radius: 999px;
		background: var(--line);
		transition: background-color 300ms ease;
	}
	.path-bit.is-read {
		background: var(--accent);
	}
	.path-bit.is-here {
		box-shadow: 0 0 0 2px var(--ring);
	}
	.quiet,
	.next {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		border-radius: 999px;
		padding-inline: 1.1rem;
		font-size: 0.875rem;
		font-weight: 700;
		transition:
			border-color 150ms ease,
			color 150ms ease,
			filter 150ms ease;
	}
	.quiet {
		border: 1px solid var(--line);
		color: var(--muted);
	}
	.quiet:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.next {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.next:hover {
		filter: brightness(1.1);
	}
	@media (prefers-reduced-motion: no-preference) {
		.is-done .tick {
			animation: tick-pop 420ms cubic-bezier(0.2, 1.5, 0.3, 1);
		}
		.is-done .tick :global(path) {
			stroke-dasharray: 26;
			animation: tick-draw 420ms 80ms ease-out both;
		}
	}
	@keyframes tick-pop {
		from {
			transform: scale(0.7);
		}
	}
	@keyframes tick-draw {
		from {
			stroke-dashoffset: 26;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
	@media (max-width: 40rem) {
		.quiet,
		.next {
			flex: 1 1 auto;
		}
	}
</style>
