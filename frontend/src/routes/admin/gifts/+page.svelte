<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import IconGift from '~icons/lucide/gift';
	import IconTicket from '~icons/lucide/ticket';
	import FilterChips from '#lib/FilterChips.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import AdminCard from '#lib/admin/AdminCard.svelte';
	import AdminListToolbar from '#lib/admin/AdminListToolbar.svelte';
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
				<p class="rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">{m.adminGiftsListEmpty()}</p>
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

				<AdminListToolbar
					bind:query
					onsubmit={submit}
					maxlength={64}
					label={m.adminGiftsSearch()}
					found={waiting
						? m.adminUsersAsking()
						: m.toolsCount({ count: shown.length, total: rows.length })}
					{orders}
					bind:order
					inline
					{waiting}
					empty={shown.length === 0}
					noMatch={m.adminGiftNoMatch()}
					{reset}
				>
					{#snippet filters()}
						<FilterChips options={states} bind:value={status} label={m.adminGiftsStatus()} small />
					{/snippet}
					{#snippet notice()}
						{#if loaded.cut && !query.trim()}
							<p class="mt-2 text-xs text-muted">
								{m.adminGiftsCut({ count: full(rows.length, locale) })}
							</p>
						{/if}
					{/snippet}
					<!-- svelte-ignore a11y_no_noninteractive_tabindex -- wide table scrolls here -->
					<div
						class="@container mt-3 overflow-x-auto overscroll-x-contain rounded-xl border border-line bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
						role="region"
						aria-labelledby="codes"
						tabindex="0"
					>
						<table class="w-full border-collapse text-left text-sm @max-[40rem]:block">
							<thead class="@max-[40rem]:block @max-[40rem]:sr-only">
								<tr>
									<SortHead
										column="code"
										label={m.adminGiftsCodeLabel()}
										first={GIFT_COLUMNS.code.first}
										bind:order
									/>
									<th
										class="whitespace-nowrap bg-page-2 px-3 py-2 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
										scope="col">{m.adminGiftsKind()}</th
									>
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
									<th
										class="whitespace-nowrap bg-page-2 px-3 py-2 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
										scope="col"><span class="sr-only">{m.adminCopyLink()}</span></th
									>
								</tr>
							</thead>
							<tbody class="@max-[40rem]:block [&>tr+tr]:border-t [&>tr+tr]:border-line">
								{#each shown as gift (gift.code)}
									<tr
										class={[
											"relative transition-colors duration-150 ease-[ease] hover:bg-page-2 has-[a:focus-visible]:bg-page-2 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-[-2px] has-[a:focus-visible]:outline-accent [&_a]:after:absolute [&_a]:after:inset-0 [&_a]:after:content-[''] [&_a]:focus-visible:outline-none @max-[40rem]:grid @max-[40rem]:grid-cols-[minmax(0,1fr)_auto] @max-[40rem]:items-start @max-[40rem]:gap-x-4 @max-[40rem]:gap-y-1.5 @max-[40rem]:px-3.5 @max-[40rem]:py-3",
											gift.code === fresh && 'motion-safe:animate-[gift-fresh_2.4s_ease-out]'
										]}
									>
										<td
											class="px-3 py-2 align-middle @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0"
										>
											<a
												class="font-mono font-bold [overflow-wrap:anywhere] text-strong"
												href="/admin/gifts/{gift.code}"><Marked text={gift.code} {query} /></a
											>
											<time
												class="mt-[0.15rem] block text-xs text-muted"
												datetime={new Date(gift.createdAt).toISOString()}
												title={formatDateTime(gift.createdAt)}
											>
												{ago(gift.createdAt, data.checkedAt, locale)}
											</time>
										</td>
										<td
											class="px-3 py-2 align-middle text-ink @max-[40rem]:col-span-full @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0"
										>
											{giftName(gift.kind)}
											{#if gift.kind !== 'reset'}<span class="whitespace-nowrap"
													>· {daysText(gift.days)}</span
												>{/if}
										</td>
										<td
											class="min-w-32 px-3 py-2 align-middle tabular-nums text-muted @max-[40rem]:col-span-full @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0"
										>
											<span class="whitespace-nowrap">
												<strong class="text-strong">{full(gift.uses, locale)}</strong>
												/ {gift.maxUses ? full(gift.maxUses, locale) : m.adminGiftsUnlimited()}
											</span>
											{#if gift.maxUses > 1}
												<span
													class="relative mt-[0.3rem] block h-1.5 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--tone,var(--accent))_16%,var(--card))]"
													data-tone={gift.soon ? 'warn' : undefined}
												>
													<span
														class="block h-full rounded-[inherit] bg-[var(--tone,var(--accent))] transition-[width] duration-200 ease-[ease] motion-reduce:transition-none"
														style:width="{Math.min(1, gift.uses / gift.maxUses) * 100}%"
													></span>
												</span>
											{/if}
										</td>
										<td
											class="px-3 py-2 align-middle @max-[40rem]:col-span-full @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0"
										>
											<span
												class="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--tone,var(--muted))_13%,transparent)] px-2 py-0.5 text-[0.7rem] font-bold whitespace-nowrap text-[var(--tone-ink,var(--muted))]"
												data-tone={tone(gift)}
											>
												{giftStateName(gift.status)}
											</span>
											<span
												class="mt-[0.15rem] block text-xs text-muted @max-[40rem]:inline @max-[40rem]:ml-[0.35rem]"
												title={formatDateTime(gift.validUntil)}>{next(gift)}</span
											>
										</td>
										<td
											class="w-[1%] px-3 py-2 text-right align-middle @max-[40rem]:col-start-2 @max-[40rem]:row-start-1 @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:w-auto @max-[40rem]:p-0"
										>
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
				</AdminListToolbar>
			{/if}
		{/snippet}
	</AdminCard>
</div>

<style>
	@keyframes -global-gift-fresh {
		from {
			background: color-mix(in oklab, var(--accent) 22%, transparent);
		}
	}
</style>
