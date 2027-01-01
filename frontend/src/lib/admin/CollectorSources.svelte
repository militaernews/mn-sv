<script lang="ts">
	/** The sources of the current search. Ticked ones move to another account together: the bar
	 *  at the end says beforehand what comes of it, and a move can be taken back. */
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import IconArrowRightLeft from '~icons/lucide/arrow-right-left';
	import IconListChecks from '~icons/lucide/list-checks';
	import IconTriangleAlert from '~icons/lucide/triangle-alert';
	import IconX from '~icons/lucide/x';
	import { ago, span } from '#lib/convert/time.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import { pageKey, shortcuts } from '#lib/shortcuts.svelte.js';
	import { toasts } from '#lib/toast.svelte.js';
	import ActionNotice from './ActionNotice.svelte';
	import {
		bestTarget,
		between,
		byRoom,
		freeSlots,
		movePlan,
		room,
		wayBack,
		type AccountRow,
		type SourceFilters,
		type SourcePage,
		type SourceRow
	} from './collectors.js';
	import Marked from './Marked.svelte';
	import type { AdminActionResult } from './section.js';
	import { Sender } from './send.svelte.js';

	let {
		list,
		accounts,
		filters,
		now,
		loading = false,
		result
	}: {
		list: SourcePage;
		/** Empty when they could not be read: then the list is only for looking things up. */
		accounts: AccountRow[];
		filters: SourceFilters;
		/** Milliseconds. */
		now: number;
		/** Other rows are on their way. */
		loading?: boolean;
		result: AdminActionResult | null;
	} = $props();

	const sender = new Sender();
	const locale = $derived(localeState.value);
	const names = $derived(new Map(accounts.map(({ apiId, name }) => [apiId, name])));
	const targets = $derived(byRoom(accounts));
	const label = (source: SourceRow) => source.displayName || source.channelName;

	let picked = $state<number[]>([]);
	const ids = $derived(list.sources.map(({ channelId }) => channelId));
	const all = $derived(ids.length > 0 && picked.length === ids.length);
	const chosen = $derived(list.sources.filter(({ channelId }) => picked.includes(channelId)));

	// Another page or search brings other rows. What is no longer in sight must not be moved.
	$effect(() => {
		const shown = new Set(ids);
		const kept = untrack(() => picked).filter((id) => shown.has(id));
		if (kept.length !== untrack(() => picked).length) picked = kept;
	});

	/** The row clicked last, where a click with Shift starts from. */
	let last: number | undefined;
	function tick(event: MouseEvent & { currentTarget: HTMLInputElement }, id: number) {
		const far = event.shiftKey && last !== undefined;
		const range = far ? between(ids, last!, id) : [id];
		picked = event.currentTarget.checked
			? [...new Set([...picked, ...range])]
			: picked.filter((one) => !range.includes(one));
		last = id;
		// Shift also marks the text between the two clicks.
		if (far) getSelection()?.removeAllRanges();
	}

	// Sources without an account can go to the account with the most room; others only where
	// somebody wants them.
	let wanted = $state<string>();
	const target = $derived(
		wanted ?? (filters.account === 'none' ? String(bestTarget(accounts)?.apiId ?? '') : '')
	);
	const goal = $derived(accounts.find(({ apiId }) => String(apiId) === target));
	const plan = $derived(goal && chosen.length ? movePlan(chosen, goal) : null);

	/** Accounts picked in single rows, not sent yet. */
	let changed = $state<Record<number, string>>({});

	function told(moved: SourceRow[], to: number) {
		const back = wayBack(moved, to);
		toasts.show(
			m.adminCollectorsMovedTo({
				name: names.get(to) ?? String(to),
				count: full(moved.filter(({ apiId }) => apiId !== to).length, locale)
			}),
			back?.length ? { action: { label: m.toastUndo(), run: () => void undo(back) } } : {}
		);
	}
	async function undo(back: { apiId: number; channelIds: number[] }[]) {
		for (const { apiId, channelIds } of back)
			if (!(await sender.post('assign', { channel: channelIds.map(String), apiId: String(apiId) })))
				return;
		toasts.show(m.adminUndone());
	}

	let sending: SourceRow[] = [];
	const bulk = sender.form('assign', {
		keep: true,
		aloud: true,
		ask: () => {
			sending = chosen;
			if (chosen.length && goal) return true;
			const lack = chosen.length ? m.adminCollectorsInvalidAccount : m.adminCollectorsNoneSelected;
			toasts.show(lack(), { tone: 'error' });
			return false;
		},
		done: (_, sent) => {
			picked = [];
			told(sending, Number(sent.get('apiId')));
		}
	});

	async function moveOne(source: SourceRow) {
		const to = changed[source.channelId];
		if (!to || to === String(source.apiId)) return;
		const id = String(source.channelId);
		if (!(await sender.post('move', { move: id, [`to-${id}`]: to }))) return;
		delete changed[source.channelId];
		told([source], Number(to));
	}

	let chooser = $state<HTMLSelectElement>();
	$effect(() => shortcuts.register([{ keys: ['M'], label: m.adminCollectorsMoveSelected }]));
	function onkeydown(event: KeyboardEvent) {
		// A ticked box keeps the focus, and letters mean nothing to it.
		const box = event.target instanceof HTMLInputElement && event.target.type === 'checkbox';
		const plain = box && !event.ctrlKey && !event.metaKey && !event.altKey;
		if ((plain ? event.key.toLowerCase() : pageKey(event)) !== 'm' || !picked.length) return;
		event.preventDefault();
		chooser?.focus();
	}

	// The bar lies where notices and the button back to the top would be.
	let height = $state(0);
	$effect(() => {
		if (!picked.length) return;
		const root = document.documentElement.style;
		root.setProperty('--dock-height', `${height + 12}px`);
		return () => root.removeProperty('--dock-height');
	});

	const DAY = 86_400;
	/** Said only where a source was not read for longer than the daily crawl takes to come round. */
	function unread({ active, crawledAt }: SourceRow): string {
		if (!active) return '';
		if (crawledAt == null) return m.adminCollectorsNeverRead();
		if (now / 1000 - crawledAt < 2 * DAY) return '';
		return m.adminCollectorsLastRead({ ago: ago(crawledAt * 1000, now, locale) });
	}
