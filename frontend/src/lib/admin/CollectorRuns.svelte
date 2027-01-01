<script lang="ts">
	/** The daily crawl: whether the latest run came and worked, then the runs before it. */
	import IconTriangleAlert from '~icons/lucide/triangle-alert';
	import { ago } from '#lib/convert/time.js';
	import { formatDateTime } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		failedShare,
		formatSeconds,
		RUN_BAD,
		runIsLate,
		runSeconds,
		type RunRow
	} from './collectors.js';

	let {
		runs,
		now
	}: {
		/** The latest first. */
		runs: RunRow[];
		/** Milliseconds. */
		now: number;
	} = $props();

	const SHOWN = 5;
	const locale = $derived(localeState.value);
	const when = (seconds: number) => ago(seconds * 1000, now, locale);
	const number = (value: number | null) => (value === null ? '—' : full(value, locale));
	const isBad = (run: RunRow) => (failedShare(run) ?? 0) >= RUN_BAD;

	const latest = $derived(runs.at(0));
	const over = $derived(runs.find(({ finishedAt }) => finishedAt !== null));
	const kinds = $derived(new Set(runs.map(({ kind }) => kind)).size > 1);

	let all = $state(false);
	const shown = $derived(all ? runs : runs.slice(0, SHOWN));
</script>

{#if !latest}
	<p class="admin-empty">{m.adminCollectorsNoRuns()}</p>
{:else}
	{#if latest.finishedAt === null}
		<p class="text-sm font-semibold text-[var(--strong)]">
			{m.adminCollectorsRunNow({ ago: when(latest.startedAt) })}
		</p>
	{/if}
	{#if over}
		<p class="text-sm text-pretty text-[var(--ink)]">
			{m.adminCollectorsRunLast({
				ago: when(over.startedAt),
				time: formatSeconds(runSeconds(over) ?? 0),
				done: number(over.done)
			})}
		</p>
	{/if}
	{#if runIsLate(latest, now / 1000)}
		<p class="admin-notice" data-tone="warn">
			<IconTriangleAlert class="mt-0.5 size-4 shrink-0 text-[var(--tone)]" aria-hidden="true" />
			{m.adminCollectorsRunLate({ ago: when(latest.startedAt) })}
		</p>
	{/if}
	{#if over && isBad(over)}
		<p class="admin-notice" data-tone="warn">
			<IconTriangleAlert class="mt-0.5 size-4 shrink-0 text-[var(--tone)]" aria-hidden="true" />
			{m.adminCollectorsRunBad({
				count: number(over.failed),
				total: full((over.done ?? 0) + (over.failed ?? 0), locale)
			})}
		</p>
	{/if}

	<!-- svelte-ignore a11y_no_noninteractive_tabindex -- wide table scrolls here -->
	<div class="admin-stack mt-3" role="region" aria-labelledby="runs" tabindex="0">
		<table class="admin-table">
			<thead>
				<tr>
					<th scope="col">{m.adminCollectorsRunStarted()}</th>
					{#if kinds}<th scope="col">{m.adminCollectorsRunKind()}</th>{/if}
					<th scope="col">{m.adminCollectorsRunDuration()}</th>
					<th scope="col" class="text-right">{m.adminCollectorsRunDone()}</th>
					<th scope="col" class="text-right">{m.adminCollectorsRunFailed()}</th>
					<th scope="col" class="text-right">{m.adminCollectorsRunAdded()}</th>
				</tr>
			</thead>
			<tbody>
				{#each shown as run (`${run.kind}-${run.startedAt}`)}
					{const seconds = $derived(runSeconds(run))}
					<tr>
						<td>
							<time datetime={new Date(run.startedAt * 1000).toISOString()}>
								<strong class="font-semibold text-[var(--strong)]">{when(run.startedAt)}</strong>
								<span class="exact">{formatDateTime(run.startedAt * 1000)}</span>
							</time>
						</td>
						{#if kinds}<td data-label={m.adminCollectorsRunKind()}>{run.kind}</td>{/if}
						<td data-label={m.adminCollectorsRunDuration()} class="whitespace-nowrap">
							{#if seconds === null}
								<span class="admin-pill" data-tone="info">{m.adminCollectorsRunRunning()}</span>
							{:else}{formatSeconds(seconds)}{/if}
						</td>
						<td class="count" data-label={m.adminCollectorsRunDone()}>{number(run.done)}</td>
						<td class="count" data-label={m.adminCollectorsRunFailed()}>
							<span
								class={[isBad(run) && 'admin-pill many']}
								data-tone={isBad(run) ? 'bad' : undefined}
							>
								{number(run.failed)}
							</span>
						</td>
						<td class="count" data-label={m.adminCollectorsRunAdded()}>{number(run.added)}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	{#if runs.length > SHOWN}
		<button type="button" class="admin-button-quiet mt-3" onclick={() => (all = !all)}>
			{all ? m.showLess() : m.intelShowAll({ count: runs.length })}
		</button>
	{/if}
{/if}

<style>
	.exact {
		margin-left: 0.375rem;
		font-size: 0.75rem;
		white-space: nowrap;
		color: var(--muted);
	}
	.count {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.many {
		font-size: 0.8125rem;
	}
	@container admin-stack (width < 40rem) {
		.count {
			text-align: left;
		}
	}
</style>
