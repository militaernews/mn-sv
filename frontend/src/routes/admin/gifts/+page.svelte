<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import IconGift from '~icons/lucide/gift';
	import IconTicket from '~icons/lucide/ticket';
	import FilterChips from '#lib/FilterChips.svelte';
	import SearchField from '#lib/SearchField.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import AdminCard from '#lib/admin/AdminCard.svelte';
	import CopyButton from '#lib/admin/CopyButton.svelte';
	import GiftMaker from '#lib/admin/GiftMaker.svelte';
	import Marked from '#lib/admin/Marked.svelte';
	import PageHead from '#lib/admin/PageHead.svelte';
	import SortHead from '#lib/admin/SortHead.svelte';
	import Stat from '#lib/admin/Stat.svelte';
	import {
		GIFT_COLUMNS,
		GIFT_STATES,
		giftRow,
		giftTotals,
		repeatDraft,
		type GiftRow,
		type GiftStatus
	} from '#lib/admin/gifts.js';
	import { daysText, giftName, giftStateName } from '#lib/admin/labels.js';
	import { inOrder, readOrder } from '#lib/admin/order.js';
	import { covers } from '#lib/admin/people.js';
	import { askServer, followSearch, type Filters } from '#lib/admin/search.js';
	import type { AdminActionResult } from '#lib/admin/section.js';
	import { Sender } from '#lib/admin/send.svelte.js';
	import { ago } from '#lib/convert/time.js';
	import { formatDateTime } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const asked = untrack(() => page.url.searchParams);
	const locale = $derived(localeState.value);
	const sender = new Sender();

	const rows = $derived(
		data.gifts.ok ? data.gifts.data.map((gift) => giftRow(gift, data.checkedAt)) : []
	);
	const totals = $derived(giftTotals(rows));

	// Another code like one that exists, or one with a name that is still free.
	const model = untrack(() => rows.find(({ code }) => code === asked.get('like')));
	const start = untrack(() => model && repeatDraft(model, data.checkedAt));
	const named = /^[A-Za-z0-9_-]{4,64}$/.test(asked.get('code') ?? '') ? asked.get('code')! : '';
	/** The code that was made last, so that the eye finds it in the list. */
	let fresh = $state('');

	let query = $state(untrack(() => data.q));
	let status = $state<GiftStatus | 'all'>(
		GIFT_STATES.find((name) => name === asked.get('status')) ?? 'all'
	);
	let order = $state(readOrder(asked.get('sort'), GIFT_COLUMNS, 'created'));

	const loaded = $derived({
		rows: [],
		query: data.q,
		cut: data.gifts.ok && data.gifts.data.length >= data.limit
	});
	/** The list was cut, so a code that is not here may still exist: the server has to look. */
	const waiting = $derived(data.gifts.ok && !covers(loaded, query));
	const found = $derived.by(() => {
		const wanted = query.trim().toLowerCase();
		return rows.filter(({ code }) => code.toLowerCase().includes(wanted));
	});
	const states = $derived([
		{ id: 'all' as const, label: m.nmFilterAll(), count: found.length },
		...GIFT_STATES.map((id) => ({
			id,
			label: giftStateName(id),
			count: found.filter((gift) => gift.status === id).length
		})).filter(({ id, count }) => count > 0 || id === status)
	]);
	const shown = $derived(
		inOrder(
			found.filter((gift) => status === 'all' || gift.status === status),
			order,
			GIFT_COLUMNS,
			locale
		)
	);
	const orders = [
		{ id: 'created', label: m.adminGiftsCreatedAt },
		{ id: 'ends', label: m.adminGiftEnd },
		{ id: 'claims', label: m.adminGiftsUses },
		{ id: 'code', label: m.adminGiftsCodeLabel }
	];

	const filters = $derived({
		q: [query.trim(), ''],
		status: [status, 'all'],
		sort: [order, 'created']
	} satisfies Filters);
	$effect(() => followSearch(filters, waiting));

	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (waiting) void askServer(filters);
		else if (query.trim() && shown[0]) void goto(`/admin/gifts/${shown[0].code}`);
	}
	function reset() {
		query = '';
		status = 'all';
	}

	const tone = (gift: GiftRow) =>
		gift.soon
			? 'warn'
			: gift.status === 'active'
				? 'ok'
				: gift.status === 'scheduled'
					? 'info'
					: undefined;
	/** What comes next, or what happened last. */
	function next(gift: GiftRow): string {
		const when = (at: number) => ago(at, data.checkedAt, locale);
		if (gift.status === 'scheduled') return m.adminGiftStarts({ when: when(gift.validFrom ?? 0) });
		if (gift.status === 'expired') return m.adminGiftEnded({ when: when(gift.validUntil ?? 0) });
		if (gift.status === 'used-up')
			return gift.lastClaimAt ? `${m.adminGiftsLastClaim()}: ${when(gift.lastClaimAt)}` : '';
		return gift.validUntil
			? m.adminInviteEnds({ when: when(gift.validUntil) })
			: m.adminGiftNoEnd();
	}
