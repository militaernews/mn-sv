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
		class={[
			'@container overflow-x-auto overscroll-x-contain rounded-xl border border-line bg-card transition-opacity duration-150 ease-[ease] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
			loading && 'opacity-55'
		]}
		role="region"
		aria-labelledby="sources"
		aria-busy={loading}
		tabindex="0"
	>
		{#if accounts.length}
			<label
				class="hidden @max-[40rem]:flex @max-[40rem]:min-h-11 @max-[40rem]:cursor-pointer @max-[40rem]:items-center @max-[40rem]:gap-3 @max-[40rem]:border-b @max-[40rem]:border-line @max-[40rem]:bg-page-2 @max-[40rem]:px-3.5 @max-[40rem]:text-[0.8125rem] @max-[40rem]:font-semibold @max-[40rem]:text-ink"
			>
				{@render tickAll()}
				{m.adminCollectorsSelectAll()}
			</label>
		{/if}
		<table class="w-full border-collapse text-left text-sm @max-[40rem]:block">
			<thead class="@max-[40rem]:block @max-[40rem]:sr-only">
				<tr>
					{#if accounts.length}
						<th
							scope="col"
							class="w-11 whitespace-nowrap bg-page-2 py-2 pr-0 pl-1 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
						>
							<label class="grid size-11 cursor-pointer place-items-center">
								<span class="sr-only">{m.adminCollectorsSelectAll()}</span>
								{@render tickAll()}
							</label>
						</th>
					{/if}
					<th
						scope="col"
						class="whitespace-nowrap bg-page-2 px-3 py-2 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
						>{m.adminCollectorsSource()}</th
					>
					<th
						scope="col"
						class="whitespace-nowrap bg-page-2 px-3 py-2 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
						>{m.adminCollectorsState()}</th
					>
					<th
						scope="col"
						class="whitespace-nowrap bg-page-2 px-3 py-2 text-right align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
						>{m.adminCollectorsSubscribers()}</th
					>
					<th
						scope="col"
						class="whitespace-nowrap bg-page-2 px-3 py-2 text-right align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
						>{m.adminCollectorsPerDay()}</th
					>
					<th
						scope="col"
						class="whitespace-nowrap bg-page-2 px-3 py-2 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
						>{m.adminCollectorsAccount()}</th
					>
				</tr>
			</thead>
			<tbody class="@max-[40rem]:block [&>tr+tr]:border-t [&>tr+tr]:border-line">
				{#each list.sources as source (source.channelId)}
					{const id = $derived(source.channelId)}
					{const own = $derived(String(source.apiId ?? ''))}
					{const to = $derived(changed[id] ?? own)}
					{const other = $derived(
						to === own ? undefined : accounts.find(({ apiId }) => String(apiId) === to)
					)}
					{const late = $derived(unread(source))}
					<tr
						class={[
							'@max-[40rem]:flex @max-[40rem]:flex-wrap @max-[40rem]:items-start @max-[40rem]:gap-x-4 @max-[40rem]:gap-y-1.5 @max-[40rem]:py-2 @max-[40rem]:pr-3.5 @max-[40rem]:pl-0 transition-colors duration-150 ease-[ease]',
							picked.includes(id)
								? 'bg-accent-soft hover:bg-accent-soft'
								: 'hover:bg-[color-mix(in_oklab,var(--bg-2)_60%,transparent)]'
						]}
					>
						{#if accounts.length}
							<td
								class="w-11 py-2 pr-0 pl-1 align-middle @max-[40rem]:flex-none @max-[40rem]:w-11 @max-[40rem]:p-0 @max-[40rem]:-mr-4"
							>
								<label class="grid size-11 cursor-pointer place-items-center">
									<span class="sr-only">{m.adminCollectorsSelect({ name: label(source) })}</span>
									<input
										class="size-[1.125rem] cursor-pointer accent-[var(--accent)]"
										type="checkbox"
										name="channel"
										value={id}
										checked={picked.includes(id)}
										onclick={(event) => tick(event, id)}
									/>
								</label>
							</td>
						{/if}
						<td
							class="max-w-xs px-3 py-2 align-middle @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:max-w-[calc(100%_-_2.75rem)] @max-[40rem]:flex-[1_1_calc(100%_-_9rem)] @max-[40rem]:px-0 @max-[40rem]:pb-0 @max-[40rem]:pt-2.5"
						>
							<strong class="block font-semibold [overflow-wrap:anywhere] text-strong"
								><Marked text={label(source)} query={filters.q} /></strong
							>
							<span
								class="flex flex-wrap gap-x-2.5 font-mono text-[0.6875rem] [overflow-wrap:anywhere] text-muted"
							>
								{#if source.username}
									<a
										class="relative text-accent after:absolute after:inset-x-[-0.25rem] after:inset-y-[-0.3rem] after:content-[''] hover:underline hover:underline-offset-2 [@media(pointer:coarse)]:after:inset-x-[-0.5rem] [@media(pointer:coarse)]:after:inset-y-[-0.875rem]"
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
						<td
							class="px-3 py-2 align-middle @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:px-0 @max-[40rem]:pb-0 @max-[40rem]:pt-3"
						>
							{#if source.missing}
								<span
									class="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--tone,var(--muted))_13%,transparent)] px-2 py-0.5 text-[0.7rem] font-bold whitespace-nowrap text-[var(--tone-ink,var(--muted))]"
									data-tone="warn">{m.adminCollectorsMissing()}</span
								>
							{/if}
							{#if !source.active}
								<span
									class="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--tone,var(--muted))_13%,transparent)] px-2 py-0.5 text-[0.7rem] font-bold whitespace-nowrap text-[var(--tone-ink,var(--muted))]"
									>{m.adminCollectorsInactive()}</span
								>
							{:else if !source.missing}
								<span class="text-xs text-muted">{m.adminCollectorsActive()}</span>
							{/if}
							{#if late}<span class="block text-xs text-muted">{late}</span>{/if}
						</td>
						<td
							class={[
								"px-3 py-2 text-right align-middle whitespace-nowrap tabular-nums @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0 @max-[40rem]:text-left @max-[40rem]:text-[0.8125rem] @max-[40rem]:before:text-muted @max-[40rem]:before:content-[attr(data-label)_':_']",
								accounts.length && '@max-[40rem]:ml-11'
							]}
							data-label={m.adminCollectorsSubscribers()}
						>
							{source.subscribers === null ? '—' : full(source.subscribers, locale)}
						</td>
						<td
							class={[
								"px-3 py-2 text-right align-middle whitespace-nowrap tabular-nums @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0 @max-[40rem]:text-left @max-[40rem]:text-[0.8125rem] @max-[40rem]:before:text-muted @max-[40rem]:before:content-[attr(data-label)_':_']",
								!accounts.length && '@max-[40rem]:ml-11'
							]}
							data-label={m.adminCollectorsPerDay()}
						>
							{source.postsPerDay === null
								? '—'
								: full(Math.round(source.postsPerDay * 10) / 10, locale)}
						</td>
						<td
							class="w-60 px-3 py-2 align-middle @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:w-auto @max-[40rem]:flex-[1_1_100%] @max-[40rem]:px-0 @max-[40rem]:pb-0 @max-[40rem]:pt-0 @max-[40rem]:pl-11"
						>
							{#if accounts.length}
								<span class="flex items-center gap-1.5">
									<label class="min-w-0 grow">
										<span class="sr-only">{m.adminCollectorsMoveTo({ name: label(source) })}</span>
										<select
											name="to-{id}"
											class="min-h-10 w-full min-w-0 rounded-xl border border-transparent bg-transparent px-3 py-1 text-base text-ink transition-colors duration-150 ease-[ease] hover:border-line hover:bg-page-2 focus-visible:border-line focus-visible:bg-page-2 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent @max-[40rem]:border-line @max-[40rem]:bg-page-2"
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
										class={[
											'btn btn-primary h-auto min-h-10 rounded-full border-transparent px-3.5 text-sm font-bold shadow-none transition-[opacity,transform] duration-150 ease-[ease] active:scale-[0.97] motion-reduce:active:scale-100 motion-reduce:transition-none disabled:pointer-events-none disabled:opacity-55',
											!other &&
												'[@media(scripting:enabled)]:invisible [@media(scripting:enabled)]:opacity-0 [@media(scripting:enabled)]:-translate-x-1.5 @max-[40rem]:[@media(scripting:enabled)]:hidden'
										]}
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
									<span class="mt-1 block text-xs text-muted" role="status">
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
			class={[
				'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 mt-3 rounded-card border px-3.5 py-2.5 text-[0.8125rem] max-[40rem]:grid-cols-[minmax(0,1fr)]',
				picked.length > 0
					? 'sticky bottom-[calc(env(safe-area-inset-bottom)_+_0.75rem)] z-30 border-[color-mix(in_oklab,var(--accent)_45%,var(--line))] bg-card text-ink shadow-[0_10px_34px_rgb(0_0_0/0.22)] motion-safe:animate-[source-bulk-rise_200ms_ease-out]'
					: 'border-transparent text-muted'
			]}
			role="group"
			aria-label={m.adminCollectorsMoveSelected()}
			bind:offsetHeight={height}
		>
			<div>
				{#if picked.length}
					<p class="flex flex-wrap items-center gap-x-3">
						<strong class="text-[0.9375rem] text-strong" aria-live="polite">
							{m.adminCollectorsSelected({ count: full(picked.length, locale) })}
						</strong>
						<button
							type="button"
							class="relative inline-flex items-center gap-1 font-bold text-accent after:absolute after:inset-x-[-0.375rem] after:inset-y-[-0.75rem] after:content-[''] hover:underline hover:underline-offset-[3px]"
							onclick={() => (picked = [])}
						>
							<IconX class="size-4" aria-hidden="true" />
							{m.selectClear()}
						</button>
					</p>
				{:else}
					<p class="flex gap-2">
						<IconListChecks class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
						<span>
							{m.adminCollectorsPick()}
							<span class="[@media(hover:none)]:hidden">{m.adminCollectorsShift()}</span>
						</span>
					</p>
				{/if}
			</div>
			<div
				class={[
					'flex items-center gap-2',
					picked.length === 0 && '[@media(scripting:enabled)]:hidden'
				]}
			>
				<label class="min-w-0 grow">
					<span class="sr-only">{m.adminCollectorsMoveSelected()}</span>
					<select
						name="apiId"
						class="w-full min-h-11 min-w-52 rounded-xl border border-line bg-page-2 px-3 py-2 text-base text-ellipsis text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent max-[40rem]:min-w-0"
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
				<button
					type="submit"
					class="btn btn-primary h-auto min-h-11 rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
					aria-disabled={sender.busy !== null}
				>
					<IconArrowRightLeft class="size-4" aria-hidden="true" />
					{m.adminCollectorsMove()}
				</button>
			</div>
			{#if plan && goal}
				<div class="col-span-full leading-[1.45]" role="status">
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
							<p class="flex gap-1.5 font-semibold text-strong" data-tone="warn">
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
		class="size-[1.125rem] cursor-pointer accent-[var(--accent)]"
		type="checkbox"
		checked={all}
		indeterminate={picked.length > 0 && !all}
		onchange={(event) => (picked = event.currentTarget.checked ? [...ids] : [])}
	/>
{/snippet}

<style>
	@keyframes -global-source-bulk-rise {
		from {
			opacity: 0;
			transform: translateY(0.75rem);
		}
	}
</style>
