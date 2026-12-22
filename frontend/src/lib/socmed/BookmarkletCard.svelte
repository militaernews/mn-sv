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

<li id={anchored ? toolAnchor(hit.sectionIndex, hit.toolIndex) : undefined}>
	{#if context}<p class="context">{toolContext(hit)}</p>{/if}
	<h3 lang="en">{tool.label}</h3>
	{#if note}<p class="note">{note}</p>{/if}
	<div class="actions">
		<!-- Dragging this link to the bookmarks bar installs it; a click must not run it here. -->
		<a
			href={tool.bookmarklet}
			draggable="true"
			onclick={(event) => event.preventDefault()}
			title={m.socmedDragHint()}
		>
			<IconBookmark class="size-4 shrink-0" aria-hidden="true" />
			<span class="truncate" lang="en">{tool.label}</span>
			<span class="sr-only">({m.socmedDragHint()})</span>
		</a>
		<button
			type="button"
			onclick={() => copyText(tool.bookmarklet ?? '', m.convCopied(), m.toastCopyFailed())}
		>
			<IconCopy class="size-4" aria-hidden="true" />{m.socmedCopy()}
		</button>
	</div>
	<details>
		<summary>
			<IconCode class="size-4" aria-hidden="true" />{m.socmedBookmarklet()}
		</summary>
		<pre translate="no">{tool.bookmarklet}</pre>
	</details>
</li>

<style>
	li {
		display: flex;
		min-width: 0;
		flex-direction: column;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		padding: 1rem;
		scroll-margin-top: calc(var(--site-header) + 1rem);
		transition: border-color 150ms ease;
	}
	li:hover,
	li:target {
		border-color: var(--accent);
	}
	.context {
		font-size: 0.7rem;
		font-weight: 700;
		color: var(--accent);
	}
	h3 {
		font-size: 0.95rem;
		font-weight: 700;
		color: var(--strong);
	}
	.note {
		margin-top: 0.2rem;
		font-size: 0.8rem;
		line-height: 1.45;
		color: var(--muted);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.75rem;
	}
	.actions > * {
		display: inline-flex;
		min-width: 0;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding-inline: 1rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			color 150ms ease;
	}
	.actions > *:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.actions a {
		cursor: grab;
		border-style: dashed;
		border-color: color-mix(in srgb, var(--accent) 60%, var(--line));
		color: var(--accent);
	}
	.actions a:active {
		cursor: grabbing;
	}
	/* Nothing can be dragged to a bookmarks bar on a touch screen. */
	@media (hover: none) {
		.actions a {
			display: none;
		}
	}
	details {
		margin-top: 0.35rem;
	}
	summary {
		display: inline-flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		gap: 0.45rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
	}
	summary:hover {
		color: var(--accent);
	}
	pre {
		max-height: 12rem;
		overflow: auto;
		border-radius: 0.75rem;
		background: var(--code, var(--bg-2));
		padding: 0.75rem;
		font-family: ui-monospace, monospace;
		font-size: 0.72rem;
		overflow-wrap: anywhere;
		white-space: pre-wrap;
		color: var(--ink);
	}
	@media (prefers-reduced-motion: reduce) {
		li,
		.actions > * {
			transition: none;
		}
	}
</style>
