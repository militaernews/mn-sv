<script lang="ts">
	/** The latest events, day by day, narrowed to one kind where asked. With `people` each one
	 *  says who it was; without, they are all from one person. */
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import FilterChips from '#lib/FilterChips.svelte';
	import { formatDate, formatDateTime, formatDateUtc } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { keepInUrl } from '#lib/navigate.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		byDay,
		dayOf,
		eventDetail,
		foldRepeats,
		tally,
		withRoleChanges,
		type PersonEvent
	} from './history.js';
	import { eventName, eventTarget } from './labels.js';
	import { roleLabel, roleTone } from './roles.js';

	let {
		events,
		now,
		people,
		kind = $bindable(untrack(() => page.url.searchParams.get('kind') ?? 'all')),
		show = 20
	}: {
		events: readonly PersonEvent[];
		now: number;
		/** Names by user id. */
		people?: Readonly<Record<string, string>>;
		/** The kind that is shown, or "all". */
		kind?: string;
		/** How many are there from the start; a button shows the rest. */
		show?: number;
	} = $props();

	/** Days begin at midnight of the reader, which only the browser knows. */
	let utc = $state(true);
	onMount(() => (utc = false));

	const kinds = $derived([
		{ id: 'all', label: m.nmFilterAll(), count: events.length },
		...tally(events.map((event) => event.kind)).map(({ value, count }) => ({
			id: value,
			label: eventName(value),
			count
		}))
	]);
	/** A kind from an old link that no longer occurs shows everything instead of nothing. */
	const chosen = $derived(kinds.some(({ id }) => id === kind) ? kind : 'all');
	/** A new role shows only between two events of the same person. */
	const told = $derived(
		(people
			? events.map((event) => ({ ...event, newRole: null }))
			: withRoleChanges(events)
		).filter((event) => chosen === 'all' || event.kind === chosen)
	);
	let all = $state(false);
	const days = $derived(
		byDay(all ? told : told.slice(0, show), utc).map(({ day, events }) => ({
			day,
			events: foldRepeats(events)
		}))
	);
	$effect(() => keepInUrl({ kind: [chosen, 'all'] }));

	const today = $derived(dayOf(now, utc));
	function dayName(day: string): string | null {
		const back = Math.round((Date.parse(today) - Date.parse(day)) / 86_400_000);
		if (back < 0 || back > 1) return null;
		return new Intl.RelativeTimeFormat(localeState.value, { numeric: 'auto' }).format(-back, 'day');
	}
</script>

{#if kinds.length > 2}
	<FilterChips options={kinds} bind:value={kind} label={m.adminUsersEvent()} small />
{/if}

<div class="mt-4 grid gap-5">
	{#each days as { day, events: list } (day)}
		<section aria-labelledby="day-{day}">
			<h3
				class="flex flex-wrap gap-x-2 gap-y-[0.1rem] pb-[0.35rem] text-xs font-semibold text-muted"
			>
				{#if dayName(day)}<strong class="text-strong first-letter:uppercase">{dayName(day)}</strong
					>{/if}
				{utc ? formatDateUtc(list[0].at) : formatDate(list[0].at)}
			</h3>
			<ul class="border-l-2 border-line">
				{#each list as event, index (index)}
					{const detail = $derived(eventDetail(event))}
					{const target = $derived(eventTarget(event))}
					<li
						class={[
							"relative grid grid-cols-[2.75rem_minmax(0,1fr)_auto] gap-x-3 py-[0.4rem] pr-0 pl-[0.9rem] text-sm before:absolute before:top-[0.8rem] before:left-[calc(-0.25rem_-_1px)] before:size-2 before:rounded-full before:shadow-[0_0_0_3px_var(--card)] before:content-[''] max-[40rem]:grid-cols-[2.75rem_minmax(0,1fr)]",
							event.kind === 'error' ? 'before:bg-[var(--color-error)]' : 'before:bg-accent'
						]}
						data-bad={event.kind === 'error' || undefined}
					>
						<time
							class="text-[0.8125rem] tabular-nums text-muted"
							datetime={new Date(event.at).toISOString()}
							title={formatDateTime(event.at)}
						>
							{formatDateTime(event.at).slice(-5)}
						</time>
						<div class="min-w-0">
							<span class="font-semibold text-strong">{eventName(event.kind)}</span>
							{#if target.href}
								<a
									class="mx-[0.35rem] py-[0.6rem] font-mono text-[0.8125rem] [overflow-wrap:anywhere] underline underline-offset-[3px] hover:text-accent"
									href={target.href}>{target.text}</a
								>
							{:else if target.text}
								<span class="mx-[0.35rem] [overflow-wrap:anywhere]">{target.text}</span>
							{/if}
							{#if event.times > 1}
								<span
									class="text-xs font-bold whitespace-nowrap tabular-nums text-muted"
									title="{formatDateTime(event.since)} – {formatDateTime(event.at)}"
								>
									× {event.times}
								</span>
							{/if}
							{#if event.newRole}
								<span
									class="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--tone,var(--muted))_13%,transparent)] px-2 py-0.5 text-[0.7rem] font-bold whitespace-nowrap text-[var(--tone-ink,var(--muted))]"
									data-tone={roleTone(event.newRole)}
								>
									{m.adminUsersNewRole({ role: roleLabel(event.newRole) })}
								</span>
							{/if}
							{#if detail}<span class="block text-xs [overflow-wrap:anywhere] text-muted"
									>{detail}</span
								>{/if}
						</div>
						{#if !people}
							<code class="self-center text-[0.6875rem] text-muted max-[40rem]:hidden"
								>{event.kind}</code
							>
						{:else if event.uid}
							<a
								class="max-[40rem]:col-start-2 -my-[0.7rem] py-[0.7rem] text-[0.8125rem] font-semibold [overflow-wrap:anywhere] text-accent hover:underline hover:underline-offset-[3px]"
								href="/admin/users/{event.uid}"
							>
								{people[event.uid] ?? `#${event.uid}`}
							</a>
						{:else}
							<span
								class="text-[0.8125rem] [overflow-wrap:anywhere] text-muted max-[40rem]:col-start-2"
								>{m.adminEventVisitor()}</span
							>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</div>
{#if told.length > show}
	<button
		type="button"
		class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 mt-4"
		onclick={() => (all = !all)}
	>
		{all ? m.showLess() : m.intelShowAll({ count: told.length })}
	</button>
{/if}
