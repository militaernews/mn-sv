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
	<p class="rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">{m.adminCollectorsNoRuns()}</p>
{:else}
	{#if latest.finishedAt === null}
		<p class="text-sm font-semibold text-strong">
			{m.adminCollectorsRunNow({ ago: when(latest.startedAt) })}
		</p>
	{/if}
	{#if over}
		<p class="text-sm text-pretty text-ink">
			{m.adminCollectorsRunLast({
				ago: when(over.startedAt),
				time: formatSeconds(runSeconds(over) ?? 0),
				done: number(over.done)
			})}
		</p>
	{/if}
	{#if runIsLate(latest, now / 1000)}
		<p
			class="mt-3 flex items-start gap-2 rounded-xl border border-[color-mix(in_srgb,var(--tone)_45%,transparent)] bg-[color-mix(in_srgb,var(--tone)_10%,var(--card))] px-3.5 py-3 text-sm text-ink"
			data-tone="warn"
		>
			<IconTriangleAlert class="mt-0.5 size-4 shrink-0 text-[var(--tone)]" aria-hidden="true" />
			{m.adminCollectorsRunLate({ ago: when(latest.startedAt) })}
		</p>
	{/if}
	{#if over && isBad(over)}
		<p
			class="mt-3 flex items-start gap-2 rounded-xl border border-[color-mix(in_srgb,var(--tone)_45%,transparent)] bg-[color-mix(in_srgb,var(--tone)_10%,var(--card))] px-3.5 py-3 text-sm text-ink"
			data-tone="warn"
		>
			<IconTriangleAlert class="mt-0.5 size-4 shrink-0 text-[var(--tone)]" aria-hidden="true" />
			{m.adminCollectorsRunBad({
				count: number(over.failed),
				total: full((over.done ?? 0) + (over.failed ?? 0), locale)
			})}
		</p>
	{/if}

	<!-- svelte-ignore a11y_no_noninteractive_tabindex -- wide table scrolls here -->
	<div
		class="@container mt-3 overflow-x-auto overscroll-x-contain rounded-xl border border-line bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
		role="region"
		aria-labelledby="runs"
		tabindex="0"
	>
		<table class="w-full border-collapse text-left text-sm @max-[40rem]:block">
			<thead class="@max-[40rem]:block @max-[40rem]:sr-only">
				<tr>
					<th
						class="whitespace-nowrap bg-page-2 px-3 py-2 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
						scope="col">{m.adminCollectorsRunStarted()}</th
					>
					{#if kinds}<th
							class="whitespace-nowrap bg-page-2 px-3 py-2 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
							scope="col">{m.adminCollectorsRunKind()}</th
						>{/if}
					<th
						class="whitespace-nowrap bg-page-2 px-3 py-2 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
						scope="col">{m.adminCollectorsRunDuration()}</th
					>
					<th
						class="whitespace-nowrap bg-page-2 px-3 py-2 text-right align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
						scope="col">{m.adminCollectorsRunDone()}</th
					>
					<th
						class="whitespace-nowrap bg-page-2 px-3 py-2 text-right align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
						scope="col">{m.adminCollectorsRunFailed()}</th
					>
					<th
						class="whitespace-nowrap bg-page-2 px-3 py-2 text-right align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
						scope="col">{m.adminCollectorsRunAdded()}</th
					>
				</tr>
			</thead>
			<tbody class="@max-[40rem]:block [&>tr+tr]:border-t [&>tr+tr]:border-line">
				{#each shown as run (`${run.kind}-${run.startedAt}`)}
					{const seconds = $derived(runSeconds(run))}
					<tr
						class="@max-[40rem]:flex @max-[40rem]:flex-wrap @max-[40rem]:items-center @max-[40rem]:gap-x-4 @max-[40rem]:gap-y-1.5 @max-[40rem]:px-3.5 @max-[40rem]:py-3"
					>
						<td
							class="px-3 py-2 align-middle @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:flex-[1_1_100%] @max-[40rem]:p-0"
						>
							<time datetime={new Date(run.startedAt * 1000).toISOString()}>
								<strong class="font-semibold text-strong">{when(run.startedAt)}</strong>
								<span class="ml-1.5 text-xs whitespace-nowrap text-muted"
									>{formatDateTime(run.startedAt * 1000)}</span
								>
							</time>
						</td>
						{#if kinds}<td
								class="px-3 py-2 align-middle @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0 @max-[40rem]:text-[0.8125rem] @max-[40rem]:before:text-muted @max-[40rem]:before:content-[attr(data-label)_':_']"
								data-label={m.adminCollectorsRunKind()}>{run.kind}</td
							>{/if}
						<td
							class="whitespace-nowrap px-3 py-2 align-middle @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0 @max-[40rem]:text-[0.8125rem] @max-[40rem]:before:text-muted @max-[40rem]:before:content-[attr(data-label)_':_']"
							data-label={m.adminCollectorsRunDuration()}
						>
							{#if seconds === null}
								<span
									class="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--tone,var(--muted))_13%,transparent)] px-2 py-0.5 text-[0.7rem] font-bold whitespace-nowrap text-[var(--tone-ink,var(--muted))]"
									data-tone="info">{m.adminCollectorsRunRunning()}</span
								>
							{:else}{formatSeconds(seconds)}{/if}
						</td>
						<td
							class="px-3 py-2 text-right align-middle tabular-nums @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0 @max-[40rem]:text-left @max-[40rem]:text-[0.8125rem] @max-[40rem]:before:text-muted @max-[40rem]:before:content-[attr(data-label)_':_']"
							data-label={m.adminCollectorsRunDone()}>{number(run.done)}</td
						>
						<td
							class="px-3 py-2 text-right align-middle tabular-nums @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0 @max-[40rem]:text-left @max-[40rem]:text-[0.8125rem] @max-[40rem]:before:text-muted @max-[40rem]:before:content-[attr(data-label)_':_']"
							data-label={m.adminCollectorsRunFailed()}
						>
							<span
								class={[
									isBad(run) &&
										'inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--tone,var(--muted))_13%,transparent)] px-2 py-0.5 text-[0.8125rem] font-bold whitespace-nowrap text-[var(--tone-ink,var(--muted))]'
								]}
								data-tone={isBad(run) ? 'bad' : undefined}
							>
								{number(run.failed)}
							</span>
						</td>
						<td
							class="px-3 py-2 text-right align-middle tabular-nums @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0 @max-[40rem]:text-left @max-[40rem]:text-[0.8125rem] @max-[40rem]:before:text-muted @max-[40rem]:before:content-[attr(data-label)_':_']"
							data-label={m.adminCollectorsRunAdded()}>{number(run.added)}</td
						>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	{#if runs.length > SHOWN}
		<button
			type="button"
			class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 mt-3"
			onclick={() => (all = !all)}
		>
			{all ? m.showLess() : m.intelShowAll({ count: runs.length })}
		</button>
	{/if}
{/if}