</script>

<SeoHead title={m.adminNavGifts()} description={m.adminGiftsText()} path="/admin/gifts" />

<PageHead title={m.adminNavGifts()} text={m.adminGiftsText()} at={data.checkedAt} />

<div class="space-y-4">
	<AdminCard title={m.adminGiftsCreate()} icon={IconGift} id="create">
		{#snippet children()}
			<GiftMaker
				codes={rows}
				limit={data.proLimit}
				result={form as AdminActionResult | null}
				{start}
				{named}
				{sender}
				onmade={(code) => (fresh = code)}
			/>
		{/snippet}
	</AdminCard>

	<AdminCard
		title={m.adminGiftsList()}
		icon={IconTicket}
		description={m.adminGiftsListText()}
		section={data.gifts}
		id="codes"
	>
		{#snippet children()}
			{#if rows.length === 0 && !data.q}
				<p class="admin-empty">{m.adminGiftsListEmpty()}</p>
			{:else}
				{#if !data.q}
					<div class="mb-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
						<Stat label={m.adminGiftRunning()} value={totals.active} />
						<Stat
							label={m.adminGiftPlaces()}
							value={totals.left}
							hint={totals.open ? m.adminGiftUnlimitedToo({ count: totals.open }) : undefined}
						/>
						<Stat label={m.adminGiftsUses()} value={totals.claims} />
						<Stat label={m.adminGiftsDaysGranted()} value={totals.days} />
					</div>
				{/if}

				<!-- Without scripts the form asks the server for the search. -->
				<form method="GET" role="search" onsubmit={submit}>
					<SearchField
						bind:value={query}
						name="q"
						maxlength={64}
						label={m.adminGiftsSearch()}
						found={waiting
							? m.adminUsersAsking()
							: m.toolsCount({ count: shown.length, total: rows.length })}
					/>
				</form>
				<div class="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
					<div class="min-w-0">
						<FilterChips options={states} bind:value={status} label={m.adminGiftsStatus()} small />
					</div>
					<label class="order">
						<span>{m.nmSortLabel()}</span>
						<select class="admin-input" bind:value={order}>
							{#each orders as { id, label } (id)}<option value={id}>{label()}</option>{/each}
							{#if order.startsWith('-')}
								{const turned = $derived(orders.find(({ id }) => `-${id}` === order))}
								<option value={order}>{turned?.label()} ↑</option>
							{/if}
						</select>
					</label>
				</div>
				{#if loaded.cut && !query.trim()}
					<p class="mt-2 text-xs text-[var(--muted)]">
						{m.adminGiftsCut({ count: full(rows.length, locale) })}
					</p>
				{/if}

				{#if shown.length === 0}
					<div class="admin-empty mt-3" role="status">
						<p>{waiting ? m.adminUsersAsking() : m.adminGiftNoMatch()}</p>
						{#if !waiting}
							<button type="button" class="admin-button-quiet mt-3" onclick={reset}>
								{m.nmFilterReset()}
							</button>
						{/if}
					</div>
				{:else}
					<div class="admin-stack mt-3" role="region" aria-labelledby="codes">
						<table class="admin-table">
							<thead>
								<tr>
									<SortHead
										column="code"
										label={m.adminGiftsCodeLabel()}
										first={GIFT_COLUMNS.code.first}
										bind:order
									/>
									<th scope="col">{m.adminGiftsKind()}</th>
									<SortHead
										column="claims"
										label={m.adminGiftsUses()}
										first={GIFT_COLUMNS.claims.first}
										bind:order
									/>
									<SortHead
										column="ends"
										label={m.adminGiftsStatus()}
										first={GIFT_COLUMNS.ends.first}
										bind:order
									/>
									<th scope="col"><span class="sr-only">{m.adminCopyLink()}</span></th>
								</tr>
							</thead>
							<tbody>
								{#each shown as gift (gift.code)}
									<tr class={['admin-row-link', gift.code === fresh && 'is-fresh']}>
										<td class="code">
											<a href="/admin/gifts/{gift.code}"><Marked text={gift.code} {query} /></a>
											<time
												datetime={new Date(gift.createdAt).toISOString()}
												title={formatDateTime(gift.createdAt)}
											>
												{ago(gift.createdAt, data.checkedAt, locale)}
											</time>
										</td>
										<td class="gives">
											{giftName(gift.kind)}
											{#if gift.kind !== 'reset'}<span>· {daysText(gift.days)}</span>{/if}
										</td>
										<td class="claims">
											<span class="tally">
												<strong>{full(gift.uses, locale)}</strong>
												/ {gift.maxUses ? full(gift.maxUses, locale) : m.adminGiftsUnlimited()}
											</span>
											{#if gift.maxUses > 1}
												<span class="admin-meter" data-tone={gift.soon ? 'warn' : undefined}>
													<span style:width="{Math.min(1, gift.uses / gift.maxUses) * 100}%"></span>
												</span>
											{/if}
										</td>
										<td class="state">
											<span class="admin-pill" data-tone={tone(gift)}>
												{giftStateName(gift.status)}
											</span>
											<span class="next" title={formatDateTime(gift.validUntil)}>{next(gift)}</span>
										</td>
										<td class="copy">
											<CopyButton
												text="{data.site}/gift/{gift.code}"
												label="{m.adminInvitesLink()} {gift.code}"
											/>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			{/if}
		{/snippet}
	</AdminCard>
</div>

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
	}
	.code a {
		font-family: var(--font-mono, monospace);
		font-weight: 700;
		overflow-wrap: anywhere;
		color: var(--strong);
	}
	.code time,
	.next {
		display: block;
		margin-top: 0.15rem;
		font-size: 0.75rem;
		color: var(--muted);
	}
	.gives {
		color: var(--ink);
	}
	.gives span,
	.tally {
		white-space: nowrap;
	}
	.claims {
		min-width: 8rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.claims strong {
		color: var(--strong);
	}
	.claims .admin-meter {
		display: block;
		height: 0.375rem;
		margin-top: 0.3rem;
	}
	.copy {
		width: 1%;
		text-align: right;
	}
	/* What has just been made stands out for a moment. */
	.is-fresh {
		animation: fresh 2.4s ease-out;
	}
	@keyframes fresh {
		from {
			background: color-mix(in oklab, var(--accent) 22%, transparent);
		}
	}
	@container admin-stack (width < 40rem) {
		tr.admin-row-link {
			display: grid;
			grid-template-columns: minmax(0, 1fr) auto;
			align-items: start;
		}
		.copy {
			grid-area: 1 / 2;
			width: auto;
		}
		.gives,
		.claims,
		.state {
			grid-column: 1 / -1;
		}
		.next {
			display: inline;
			margin-left: 0.35rem;
		}
	}
</style>
