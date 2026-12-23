<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import IconCornerDownLeft from '~icons/lucide/corner-down-left';
	import FilterChips from '#lib/FilterChips.svelte';
	import SearchField from '#lib/SearchField.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import Marked from '#lib/admin/Marked.svelte';
	import PageHead from '#lib/admin/PageHead.svelte';
	import PersonMark from '#lib/admin/PersonMark.svelte';
	import SectionProblem from '#lib/admin/SectionProblem.svelte';
	import SortHead from '#lib/admin/SortHead.svelte';
	import { inOrder, readOrder } from '#lib/admin/order.js';
	import {
		covers,
		PERSON_COLUMNS,
		personName,
		search,
		visited,
		VISITS,
		type Loaded,
		type Visit
	} from '#lib/admin/people.js';
	import { roleLabel, roleTone } from '#lib/admin/roles.js';
	import { ago } from '#lib/convert/time.js';
	import { formatDateTime } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { keepInUrl } from '#lib/navigate.js';
	import { full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import { ROLES } from '#lib/rights.js';
	import { pageKey, shortcuts } from '#lib/shortcuts.svelte.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const asked = untrack(() => page.url.searchParams);
	let query = $state(untrack(() => data.q));
	let role = $state<string>(ROLES.find((name) => name === asked.get('role')) ?? 'all');
	let visit = $state<Visit>(VISITS.find((name) => name === asked.get('seen')) ?? 'any');
	let order = $state(readOrder(asked.get('sort'), PERSON_COLUMNS, 'seen'));

	const loaded = $derived.by((): Loaded => {
		const rows = data.users.ok ? data.users.data : [];
		return { rows, query: data.q, cut: rows.length >= data.limit };
	});
	const found = $derived(search(loaded, query));
	/** Somebody who was not loaded may match: the server has to look. */
	const waiting = $derived(data.users.ok && !covers(loaded, query));

	const byVisit = $derived(found.filter((person) => visited(person, visit, data.checkedAt)));
	const byRole = $derived(role === 'all' ? found : found.filter((person) => person.role === role));
	const shown = $derived(
		inOrder(
			role === 'all' ? byVisit : byVisit.filter((person) => person.role === role),
			order,
			PERSON_COLUMNS,
			localeState.value
		)
	);
	/** The longest bar of the column with the events. */
	const most = $derived(Math.max(1, ...shown.map(({ events }) => events)));
	const narrowed = $derived(role !== 'all' || visit !== 'any');

	const roles = $derived([
		{ id: 'all', label: m.nmFilterAll(), count: byVisit.length },
		...ROLES.map((name) => ({
			id: name as string,
			label: roleLabel(name),
			count: byVisit.filter((person) => person.role === name).length
		})).filter(({ id, count }) => count || id === role)
	]);
	const VISIT_LABELS: Record<Visit, () => string> = {
		any: m.adminSeenAny,
		day: m.adminSeenDay,
		week: m.adminSeenWeek,
		new: m.adminSeenNew,
		quiet: m.adminSeenQuiet
	};
	const visits = $derived(
		VISITS.map((name) => ({
			id: name,
			label: VISIT_LABELS[name](),
			...(name === 'any'
				? {}
				: { count: byRole.filter((person) => visited(person, name, data.checkedAt)).length })
		}))
	);
	const orders = [
		{ id: 'seen', label: m.adminUsersLastSeen },
		{ id: 'since', label: m.adminUsersFirstSeen },
		{ id: 'events', label: m.adminUsersEvents },
		{ id: 'name', label: m.adminUsersName }
	];

	const filters = $derived({
		q: [query.trim(), ''],
		role: [role, 'all'],
		seen: [visit, 'any'],
		sort: [order, 'seen']
	} satisfies Record<string, [string, string]>);

	/** Reads the page for what is typed; the address then names the search. */
	function ask() {
		const url = new URL(window.location.href);
		for (const [key, [value, standard]] of Object.entries(filters)) {
			if (value === standard) url.searchParams.delete(key);
			else url.searchParams.set(key, value);
		}
		return goto(url, { replace: true, reset: false });
	}
	$effect(() => {
		if (!waiting) return keepInUrl(filters);
		void filters;
		const timer = setTimeout(() => {
			if (navigator.onLine) void ask();
		}, 300);
		return () => clearTimeout(timer);
	});

	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (waiting) void ask();
		else if (query.trim() && shown[0]) void goto(`/admin/users/${shown[0].uid}`);
	}
	function reset() {
		query = '';
		role = 'all';
		visit = 'any';
	}

	let list = $state<HTMLElement>();
	$effect(() =>
		shortcuts.register([
			{ keys: ['J'], label: m.adminUsersNext },
			{ keys: ['K'], label: m.adminUsersPrevious }
		])
	);
	function onkeydown(event: KeyboardEvent) {
		const key = pageKey(event);
		if (key !== 'j' && key !== 'k') return;
		const links = [...(list?.querySelectorAll<HTMLElement>('tbody a') ?? [])];
		const at = links.indexOf(document.activeElement as HTMLElement);
		const next = links[key === 'j' ? at + 1 : at < 0 ? 0 : at - 1];
		if (!next) return;
		event.preventDefault();
		next.focus({ preventScroll: true });
		next.closest('tr')?.scrollIntoView({ block: 'nearest' });
	}
