<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import IconExternal from '~icons/lucide/external-link';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import IconCode from '~icons/lucide/code-2';
	import type { ToolkitTool } from '../types.js';

	let { tool }: { tool: ToolkitTool } = $props();
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	let values = $state<Record<string, string>>({});
	let copied = $state(false);

	const kind = $derived(tool.fields?.length ? 'search' : tool.bookmarklet ? 'bookmarklet' : 'link');
	const kindLabel = $derived(
		kind === 'search'
			? s('socmedTypeSearch')
			: kind === 'bookmarklet'
				? s('socmedTypeBookmarklet')
				: s('socmedTypeLink')
	);

	function open() {
		let url = tool.url ?? '';
		for (const field of tool.fields ?? []) {
			url = url.replaceAll(`{${field.name}}`, encodeURIComponent(values[field.name] ?? ''));
		}
		if (url) window.open(url, '_blank', 'noopener');
	}

	async function copy() {
		try {
			await navigator.clipboard.writeText(tool.bookmarklet ?? '');
			copied = true;
		} catch {
			copied = false;
		}
	}
</script>

{#key localeState.value}
	<div
		class="flex flex-col rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 shadow-sm transition-colors hover:border-[var(--accent)]/40"
	>
		<div class="flex items-start justify-between gap-2">
			<strong class="text-sm leading-snug font-bold text-[var(--strong)]">{tool.label}</strong>
			<span
				class="badge shrink-0 border-none bg-[var(--accent-soft)] badge-sm text-[var(--accent)]"
			>
				{kindLabel}
			</span>
		</div>

		{#if kind === 'search'}
			<form
				class="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center"
				onsubmit={(event) => {
					event.preventDefault();
					open();
				}}
			>
				{#each tool.fields ?? [] as field (field.name)}
					<input
						bind:value={values[field.name]}
						placeholder={field.placeholder}
						aria-label={field.placeholder}
						class="input min-w-0 flex-1 rounded-lg border-[var(--line)] bg-[var(--bg-2)] input-sm"
					/>
				{/each}
				<button type="submit" class="btn shrink-0 rounded-full btn-primary btn-sm">
					{s('socmedOpenTool')}
					<IconExternal class="size-4" aria-hidden="true" />
				</button>
			</form>
		{:else if kind === 'link'}
			<a
				href={tool.url}
				target="_blank"
				rel="noopener noreferrer"
				class="btn mt-4 w-fit rounded-full btn-outline btn-sm"
			>
				{s('socmedOpenTool')}
				<IconExternal class="size-4" aria-hidden="true" />
			</a>
		{:else}
			<details class="group mt-3 text-sm">
				<summary
					class="inline-flex cursor-pointer items-center gap-2 font-semibold text-[var(--accent)]"
				>
					<IconCode class="size-4" aria-hidden="true" />
					{s('socmedBookmarklet')}
				</summary>
				<pre
					class="mt-2 max-h-48 overflow-auto rounded-xl bg-[var(--bg-2)] p-3 font-mono text-xs whitespace-pre-wrap">{tool.bookmarklet}</pre>
				<button type="button" class="btn mt-2 rounded-full btn-outline btn-sm" onclick={copy}>
					{#if copied}<IconCheck class="size-4" aria-hidden="true" />{:else}<IconCopy
							class="size-4"
							aria-hidden="true"
						/>{/if}
					{copied ? s('socmedCopied') : s('socmedCopy')}
				</button>
			</details>
		{/if}
	</div>
{/key}
