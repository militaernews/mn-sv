<script lang="ts">
	/** A small script for the bookmarks bar: drag it there or copy its code. */
	import IconBookmark from '~icons/lucide/bookmark-plus';
	import IconCode from '~icons/lucide/code-2';
	import IconCopy from '~icons/lucide/copy';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { copyText } from '#lib/toast.svelte.js';
	import { toolAnchor, toolContext, type ToolHit } from './search.js';
	import { toolState } from './state.js';
	import { stateText } from './wording.js';

	let {
		hit,
		context = false,
		anchored = false
	}: { hit: ToolHit; context?: boolean; anchored?: boolean } = $props();

	const tool = $derived(hit.tool);
	/** "Only shows results when you are signed in to X." */
	const note = $derived(stateText(toolState(tool), localeState.value));
</script>

<li
	id={anchored ? toolAnchor(hit.sectionIndex, hit.toolIndex) : undefined}
	class="flex min-w-0 flex-col rounded-[1.1rem] border border-line bg-card p-4 scroll-mt-[calc(var(--site-header)_+_1rem)] transition-[border-color] duration-150 ease-[ease] hover:border-accent target:border-accent motion-reduce:transition-none"
>
	{#if context}<p class="text-[0.7rem] font-bold text-accent">{toolContext(hit)}</p>{/if}
	<h3 class="text-[0.95rem] font-bold text-strong" lang="en">{tool.label}</h3>
	{#if note}<p class="mt-[0.2rem] text-[0.8rem] leading-[1.45] text-muted">{note}</p>{/if}
	<div class="mt-3 flex flex-wrap gap-2">
		<!-- Dragging this link to the bookmarks bar installs it; a click must not run it here. -->
		<a
			href={tool.bookmarklet}
			draggable="true"
			onclick={(event) => event.preventDefault()}
			title={m.socmedDragHint()}
			class="inline-flex min-w-0 min-h-11 cursor-grab items-center gap-[0.45rem] rounded-full border border-dashed [border-color:color-mix(in_srgb,var(--accent)_60%,var(--line))] px-4 text-[0.85rem] font-bold text-accent transition-[border-color,color] duration-150 ease-[ease] hover:border-accent hover:text-accent active:cursor-grabbing motion-reduce:transition-none [@media(hover:none)]:hidden"
		>
			<IconBookmark class="size-4 shrink-0" aria-hidden="true" />
			<span class="truncate" lang="en">{tool.label}</span>
			<span class="sr-only">({m.socmedDragHint()})</span>
		</a>
		<button
			type="button"
			onclick={() => copyText(tool.bookmarklet ?? '', m.convCopied(), m.toastCopyFailed())}
			class="inline-flex min-w-0 min-h-11 items-center gap-[0.45rem] rounded-full border border-line px-4 text-[0.85rem] font-bold text-strong transition-[border-color,color] duration-150 ease-[ease] hover:border-accent hover:text-accent motion-reduce:transition-none"
		>
			<IconCopy class="size-4" aria-hidden="true" />{m.socmedCopy()}
		</button>
	</div>
	<details class="mt-[0.35rem]">
		<summary
			class="inline-flex min-h-11 cursor-pointer items-center gap-[0.45rem] text-[0.8rem] font-bold text-muted hover:text-accent"
		>
			<IconCode class="size-4" aria-hidden="true" />{m.socmedBookmarklet()}
		</summary>
		<pre
			class="max-h-48 overflow-auto rounded-xl bg-code p-3 [font-family:ui-monospace,monospace] text-[0.72rem] [overflow-wrap:anywhere] whitespace-pre-wrap text-ink"
			translate="no">{tool.bookmarklet}</pre>
	</details>
</li>