</script>

<svelte:window {onkeydown} />

<SeoHead title={m.adminNavUsers()} description={m.adminUsersText()} path="/admin/users" />

<PageHead title={m.adminNavUsers()} text={m.adminUsersText()} at={data.checkedAt} />

<!-- Without scripts the form asks the server for the search. -->
<form method="GET" role="search" onsubmit={submit}>
	<SearchField
		bind:value={query}
		name="q"
		maxlength={100}
		label={m.adminUsersSearchHint()}
		found={waiting
			? m.adminUsersAsking()
			: m.toolsCount({ count: shown.length, total: loaded.rows.length })}
	/>
</form>

{#if !data.users.ok}
	<div class="mt-4"><SectionProblem error={data.users.error} /></div>
{:else if loaded.rows.length === 0 && !data.q && !query.trim()}
	<p class="admin-empty mt-4">{m.adminUsersEmpty()}</p>
{:else}
	<div class="mt-3 grid gap-2">
		<FilterChips options={roles} bind:value={role} label={m.adminRolesRole()} />
		<FilterChips options={visits} bind:value={visit} label={m.adminUsersLastSeen()} small />
	</div>

	{#if data.rolesError}
		<div class="mt-3"><SectionProblem error={data.rolesError} name={m.adminUsersGrant()} /></div>
	{/if}

	<div class="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
		<p id="users-list" class="text-xs text-[var(--muted)]" aria-live="polite">
			{narrowed || query.trim()
				? m.adminUsersShown({ count: full(shown.length, localeState.value) })
				: loaded.cut
					? m.adminUsersCut({ count: loaded.rows.length })
					: m.adminUsersCount({ count: loaded.rows.length })}
		</p>
		<label class="order">
			<span>{m.nmSortLabel()}</span>
			<select class="admin-input" bind:value={order}>
				{#each orders as { id, label } (id)}<option value={id}>{label()}</option>{/each}
				<!-- The heads of the columns can also turn an order round. -->
				{#if order.startsWith('-')}
					{const turned = $derived(orders.find(({ id }) => `-${id}` === order))}
					<option value={order}>{turned?.label()} ↑</option>
				{/if}
			</select>
		</label>
	</div>

	{#if shown.length === 0}
		<div class="admin-empty mt-3" role="status">
			<p>{waiting ? m.adminUsersAsking() : m.adminUsersNoMatch()}</p>
			{#if !waiting}
				<button type="button" class="admin-button-quiet mt-3" onclick={reset}>
					{m.nmFilterReset()}
				</button>
			{/if}
		</div>
	{:else}
		<div
			class={['admin-stack mt-3', waiting && 'is-waiting']}
			role="region"
			aria-labelledby="users-list"
			bind:this={list}
		>
			<table class="admin-table">
				<thead>
					<tr>
						<SortHead
							column="name"
							label={m.adminUsersUser()}
							first={PERSON_COLUMNS.name.first}
							bind:order
						/>
						<th scope="col">{m.adminRolesRole()}</th>
						<SortHead
							column="seen"
							label={m.adminUsersLastSeen()}
							first={PERSON_COLUMNS.seen.first}
							bind:order
						/>
						<SortHead
							column="since"
							label={m.adminUsersFirstSeen()}
							first={PERSON_COLUMNS.since.first}
							bind:order
						/>
						<SortHead
							column="events"
							label={m.adminUsersEvents()}
							first={PERSON_COLUMNS.events.first}
							bind:order
							end
						/>
					</tr>
				</thead>
				<tbody>
					{#each shown as person, index (person.uid)}
						<tr class="admin-row-link">
							<td class="person">
								<PersonMark name={personName(person)} role={person.role} />
								<span class="min-w-0">
									<a class="font-bold text-[var(--strong)]" href="/admin/users/{person.uid}">
										<Marked text={personName(person)} {query} />
									</a>
									<span class="ids">
										<span>#<Marked text={String(person.uid)} {query} /></span>
										{#if person.username}
											<span>@<Marked text={person.username} {query} /></span>
										{/if}
										{#if person.email}
											<span><Marked text={person.email} {query} /></span>
										{:else if person.telegramId && person.telegramId !== person.uid}
											<span>tg:<Marked text={String(person.telegramId)} {query} /></span>
										{/if}
									</span>
								</span>
								{#if index === 0 && query.trim()}
									<kbd class="enter" title={m.adminUsersOpenFirst()}>
										<IconCornerDownLeft class="size-3.5" aria-hidden="true" />
									</kbd>
								{/if}
							</td>
							<td class="role">
								<span class="admin-pill" data-tone={roleTone(person.role)}>
									{roleLabel(person.role)}
								</span>
								{#if person.formerRole}
									<span class="mt-0.5 block text-[11px] text-[var(--muted)]">
										{m.adminUsersFormer({ role: roleLabel(person.formerRole) })}
									</span>
								{/if}
							</td>
							<td data-label={m.adminUsersLastSeen()}>
								<time
									datetime={new Date(person.lastAt).toISOString()}
									title={formatDateTime(person.lastAt)}
								>
									{ago(person.lastAt, data.checkedAt, localeState.value)}
								</time>
							</td>
							<td
								class={['since', order.endsWith('since') && 'is-asked']}
								data-label={m.adminUsersFirstSeen()}
							>
								<time
									datetime={new Date(person.firstAt).toISOString()}
									title={formatDateTime(person.firstAt)}
								>
									{ago(person.firstAt, data.checkedAt, localeState.value)}
								</time>
							</td>
							<td class="events" data-label={m.adminUsersEvents()}>
								{full(person.events, localeState.value)}
								<span class="bar" style:--share={person.events / most} aria-hidden="true"></span>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
{/if}

<style>
	.order {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--muted);
	}
	.order select {
		width: auto;
		font-size: 1rem;
	}
	.order span {
		white-space: nowrap;
	}
	.is-waiting {
		opacity: 0.6;
		transition: opacity 150ms ease 200ms;
	}
	.person {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-width: 0;
	}
	.person a {
		display: block;
		overflow-wrap: anywhere;
	}
	.ids {
		display: flex;
		flex-wrap: wrap;
		column-gap: 0.5rem;
		font-family: var(--font-mono);
		font-size: 0.6875rem;
		color: var(--muted);
		overflow-wrap: anywhere;
	}
	.enter {
		display: none;
		margin-left: auto;
		border: 1px solid var(--line);
		border-radius: 0.4rem;
		background: var(--card);
		padding: 0.2rem 0.4rem;
		color: var(--muted);
	}
	:global(form[role='search']:focus-within) ~ .admin-stack .enter {
		display: block;
	}
	.events {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	/* How much somebody does compared with the busiest person of the list. */
	.bar {
		display: block;
		width: 5rem;
		height: 0.25rem;
		margin: 0.25rem 0 0 auto;
		border-radius: 999px;
		background: linear-gradient(var(--accent), var(--accent)) no-repeat right /
			calc(max(var(--share), 0.02) * 100%) 100%;
	}
	time {
		white-space: nowrap;
	}
	@media (hover: none) {
		.enter.enter {
			display: none;
		}
	}
	/* Next to the heads of the columns a second way to sort would be too much. */
	@media (width >= 64rem) {
		.order {
			display: none;
		}
	}
	@container admin-stack (width < 40rem) {
		.person.person {
			flex: 1 1 calc(100% - 7rem);
			max-width: calc(100% - 5rem);
		}
		.role {
			margin-left: auto;
		}
		/* A card is only as long as it has to be; the page of the person has the rest. */
		.since:not(.is-asked) {
			display: none;
		}
		.events {
			text-align: left;
		}
		.bar {
			display: none;
		}
	}
</style>
