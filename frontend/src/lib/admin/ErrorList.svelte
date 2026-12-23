<script lang="ts">
	/** Server errors, equal ones together. Opening one shows when it happened and the
	 *  references that find it in the full log. */
	import IconChevronDown from '~icons/lucide/chevron-down';
	import IconCopy from '~icons/lucide/copy';
	import FilterChips from '#lib/FilterChips.svelte';
	import { ago } from '#lib/convert/time.js';
	import { formatDateTime } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { copyText } from '#lib/toast.svelte.js';
	import { errorClass, groupErrors, type ErrorClass, type LoggedError } from './errors.js';

	let { errors, now }: { errors: LoggedError[]; now: number } = $props();

	const groups = $derived(groupErrors(errors));
	let kind = $state<ErrorClass | 'all'>('all');
	const CLASSES: [ErrorClass, () => string][] = [
		['server', m.adminErrorsServer],
		['request', m.adminErrorsRequest],
		['silent', m.adminErrorsSilent]
	];
	const options = $derived([
		{ id: 'all' as const, label: m.nmFilterAll(), count: groups.length },
		...CLASSES.map(([id, label]) => ({
			id,
			label: label(),
			count: groups.filter(({ latest }) => errorClass(latest) === id).length
		})).filter(({ count }) => count > 0)
	]);
	// A kind that no longer occurs after a refresh must not leave the list empty.
	const chosen = $derived(options.some(({ id }) => id === kind) ? kind : 'all');
	const shown = $derived(
		chosen === 'all' ? groups : groups.filter(({ latest }) => errorClass(latest) === chosen)
	);
</script>

{#if groups.length}
	{#if options.length > 2}
		<div class="mb-3">
			<FilterChips
				{options}
				bind:value={() => chosen, (next) => (kind = next)}
				label={m.adminErrorsKind()}
				small
			/>
		</div>
	{/if}
	<ul class="errors">
		{#each shown as { key, latest, count, firstAt, times } (key)}
			<li>
				<details>
					<summary>
						<span class="admin-pill" data-tone="bad">{latest.status ?? latest.errorType}</span>
						<span class="min-w-0 grow basis-40">
							<strong>{latest.context}</strong>
							<span class="message">{latest.message}</span>
						</span>
						<span class="when">
							{#if count > 1}<b>× {count}</b>{/if}
							<time datetime={new Date(latest.at).toISOString()} title={formatDateTime(latest.at)}>
								{ago(latest.at, now, localeState.value)}
							</time>
						</span>
						<IconChevronDown class="turn size-4 shrink-0" aria-hidden="true" />
					</summary>
					<div class="more">
						<p class="font-mono text-xs break-words">{latest.message}</p>
						<dl>
							{#if latest.route}
								<div>
									<dt>{m.adminErrorsWhere()}</dt>
									<dd class="font-mono">{latest.route}</dd>
								</div>
							{/if}
							{#if count > 1}
								<div>
									<dt>{m.adminErrorsSince()}</dt>
									<dd>{formatDateTime(firstAt)}</dd>
								</div>
							{/if}
						</dl>
						<h4>{m.adminErrorsRefs()}</h4>
						<ul class="flex flex-wrap gap-2">
							{#each times.slice(0, 12) as { at, requestId }, index (index)}
								<li>
									<button
										type="button"
										class="admin-button-quiet"
										onclick={() => copyText(requestId, m.adminCopied(), m.toastCopyFailed())}
									>
										<IconCopy class="size-3.5" aria-hidden="true" />
										<span class="font-mono">{requestId}</span>
										<span class="font-normal">{formatDateTime(at).split(', ')[1]}</span>
									</button>
								</li>
							{/each}
						</ul>
					</div>
				</details>
			</li>
		{/each}
	</ul>
{:else}
	<p class="admin-empty">{m.adminErrorsEmpty()}</p>
{/if}

<style>
	.errors {
		border: 1px solid var(--line);
		border-radius: 0.875rem;
	}
	.errors > li + li {
		border-top: 1px solid var(--line);
	}
	summary {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: 0.35rem 0.75rem;
		border-radius: 0.875rem;
		padding: 0.75rem 0.875rem;
		cursor: pointer;
		list-style: none;
		transition: background-color 150ms ease;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary:hover {
		background: var(--accent-soft);
	}
	summary:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	strong {
		display: block;
		font-size: 0.875rem;
		color: var(--strong);
	}
	.message {
		display: -webkit-box;
		overflow: hidden;
		font-family: var(--font-mono);
		font-size: 0.75rem;
		overflow-wrap: anywhere;
		color: var(--muted);
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
	}
	details[open] .message {
		display: none;
	}
	.when {
		display: flex;
		gap: 0.5rem;
		margin-left: auto;
		font-size: 0.75rem;
		white-space: nowrap;
		color: var(--muted);
	}
	.when b {
		color: var(--strong);
	}
	summary :global(.turn) {
		color: var(--muted);
		transition: transform 180ms ease;
	}
	details[open] :global(.turn) {
		transform: rotate(180deg);
	}
	.more {
		padding: 0 0.875rem 0.875rem;
		color: var(--ink);
	}
	dl {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.5rem;
		margin-top: 0.75rem;
		font-size: 0.8rem;
	}
	dt,
	h4 {
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--muted);
	}
	dd {
		overflow-wrap: anywhere;
	}
	h4 {
		margin: 0.75rem 0 0.4rem;
	}
	@media (prefers-reduced-motion: reduce) {
		summary,
		summary :global(.turn) {
			transition: none;
		}
	}
</style>