</script>

<svelte:window {onkeydown} />

<form method="POST" action="?/assign" use:enhance={bulk}>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -- wide table scrolls here -->
	<div
		class={['admin-stack', loading && 'is-loading']}
		role="region"
		aria-labelledby="sources"
		aria-busy={loading}
		tabindex="0"
	>
		{#if accounts.length}
			<label class="every">
				{@render tickAll()}
				{m.adminCollectorsSelectAll()}
			</label>
		{/if}
		<table class="admin-table">
			<thead>
				<tr>
					{#if accounts.length}
						<th scope="col" class="tick">
							<label class="box">
								<span class="sr-only">{m.adminCollectorsSelectAll()}</span>
								{@render tickAll()}
							</label>
						</th>
					{/if}
					<th scope="col">{m.adminCollectorsSource()}</th>
					<th scope="col">{m.adminCollectorsState()}</th>
					<th scope="col" class="text-right">{m.adminCollectorsSubscribers()}</th>
					<th scope="col" class="text-right">{m.adminCollectorsPerDay()}</th>
					<th scope="col">{m.adminCollectorsAccount()}</th>
				</tr>
			</thead>
			<tbody>
				{#each list.sources as source (source.channelId)}
					{const id = $derived(source.channelId)}
					{const own = $derived(String(source.apiId ?? ''))}
					{const to = $derived(changed[id] ?? own)}
					{const other = $derived(
						to === own ? undefined : accounts.find(({ apiId }) => String(apiId) === to)
					)}
					{const late = $derived(unread(source))}
					<tr class={[picked.includes(id) && 'is-picked']}>
						{#if accounts.length}
							<td class="tick">
								<label class="box">
									<span class="sr-only">{m.adminCollectorsSelect({ name: label(source) })}</span>
									<input
										type="checkbox"
										name="channel"
										value={id}
										checked={picked.includes(id)}
										onclick={(event) => tick(event, id)}
									/>
								</label>
							</td>
						{/if}
						<td class="source">
							<strong><Marked text={label(source)} query={filters.q} /></strong>
							<span class="ids">
								{#if source.username}
									<a
										href="https://t.me/{source.username}"
										target="_blank"
										rel="noopener noreferrer"
										title={m.adminCollectorsOpen({ name: `@${source.username}` })}
									>
										@<Marked text={source.username} query={filters.q} />
									</a>
								{:else}
									<span>{m.adminCollectorsPrivate()}</span>
								{/if}
								<span><Marked text={String(id)} query={filters.q} /></span>
							</span>
						</td>
						<td class="state">
							{#if source.missing}
								<span class="admin-pill" data-tone="warn">{m.adminCollectorsMissing()}</span>
							{/if}
							{#if !source.active}
								<span class="admin-pill">{m.adminCollectorsInactive()}</span>
							{:else if !source.missing}
								<span class="text-xs text-[var(--muted)]">{m.adminCollectorsActive()}</span>
							{/if}
							{#if late}<span class="block text-xs text-[var(--muted)]">{late}</span>{/if}
						</td>
						<td class="count" data-label={m.adminCollectorsSubscribers()}>
							{source.subscribers === null ? '—' : full(source.subscribers, locale)}
						</td>
						<td class="count" data-label={m.adminCollectorsPerDay()}>
							{source.postsPerDay === null
								? '—'
								: full(Math.round(source.postsPerDay * 10) / 10, locale)}
						</td>
						<td class="account">
							{#if accounts.length}
								<span class="flex items-center gap-1.5">
									<label class="min-w-0 grow">
										<span class="sr-only">{m.adminCollectorsMoveTo({ name: label(source) })}</span>
										<select
											name="to-{id}"
											class="admin-input"
											value={to}
											onchange={(event) => (changed[id] = event.currentTarget.value)}
										>
											{#if source.apiId === null}
												<option value="">{m.adminCollectorsNoAccount()}</option>
											{:else if !names.has(source.apiId)}
												<option value={own}>{own}</option>
											{/if}
											{#each accounts as account (account.apiId)}
												<option value={String(account.apiId)}>{account.name}</option>
											{/each}
										</select>
									</label>
									<button
										type="submit"
										class={['mn-button is-main one', other && 'is-ready']}
										formaction="?/move"
										formnovalidate
										name="move"
										value={id}
										aria-disabled={sender.busy !== null}
										onclick={(event) => {
											event.preventDefault();
											void moveOne(source);
										}}
									>
										{m.adminCollectorsMove()}
									</button>
								</span>
								{#if other}
									{const left = $derived(room(other))}
									<span class="mt-1 block text-xs text-[var(--muted)]" role="status">
										{other.healthy
											? left === null
												? ''
												: m.adminSlotsFree({ count: full(freeSlots(other) ?? 0, locale) })
											: m.adminCollectorsTargetSilent({ name: other.name })}
									</span>
								{/if}
							{:else}
								{own || m.adminCollectorsNoAccount()}
							{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	{#if accounts.length}
		<div
			class={['bulk', picked.length > 0 && 'is-on']}
			role="group"
			aria-label={m.adminCollectorsMoveSelected()}
			bind:offsetHeight={height}
		>
			<div class="what">
				{#if picked.length}
					<p class="flex flex-wrap items-center gap-x-3">
						<strong class="text-[var(--strong)]" aria-live="polite">
							{m.adminCollectorsSelected({ count: full(picked.length, locale) })}
						</strong>
						<button type="button" class="clear" onclick={() => (picked = [])}>
							<IconX class="size-4" aria-hidden="true" />
							{m.selectClear()}
						</button>
					</p>
				{:else}
					<p class="flex gap-2">
						<IconListChecks class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
						<span>
							{m.adminCollectorsPick()}
							<span class="shift">{m.adminCollectorsShift()}</span>
						</span>
					</p>
				{/if}
			</div>
			<div class="where">
				<label class="min-w-0 grow">
					<span class="sr-only">{m.adminCollectorsMoveSelected()}</span>
					<select
						name="apiId"
						class="admin-input"
						bind:this={chooser}
						value={target}
						onchange={(event) => (wanted = event.currentTarget.value)}
					>
						<option value="">{m.adminCollectorsChooseAccount()}</option>
						{#each targets as account (account.apiId)}
							{const free = $derived(freeSlots(account))}
							<option value={String(account.apiId)}>
								{account.name}{free === null
									? ''
									: ` · ${m.adminSlotsFree({ count: full(free, locale) })}`}
							</option>
						{/each}
					</select>
				</label>
				<button type="submit" class="mn-button is-main" aria-disabled={sender.busy !== null}>
					<IconArrowRightLeft class="size-4" aria-hidden="true" />
					{m.adminCollectorsMove()}
				</button>
			</div>
			{#if plan && goal}
				<div class="then" role="status">
					{#if !plan.moving}
						<p>{m.adminCollectorsAlready({ name: goal.name })}</p>
					{:else}
						<p>
							{#if plan.slots && plan.slots.after > plan.slots.before}
								{m.adminCollectorsSlotsThen({
									name: goal.name,
									before: full(plan.slots.before, locale),
									after: full(plan.slots.after, locale),
									limit: full(plan.slots.limit, locale)
								})}
							{/if}
							{#if !goal.healthy}
								{m.adminCollectorsTargetSilent({ name: goal.name })}
							{:else if plan.minutes}
								{m.adminCollectorsJoinTime({ time: span(plan.minutes * 60, locale) })}
							{/if}
						</p>
						{#if plan.tooMany || plan.byHand}
							<p class="flex gap-1.5 font-semibold text-[var(--strong)]" data-tone="warn">
								<IconTriangleAlert
									class="mt-0.5 size-3.5 shrink-0 text-[var(--tone)]"
									aria-hidden="true"
								/>
								<span>
									{#if plan.tooMany}
										{m.adminCollectorsNoRoom({ count: full(plan.tooMany, locale) })}
									{/if}
									{#if plan.byHand}
										{m.adminCollectorsByHand({ count: full(plan.byHand, locale) })}
									{/if}
								</span>
							</p>
						{/if}
					{/if}
				</div>
			{/if}
		</div>
	{/if}
</form>
<ActionNotice result={sender.outcome(result)} />

{#snippet tickAll()}
	<input
		type="checkbox"
		checked={all}
		indeterminate={picked.length > 0 && !all}
		onchange={(event) => (picked = event.currentTarget.checked ? [...ids] : [])}
	/>
{/snippet}

<style>
	.admin-stack {
		transition: opacity 150ms ease;
	}
	.is-loading {
		opacity: 0.55;
	}
	.box {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		cursor: pointer;
	}
	input[type='checkbox'] {
		width: 1.125rem;
		height: 1.125rem;
		cursor: pointer;
		accent-color: var(--accent);
	}
	.tick {
		width: 2.75rem;
		padding: 0 0 0 0.25rem;
	}
	.every {
		display: none;
	}
	tbody tr {
		transition: background-color 150ms ease;
	}
	tbody tr:hover {
		background: color-mix(in oklab, var(--bg-2) 60%, transparent);
	}
	tbody .is-picked,
	tbody .is-picked:hover {
		background: var(--accent-soft);
	}
	.source {
		max-width: 20rem;
	}
	.source strong {
		display: block;
		font-weight: 600;
		overflow-wrap: anywhere;
		color: var(--strong);
	}
	.ids {
		display: flex;
		flex-wrap: wrap;
		column-gap: 0.625rem;
		font-family: var(--font-mono, monospace);
		font-size: 0.6875rem;
		overflow-wrap: anywhere;
		color: var(--muted);
	}
	.ids a {
		position: relative;
		color: var(--accent);
	}
	.ids a::after {
		content: '';
		position: absolute;
		inset: -0.3rem -0.25rem;
	}
	/* One link in a row, with only text around it. */
	@media (pointer: coarse) {
		.ids a::after {
			inset: -0.875rem -0.5rem;
		}
	}
	.ids a:hover {
		text-decoration: underline;
		text-underline-offset: 2px;
	}
	.count {
		text-align: right;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	.account {
		width: 15rem;
	}
	/* Fifty fields below each other are noise: they look like text until somebody comes near. */
	.account select {
		min-height: 2.5rem;
		padding-block: 0.25rem;
		transition: border-color 150ms ease;
	}
	.account select:not(:hover, :focus-visible) {
		border-color: transparent;
		background: transparent;
	}
	.one {
		min-height: 2.5rem;
		padding-inline: 0.875rem;
		transition:
			opacity 150ms ease,
			transform 150ms ease;
	}
	/* Without scripts every row keeps its button. */
	@media (scripting: enabled) {
		.one:not(.is-ready) {
			visibility: hidden;
			opacity: 0;
			transform: translateX(-0.375rem);
		}
		.bulk:not(.is-on) .where {
			display: none;
		}
	}

	.bulk {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.375rem 1rem;
		margin-top: 0.75rem;
		border: 1px solid transparent;
		border-radius: 1.125rem;
		padding: 0.625rem 0.875rem;
		font-size: 0.8125rem;
		color: var(--muted);
	}
	.bulk.is-on {
		position: sticky;
		bottom: calc(env(safe-area-inset-bottom) + 0.75rem);
		z-index: 30;
		border-color: color-mix(in oklab, var(--accent) 45%, var(--line));
		background: var(--card);
		box-shadow: 0 10px 34px rgb(0 0 0 / 0.22);
		color: var(--ink);
	}
	.what strong {
		font-size: 0.9375rem;
	}
	.where {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.where select {
		min-width: 13rem;
		text-overflow: ellipsis;
	}
	.then {
		grid-column: 1 / -1;
		line-height: 1.45;
	}
	.clear {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		font-weight: 700;
		color: var(--accent);
	}
	.clear::after {
		content: '';
		position: absolute;
		inset: -0.75rem -0.375rem;
	}
	.clear:hover {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	@media (hover: none) {
		.shift {
			display: none;
		}
	}
	@media (width < 40rem) {
		.bulk {
			grid-template-columns: minmax(0, 1fr);
		}
		.where select {
			min-width: 0;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.bulk.is-on {
			animation: rise 200ms ease-out;
		}
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(0.75rem);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.one {
			transition: none;
		}
	}

	@container admin-stack (width < 40rem) {
		.every {
			display: flex;
			align-items: center;
			gap: 0.75rem;
			min-height: 2.75rem;
			border-bottom: 1px solid var(--line);
			background: var(--bg-2);
			padding-inline: 0.875rem;
			font-size: 0.8125rem;
			font-weight: 600;
			color: var(--ink);
			cursor: pointer;
		}
		tbody tr {
			align-items: flex-start;
			padding: 0.5rem 0.875rem 0.5rem 0;
		}
		/* The first cell of a stacked table takes a line of its own; this one does not. */
		.admin-stack td.tick {
			flex: none;
			width: 2.75rem;
			margin-right: -1rem;
		}
		td.source {
			flex: 1 1 calc(100% - 9rem);
			max-width: calc(100% - 2.75rem);
			padding-top: 0.625rem;
		}
		td.state {
			padding-top: 0.75rem;
		}
		/* Below the name, not below the box. */
		td.count {
			padding-left: 0;
			text-align: left;
		}
		td.count:nth-of-type(4) {
			margin-left: 2.75rem;
		}
		td.account {
			flex: 1 1 100%;
			width: auto;
			padding-left: 2.75rem;
		}
		.account select:not(:hover, :focus-visible) {
			border-color: var(--line);
			background: var(--bg-2);
		}
		@media (scripting: enabled) {
			.one:not(.is-ready) {
				display: none;
			}
		}
	}
</style>
