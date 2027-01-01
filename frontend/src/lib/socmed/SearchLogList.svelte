<script lang="ts">
	/** What was opened in this tab, ready for the research notes. */
	import IconCopy from '~icons/lucide/copy';
	import IconHistory from '~icons/lucide/history';
	import IconTrash from '~icons/lucide/trash-2';
	import { utcText } from '#lib/convert/time.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { copyText, toasts } from '#lib/toast.svelte.js';
	import { searchLog, type LogEntry } from './memory.svelte.js';

	const PREVIEW = 5;
	let all = $state(false);
	const entries = $derived(searchLog.entries);
	const shown = $derived(all ? entries : entries.slice(0, PREVIEW));
	const time = (at: number) =>
		new Date(at).toLocaleTimeString(localeState.value, { hour: '2-digit', minute: '2-digit' });

	/** Oldest first and in UTC: that is how a research log is read later. */
	const asText = (list: LogEntry[]) =>
		list
			.toReversed()
			.map(({ at, context, label, url }) => `${utcText(at)} · ${context} · ${label}\n${url}`)
			.join('\n\n');

	function clear() {
		const before = entries;
		searchLog.set([]);
		toasts.show(m.socmedLogCleared(), {
			action: { label: m.toastUndo(), run: () => searchLog.set(before) }
		});
	}
</script>

{#if entries.length}
	<section
		class="rounded-[1.1rem] border border-line bg-card px-[1.15rem] py-[1.1rem]"
		aria-labelledby="log-title"
	>
		<header class="flex flex-wrap items-start justify-between gap-x-6 gap-y-[0.85rem]">
			<div class="min-w-0">
				<h2
					id="log-title"
					class="flex items-center gap-2 text-[1.05rem] font-extrabold text-strong"
				>
					<IconHistory class="size-5 text-accent" aria-hidden="true" />
					{m.socmedLog()}
					<span class="rounded-full bg-accent-soft px-2 text-[0.75rem] tabular-nums text-accent"
						>{entries.length}</span
					>
				</h2>
				<p class="mt-1 max-w-[38rem] text-[0.85rem] leading-[1.5] text-muted">
					{m.socmedLogText()}
				</p>
			</div>
			<div class="flex flex-wrap gap-2">
				<button
					type="button"
					class="inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-line px-4 text-[0.85rem] font-bold text-strong transition-[border-color,color] duration-150 ease-[ease] hover:border-accent hover:text-accent motion-reduce:transition-none"
					onclick={() => copyText(asText(entries), m.socmedLogCopied(), m.toastCopyFailed())}
				>
					<IconCopy class="size-4" aria-hidden="true" />{m.socmedLogCopy()}
				</button>
				<button
					type="button"
					class="inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-line px-4 text-[0.85rem] font-bold text-strong transition-[border-color,color] duration-150 ease-[ease] hover:border-accent hover:text-accent motion-reduce:transition-none"
					onclick={clear}
				>
					<IconTrash class="size-4" aria-hidden="true" />{m.socmedLogClear()}
				</button>
			</div>
		</header>
		<ol class="mt-3">
			{#each shown as entry (entry.url)}
				<li
					class="grid grid-cols-[3.2rem_minmax(0,1fr)] items-baseline border-t border-line motion-safe:animate-[entry-in_200ms_ease-out]"
				>
					<time
						class="text-[0.8rem] font-bold tabular-nums text-muted"
						datetime={new Date(entry.at).toISOString()}>{time(entry.at)}</time
					>
					<a
						class="group grid min-h-11 content-center py-[0.45rem] text-[0.85rem] text-ink"
						href={entry.url}
						target="_blank"
						rel="noopener noreferrer"
					>
						<strong class="group-hover:text-accent"
							><span lang="en">{entry.label}</span> · {entry.context}</strong
						>
						<span
							class="truncate [font-family:ui-monospace,monospace] text-[0.74rem] text-muted"
							translate="no">{entry.url}</span
						>
					</a>
				</li>
			{/each}
		</ol>
		{#if entries.length > shown.length}
			<button
				type="button"
				class="mt-3 inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-line px-4 text-[0.85rem] font-bold text-strong transition-[border-color,color] duration-150 ease-[ease] hover:border-accent hover:text-accent motion-reduce:transition-none"
				onclick={() => (all = true)}
			>
				{m.socmedShowAll({ count: entries.length })}
			</button>
		{/if}
	</section>
{/if}

<style>
	@keyframes -global-entry-in {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}
</style>
