<script lang="ts">
	/** The latest events of one person, day by day, narrowed to one kind where asked. */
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
		tally,
		withRoleChanges,
		type PersonEvent
	} from './history.js';
	import { eventName, eventTarget } from './labels.js';
	import { roleLabel, roleTone } from './roles.js';

	let { events, now }: { events: readonly PersonEvent[]; now: number } = $props();

	/** Days begin at midnight of the reader, which only the browser knows. */
	let utc = $state(true);
	onMount(() => (utc = false));

	let kind = $state(untrack(() => page.url.searchParams.get('kind') ?? 'all'));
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
	const days = $derived(
		byDay(
			withRoleChanges(events).filter((event) => chosen === 'all' || event.kind === chosen),
			utc
		)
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

<div class="days">
	{#each days as { day, events: list } (day)}
		<section aria-labelledby="day-{day}">
			<h3 id="day-{day}">
				{#if dayName(day)}<strong>{dayName(day)}</strong>{/if}
				{utc ? formatDateUtc(list[0].at) : formatDate(list[0].at)}
			</h3>
			<ul>
				{#each list as event, index (index)}
					{const detail = $derived(eventDetail(event))}
					{const target = $derived(eventTarget(event))}
					<li>
						<time datetime={new Date(event.at).toISOString()} title={formatDateTime(event.at)}>
							{formatDateTime(event.at).slice(-5)}
						</time>
						<div class="min-w-0">
							<span class="font-semibold text-[var(--strong)]">{eventName(event.kind)}</span>
							{#if target.href}
								<a class="target is-link" href={target.href}>{target.text}</a>
							{:else if target.text}
								<span class="target">{target.text}</span>
							{/if}
							{#if event.newRole}
								<span class="admin-pill" data-tone={roleTone(event.newRole)}>
									{m.adminUsersNewRole({ role: roleLabel(event.newRole) })}
								</span>
							{/if}
							{#if detail}<span class="detail">{detail}</span>{/if}
						</div>
						<code>{event.kind}</code>
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</div>

<style>
	.days {
		display: grid;
		gap: 1.25rem;
		margin-top: 1rem;
	}
	h3 {
		display: flex;
		flex-wrap: wrap;
		gap: 0.1rem 0.5rem;
		padding-bottom: 0.35rem;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--muted);
	}
	h3 strong {
		color: var(--strong);
	}
	h3 strong::first-letter {
		text-transform: uppercase;
	}
	ul {
		border-left: 2px solid var(--line);
	}
	li {
		position: relative;
		display: grid;
		grid-template-columns: 2.75rem minmax(0, 1fr) auto;
		gap: 0 0.75rem;
		padding: 0.4rem 0 0.4rem 0.9rem;
		font-size: 0.875rem;
	}
	li::before {
		content: '';
		position: absolute;
		top: 0.8rem;
		left: calc(-0.25rem - 1px);
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 999px;
		background: var(--accent);
		box-shadow: 0 0 0 3px var(--card);
	}
	time {
		font-size: 0.8125rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.target {
		margin-inline: 0.35rem;
		overflow-wrap: anywhere;
	}
	.is-link {
		padding-block: 0.6rem;
		font-family: var(--font-mono);
		font-size: 0.8125rem;
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.is-link:hover {
		color: var(--accent);
	}
	.detail {
		display: block;
		font-size: 0.75rem;
		color: var(--muted);
		overflow-wrap: anywhere;
	}
	code {
		align-self: center;
		font-size: 0.6875rem;
		color: var(--muted);
	}
	@media (width < 40rem) {
		li {
			grid-template-columns: 2.75rem minmax(0, 1fr);
		}
		/* The name of the event says the same. */
		code {
			display: none;
		}
	}
</style>
