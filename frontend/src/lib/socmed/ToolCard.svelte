<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import IconExternal from '~icons/lucide/external-link';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import IconCode from '~icons/lucide/code-2';
	import IconLink from '~icons/lucide/link-2';
	import IconBookmark from '~icons/lucide/bookmark-plus';
	import { copyText } from '#lib/tool/clipboard.js';
	import { buildToolUrl, toolKind } from './search.js';
	import { fieldMemory } from './memory.svelte.js';
	import type { ToolkitTool } from './types.js';

	interface Props {
		tool: ToolkitTool;
		/** Page the tool belongs to; field values are shared within it. */
		pageId: string;
		/** Anchor id so a tool can be linked to directly. */
		anchor?: string;
		/** Context shown above the label, e.g. the page in cross-page search results. */
		context?: string;
		contextHref?: string;
	}
	let { tool, pageId, anchor, context, contextHref }: Props = $props();

	const uid = $props.id();
	let form = $state<HTMLFormElement>();
	let copied = $state<'url' | 'code' | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;

	const kind = $derived(toolKind(tool));
	const kindLabel = $derived(
		kind === 'search'
			? m.socmedTypeSearch()
			: kind === 'bookmarklet'
				? m.socmedTypeBookmarklet()
				: m.socmedTypeLink()
	);
	const label = (placeholder: string) => placeholder.replace(/:$/, '').trim();

	/** Values keyed by field name, read from the page's shared memory. */
	const values = $derived(
		Object.fromEntries(
			(tool.fields ?? []).map((field) => [field.name, fieldMemory.get(pageId, field.placeholder)])
		)
	);

	function flash(what: 'url' | 'code') {
		copied = what;
		clearTimeout(timer);
		timer = setTimeout(() => (copied = null), 1600);
	}

	function open() {
		const url = buildToolUrl(tool, values);
		if (url) window.open(url, '_blank', 'noopener');
	}

	async function copyUrl() {
		if (form && !form.reportValidity()) return;
		const url = kind === 'search' ? buildToolUrl(tool, values) : (tool.url ?? '');
		if (url && (await copyText(url))) flash('url');
	}

	async function copyCode() {
		if (await copyText(tool.bookmarklet ?? '')) flash('code');
	}
</script>

<article
	id={anchor}
	class="flex scroll-mt-24 flex-col rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 shadow-sm transition-all target:border-[var(--accent)] hover:border-[var(--accent)]/40 hover:shadow-md"
	aria-labelledby="{uid}-label"
>
	<div class="flex items-start justify-between gap-2">
		<div class="min-w-0">
			{#if context}
				{#if contextHref}
					<a
						href={contextHref}
						class="text-[0.7rem] font-bold tracking-wide text-[var(--accent)] uppercase hover:underline"
						>{context}</a
					>
				{:else}
					<p class="text-[0.7rem] font-bold tracking-wide text-[var(--accent)] uppercase">
						{context}
					</p>
				{/if}
			{/if}
			<h3 id="{uid}-label" class="text-sm leading-snug font-bold text-[var(--strong)]">
				{tool.label}
			</h3>
		</div>
		<span class="badge shrink-0 border-none bg-[var(--accent-soft)] badge-sm text-[var(--accent)]">
			{kindLabel}
		</span>
	</div>

	{#if kind === 'search'}
		<form
			bind:this={form}
			class="mt-3 flex flex-1 flex-col gap-2"
			onsubmit={(event) => {
				event.preventDefault();
				open();
			}}
		>
			<div class="grid gap-2 {(tool.fields?.length ?? 0) > 1 ? 'sm:grid-cols-2' : ''}">
				{#each tool.fields ?? [] as field (field.name)}
					<label class="flex min-w-0 flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
						{label(field.placeholder)}
						<input
							value={values[field.name]}
							oninput={(event) =>
								fieldMemory.set(pageId, field.placeholder, event.currentTarget.value)}
							required
							autocomplete="off"
							spellcheck="false"
							class="input h-11 w-full min-w-0 rounded-xl border-[var(--line)] bg-[var(--bg-2)] text-sm font-normal text-[var(--ink)]"
						/>
					</label>
				{/each}
			</div>
			<div class="mt-auto flex flex-wrap gap-2 pt-1">
				<button type="submit" class="btn min-h-11 rounded-full btn-primary btn-sm">
					{m.socmedOpenTool()}
					<IconExternal class="size-4" aria-hidden="true" />
					<span class="sr-only">({m.socmedNewTab()})</span>
				</button>
				<button
					type="button"
					class="btn min-h-11 rounded-full btn-outline btn-sm"
					onclick={copyUrl}
				>
					{#if copied === 'url'}
						<IconCheck class="size-4" aria-hidden="true" />{m.socmedCopied()}
					{:else}
						<IconLink class="size-4" aria-hidden="true" />{m.socmedCopyUrl()}
					{/if}
				</button>
			</div>
		</form>
	{:else if kind === 'link'}
		<div class="mt-3 flex flex-wrap gap-2">
			<a
				href={tool.url}
				target="_blank"
				rel="noopener noreferrer"
				class="btn min-h-11 rounded-full btn-primary btn-sm"
			>
				{m.socmedOpenTool()}
				<IconExternal class="size-4" aria-hidden="true" />
				<span class="sr-only">({m.socmedNewTab()})</span>
			</a>
			<button
				type="button"
				class="btn min-h-11 rounded-full btn-outline transition-colors btn-sm"
				class:text-success={copied === 'url'}
				onclick={copyUrl}
			>
				{#if copied === 'url'}
					<IconCheck class="size-4" aria-hidden="true" />{m.socmedCopied()}
				{:else}
					<IconLink class="size-4" aria-hidden="true" />{m.socmedCopyUrl()}
				{/if}
			</button>
		</div>
	{:else}
		<p class="mt-2 text-xs text-[var(--muted)]">{m.socmedBookmarkletHint()}</p>
		<div class="mt-3 flex flex-wrap gap-2">
			<button
				type="button"
				class="btn min-h-11 rounded-full transition-colors btn-primary btn-sm"
				class:btn-success={copied === 'code'}
				onclick={copyCode}
			>
				{#if copied === 'code'}
					<IconCheck class="size-4" aria-hidden="true" />{m.socmedCopied()}
				{:else}
					<IconCopy class="size-4" aria-hidden="true" />{m.socmedCopy()}
				{/if}
			</button>
			<!-- Dragging this link to the bookmarks bar installs the bookmarklet; a click must not run it here. -->
			<a
				href={tool.bookmarklet}
				draggable="true"
				onclick={(event) => event.preventDefault()}
				title={m.socmedDragHint()}
				class="btn min-h-11 cursor-grab rounded-full btn-outline btn-sm"
			>
				<IconBookmark class="size-4" aria-hidden="true" />
				{tool.label}
				<span class="sr-only">— {m.socmedDragHint()}</span>
			</a>
		</div>
		<details class="mt-3 text-sm">
			<summary
				class="inline-flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-[var(--accent)]"
			>
				<IconCode class="size-4" aria-hidden="true" />
				{m.socmedBookmarklet()}
			</summary>
			<pre
				class="mt-2 max-h-48 overflow-auto rounded-xl bg-[var(--bg-2)] p-3 font-mono text-xs whitespace-pre-wrap">{tool.bookmarklet}</pre>
		</details>
	{/if}
	<span class="sr-only" aria-live="polite">{copied ? m.socmedCopied() : ''}</span>
</article>
