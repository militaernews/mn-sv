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
	<ul class="rounded-[0.875rem] border border-line [&>li+li]:border-t [&>li+li]:border-line">
		{#each shown as { key, latest, count, firstAt, times } (key)}
			<li>
				<details class="group">
					<summary
						class="flex flex-wrap items-start gap-x-3 gap-y-[0.35rem] cursor-pointer list-none rounded-[0.875rem] px-3.5 py-3 transition-colors duration-150 ease-[ease] hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent motion-reduce:transition-none [&::-webkit-details-marker]:hidden"
					>
						<span
							class="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--tone,var(--muted))_13%,transparent)] px-2 py-0.5 text-[0.7rem] font-bold whitespace-nowrap text-[var(--tone-ink,var(--muted))]"
							data-tone="bad">{latest.status ?? latest.errorType}</span
						>
						<span class="min-w-0 grow basis-40">
							<strong class="block text-sm text-strong">{latest.context}</strong>
							<span
								class="line-clamp-2 font-mono text-xs [overflow-wrap:anywhere] text-muted group-open:hidden"
								>{latest.message}</span
							>
						</span>
						<span class="ml-auto flex gap-2 text-xs whitespace-nowrap text-muted">
							{#if count > 1}<b class="text-strong">× {count}</b>{/if}
							<time datetime={new Date(latest.at).toISOString()} title={formatDateTime(latest.at)}>
								{ago(latest.at, now, localeState.value)}
							</time>
						</span>
						<IconChevronDown
							class="size-4 shrink-0 text-muted transition-transform duration-[180ms] ease-[ease] group-open:rotate-180 motion-reduce:transition-none"
							aria-hidden="true"
						/>
					</summary>
					<div class="px-3.5 pb-3.5 text-ink">
						<p class="font-mono text-xs break-words">{latest.message}</p>
						<dl class="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-[0.8rem]">
							{#if latest.route}
								<div>
									<dt class="text-xs font-semibold text-muted">{m.adminErrorsWhere()}</dt>
									<dd class="font-mono">{latest.route}</dd>
								</div>
							{/if}
							{#if count > 1}
								<div>
									<dt class="text-xs font-semibold text-muted">{m.adminErrorsSince()}</dt>
									<dd>{formatDateTime(firstAt)}</dd>
								</div>
							{/if}
						</dl>
						<h4 class="mt-3 mb-[0.4rem] text-xs font-semibold text-muted">{m.adminErrorsRefs()}</h4>
						<ul class="flex flex-wrap gap-2">
							{#each times.slice(0, 12) as { at, requestId }, index (index)}
								<li>
									<button
										type="button"
										class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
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
	<p class="rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">{m.adminErrorsEmpty()}</p>
{/if}
