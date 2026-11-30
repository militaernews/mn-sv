<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import IconExternal from '~icons/lucide/external-link';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import type { ToolkitTool } from '../types.js';

	let { tool }: { tool: ToolkitTool } = $props();
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	let values = $state<Record<string, string>>({});
	let copied = $state(false);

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
	<div class="rounded-xl border border-[var(--line)] bg-[var(--card)] p-3">
		<strong class="block text-sm font-semibold text-[var(--strong)]">{tool.label}</strong>

		{#if tool.fields?.length}
			<div class="mt-3 flex flex-wrap items-center gap-2">
				{#each tool.fields as field (field.name)}
					<input
						bind:value={values[field.name]}
						placeholder={field.placeholder}
						aria-label={field.placeholder}
						class="input min-w-28 flex-1 rounded-lg border-[var(--line)] bg-[var(--bg-2)] input-sm"
					/>
				{/each}
				<button type="button" class="btn rounded-full btn-primary btn-sm" onclick={open}>
					{s('socmedOpenTool')}
					<IconExternal class="size-4" aria-hidden="true" />
				</button>
			</div>
		{:else if tool.url}
			<a
				href={tool.url}
				target="_blank"
				rel="noopener noreferrer"
				class="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-[var(--accent)] hover:underline"
			>
				{s('socmedOpenTool')}
				<IconExternal class="size-4" aria-hidden="true" />
			</a>
		{:else if tool.bookmarklet}
			<details class="mt-2 text-sm">
				<summary class="cursor-pointer text-[var(--accent)]">{s('socmedBookmarklet')}</summary>
				<pre
					class="mt-2 max-h-48 overflow-auto rounded-lg bg-[var(--bg-2)] p-3 text-xs whitespace-pre-wrap">{tool.bookmarklet}</pre>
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
