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
	<section class="log" aria-labelledby="log-title">
		<header>
			<div class="min-w-0">
				<h2 id="log-title">
					<IconHistory class="size-5 text-[var(--accent)]" aria-hidden="true" />
					{m.socmedLog()}
					<span class="count">{entries.length}</span>
				</h2>
				<p>{m.socmedLogText()}</p>
			</div>
			<div class="actions">
				<button
					type="button"
					onclick={() => copyText(asText(entries), m.socmedLogCopied(), m.toastCopyFailed())}
				>
					<IconCopy class="size-4" aria-hidden="true" />{m.socmedLogCopy()}
				</button>
				<button type="button" onclick={clear}>
					<IconTrash class="size-4" aria-hidden="true" />{m.socmedLogClear()}
				</button>
			</div>
		</header>
		<ol>
			{#each shown as entry (entry.url)}
				<li>
					<time datetime={new Date(entry.at).toISOString()}>{time(entry.at)}</time>
					<a href={entry.url} target="_blank" rel="noopener noreferrer">
						<strong><span lang="en">{entry.label}</span> · {entry.context}</strong>
						<span translate="no">{entry.url}</span>
					</a>
				</li>
			{/each}
		</ol>
		{#if entries.length > shown.length}
			<button type="button" class="all" onclick={() => (all = true)}>
				{m.socmedShowAll({ count: entries.length })}
			</button>
		{/if}
	</section>
{/if}

<style>
	.log {
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		padding: 1.1rem 1.15rem;
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.85rem 1.5rem;
	}
	h2 {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--strong);
	}
	.count {
		border-radius: 999px;
		background: var(--accent-soft);
		padding: 0 0.5rem;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--accent);
	}
	header p {
		margin-top: 0.25rem;
		max-width: 38rem;
		font-size: 0.85rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	button {
		display: inline-flex;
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
	button:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	ol {
		margin-top: 0.75rem;
	}
	li {
		display: grid;
		grid-template-columns: 3.2rem minmax(0, 1fr);
		align-items: baseline;
		border-top: 1px solid var(--line);
	}
	time {
		font-size: 0.8rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	li a {
		display: grid;
		min-height: 2.75rem;
		align-content: center;
		padding-block: 0.45rem;
		font-size: 0.85rem;
		color: var(--ink);
	}
	li a:hover strong {
		color: var(--accent);
	}
	li a > span {
		overflow: hidden;
		font-family: ui-monospace, monospace;
		font-size: 0.74rem;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--muted);
	}
	.all {
		margin-top: 0.75rem;
	}
	@media (prefers-reduced-motion: no-preference) {
		li {
			animation: entry-in 200ms ease-out;
		}
	}
	@keyframes entry-in {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		button {
			transition: none;
		}
	}
</style>
