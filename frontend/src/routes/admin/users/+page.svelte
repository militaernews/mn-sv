<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import IconCornerDownLeft from '~icons/lucide/corner-down-left';
	import FilterChips from '#lib/FilterChips.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import AdminListToolbar from '#lib/admin/AdminListToolbar.svelte';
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
	import { askServer, followSearch, type Filters } from '#lib/admin/search.js';
	import { ago } from '#lib/convert/time.js';
	import { formatDateTime } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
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
	const initial = $derived(loaded.rows.length === 0 && !data.q && !query.trim());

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
	} satisfies Filters);

	$effect(() => followSearch(filters, waiting));

	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (waiting) void askServer(filters);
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

<AdminListToolbar
	bind:query
	onsubmit={submit}
	maxlength={100}
	label={m.adminUsersSearchHint()}
	found={waiting
		? m.adminUsersAsking()
		: m.toolsCount({ count: shown.length, total: loaded.rows.length })}
	{orders}
	bind:order
	hideSortOnWide
	{waiting}
	empty={shown.length === 0}
	noMatch={m.adminUsersNoMatch()}
	{reset}
	blocked={!data.users.ok || initial}
>
	{#snippet blockedView()}
		{#if !data.users.ok}
			<div class="mt-4"><SectionProblem error={data.users.error} /></div>
		{:else}
			<p class="mt-4 rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">{m.adminUsersEmpty()}</p>
		{/if}
	{/snippet}
	{#snippet filters()}
		<FilterChips options={roles} bind:value={role} label={m.adminRolesRole()} />
		<FilterChips options={visits} bind:value={visit} label={m.adminUsersLastSeen()} small />
	{/snippet}
	{#snippet beforeSort()}
		{#if data.rolesError}
			<div class="mt-3"><SectionProblem error={data.rolesError} name={m.adminUsersGrant()} /></div>
		{/if}
	{/snippet}
	{#snippet status()}
		<p class="text-xs text-muted" aria-live="polite">
			{narrowed || query.trim()
				? m.adminUsersShown({ count: full(shown.length, localeState.value) })
				: loaded.cut
					? m.adminUsersCut({ count: loaded.rows.length })
					: m.adminUsersCount({ count: loaded.rows.length })}
		</p>
	{/snippet}
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -- wide table scrolls here -->
	<div
		class={[
			'@container peer-focus-within:[&_kbd]:block mt-3 overflow-x-auto overscroll-x-contain rounded-xl border border-line bg-card transition-opacity duration-150 delay-200 ease-[ease] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
			waiting && 'opacity-60'
		]}
		role="region"
		aria-label={m.adminNavUsers()}
		tabindex="0"
		bind:this={list}
	>
		<table class="w-full border-collapse text-left text-sm @max-[40rem]:block">
			<thead class="@max-[40rem]:block @max-[40rem]:sr-only">
				<tr>
					<SortHead
						column="name"
						label={m.adminUsersUser()}
						first={PERSON_COLUMNS.name.first}
						bind:order
					/>
					<th
						class="whitespace-nowrap bg-page-2 px-3 py-2 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
						scope="col">{m.adminRolesRole()}</th
					>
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
			<tbody class="@max-[40rem]:block [&>tr+tr]:border-t [&>tr+tr]:border-line">
				{#each shown as person, index (person.uid)}
					<tr
						class="relative transition-colors duration-150 ease-[ease] [&_a]:after:absolute [&_a]:after:inset-0 [&_a]:after:content-[''] [&_a]:focus-visible:outline-none hover:bg-page-2 has-[a:focus-visible]:bg-page-2 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-[-2px] has-[a:focus-visible]:outline-accent @max-[40rem]:flex @max-[40rem]:flex-wrap @max-[40rem]:items-center @max-[40rem]:gap-x-4 @max-[40rem]:gap-y-1.5 @max-[40rem]:px-3.5 @max-[40rem]:py-3"
					>
						<td
							class="flex min-w-0 items-center gap-3 px-3 py-2 align-middle @max-[40rem]:flex-[1_1_calc(100%_-_7rem)] @max-[40rem]:max-w-[calc(100%_-_5rem)] @max-[40rem]:p-0"
						>
							<PersonMark name={personName(person)} role={person.role} />
							<span class="min-w-0">
								<a
									class="block font-bold [overflow-wrap:anywhere] text-strong"
									href="/admin/users/{person.uid}"
								>
									<Marked text={personName(person)} {query} />
								</a>
								<span
									class="flex flex-wrap gap-x-2 font-mono text-[0.6875rem] text-muted [overflow-wrap:anywhere]"
								>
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
								<kbd
									class="ml-auto hidden rounded-[0.4rem] border border-line bg-card px-1.5 py-0.5 text-muted"
									title={m.adminUsersOpenFirst()}
								>
									<IconCornerDownLeft class="size-3.5" aria-hidden="true" />
								</kbd>
							{/if}
						</td>
						<td
							class="px-3 py-2 align-middle @max-[40rem]:ml-auto @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0"
						>
							<span
								class="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--tone,var(--muted))_13%,transparent)] px-2 py-0.5 text-[0.7rem] font-bold whitespace-nowrap text-[var(--tone-ink,var(--muted))]"
								data-tone={roleTone(person.role)}
							>
								{roleLabel(person.role)}
							</span>
							{#if person.formerRole}
								<span class="mt-0.5 block text-[11px] text-muted">
									{m.adminUsersFormer({ role: roleLabel(person.formerRole) })}
								</span>
							{/if}
						</td>
						<td
							class="px-3 py-2 align-middle @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0 @max-[40rem]:text-[0.8125rem] @max-[40rem]:before:text-muted @max-[40rem]:before:content-[attr(data-label)_':_']"
							data-label={m.adminUsersLastSeen()}
						>
							<time
								class="whitespace-nowrap"
								datetime={new Date(person.lastAt).toISOString()}
								title={formatDateTime(person.lastAt)}
							>
								{ago(person.lastAt, data.checkedAt, localeState.value)}
							</time>
						</td>
						<td
							class={[
								'px-3 py-2 align-middle',
								order.endsWith('since')
									? "@max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0 @max-[40rem]:text-[0.8125rem] @max-[40rem]:before:text-muted @max-[40rem]:before:content-[attr(data-label)_':_']"
									: '@max-[40rem]:hidden'
							]}
							data-label={m.adminUsersFirstSeen()}
						>
							<time
								class="whitespace-nowrap"
								datetime={new Date(person.firstAt).toISOString()}
								title={formatDateTime(person.firstAt)}
							>
								{ago(person.firstAt, data.checkedAt, localeState.value)}
							</time>
						</td>
						<td
							class="px-3 py-2 text-right align-middle tabular-nums @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0 @max-[40rem]:text-left @max-[40rem]:text-[0.8125rem] @max-[40rem]:before:text-muted @max-[40rem]:before:content-[attr(data-label)_':_']"
							data-label={m.adminUsersEvents()}
						>
							{full(person.events, localeState.value)}
							<span
								class="mt-1 ml-auto block h-1 w-20 rounded-full [background:linear-gradient(var(--accent),var(--accent))_no-repeat_right_/_calc(max(var(--share),0.02)_*_100%)_100%] @max-[40rem]:hidden"
								style:--share={person.events / most}
								aria-hidden="true"
							></span>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</AdminListToolbar>
