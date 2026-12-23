<script lang="ts">
	import IconChartColumn from '~icons/lucide/chart-column';
	import IconGauge from '~icons/lucide/gauge';
	import IconGift from '~icons/lucide/gift';
	import IconPencil from '~icons/lucide/pencil';
	import IconPlus from '~icons/lucide/plus';
	import IconSearch from '~icons/lucide/search';
	import IconUsers from '~icons/lucide/users';
	import ProgressRing from '#lib/ProgressRing.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import ActionNotice from '#lib/admin/ActionNotice.svelte';
	import AdminCard from '#lib/admin/AdminCard.svelte';
	import BackLink from '#lib/admin/BackLink.svelte';
	import BarChart from '#lib/admin/BarChart.svelte';
	import GiftEdit from '#lib/admin/GiftEdit.svelte';
	import GiftLinks from '#lib/admin/GiftLinks.svelte';
	import GiftTicket from '#lib/admin/GiftTicket.svelte';
	import PageHead from '#lib/admin/PageHead.svelte';
	import PersonMark from '#lib/admin/PersonMark.svelte';
	import SectionProblem from '#lib/admin/SectionProblem.svelte';
	import Stat from '#lib/admin/Stat.svelte';
	import { failureCause } from '#lib/admin/failure.js';
	import {
		claimSeries,
		giftDaysGranted,
		giftFields,
		giftRow,
		outlook,
		QUICK,
		type GiftTerms
	} from '#lib/admin/gifts.js';
	import { giftStateName } from '#lib/admin/labels.js';
	import type { AdminActionResult } from '#lib/admin/section.js';
	import { Sender } from '#lib/admin/send.svelte.js';
	import { ago } from '#lib/convert/time.js';
	import { formatDateTime } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import { toasts } from '#lib/toast.svelte.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const sender = new Sender();
	const locale = $derived(localeState.value);
	const gift = $derived(data.detail.ok ? giftRow(data.detail.data.gift, data.checkedAt) : null);
	const claims = $derived(data.detail.ok ? data.detail.data.claims : []);
	const series = $derived(
		data.detail.ok ? claimSeries(data.detail.data.gift, data.detail.data.daily, data.checkedAt) : []
	);
	const over = $derived(gift?.status === 'expired' || gift?.status === 'used-up');
	const when = (at: number) => ago(at, data.checkedAt, locale);

	/** What the state means right now. */
	const stands = $derived.by(() => {
		if (!gift) return '';
		if (gift.status === 'scheduled') return m.adminGiftStarts({ when: when(gift.validFrom ?? 0) });
		if (gift.status === 'expired') return m.adminGiftEnded({ when: when(gift.validUntil ?? 0) });
		if (gift.status === 'used-up') return m.adminGiftNoPlaces();
		return gift.validUntil
			? m.adminInviteEnds({ when: when(gift.validUntil) })
			: m.adminGiftNoEnd();
	});

	/** How it goes on, from the pace of the last days. */
	const ahead = $derived.by(() => {
		const seen = gift && outlook(gift, claims, data.checkedAt);
		if (!seen) return '';
		if (seen.kind === 'quiet') return m.adminGiftQuiet();
		if (seen.kind === 'full') return m.adminGiftWillFill({ when: when(seen.at) });
		const count = full(seen.count, locale);
		return seen.kind === 'left' ? m.adminGiftWillLeave({ count }) : m.adminGiftWillReach({ count });
	});

	/** Tells about a change and offers the way back. */
	function told(text: string, before: GiftTerms) {
		const undo = async () => {
			if (await sender.post('update', giftFields(data.code, before))) toasts.show(m.adminUndone());
		};
		toasts.show(text, { action: { label: m.toastUndo(), run: () => void undo() } });
	}
	const quick = $derived.by(() => {
		if (!gift) return [];
		const now = data.checkedAt;
		return [
			{
				id: 'start',
				label: m.adminGiftStartNow(),
				said: m.adminGiftStarted(),
				change: QUICK.start
			},
			{
				id: 'longer',
				label: gift.status === 'expired' ? m.adminGiftAgain() : m.adminGiftLonger(),
				said: m.adminGiftsSaved(),
				change: QUICK.longer
			},
			{ id: 'more', label: m.adminGiftMore(), said: m.adminGiftsSaved(), change: QUICK.more },
			{ id: 'stop', label: m.adminGiftStop(), said: m.adminGiftStopped(), change: QUICK.stop }
		].filter(({ change }) => change(gift, now) !== null);
	});
	async function press({ change, said }: (typeof quick)[number]) {
		const next = gift && change(gift, Date.now());
		if (!gift || !next) return;
		const before = { ...gift };
		if (await sender.post('update', giftFields(data.code, next))) told(said, before);
	}

	const SHOWN = 10;
	let all = $state(false);
	const listed = $derived(all ? claims : claims.slice(0, SHOWN));
	const numeric = (uid: string) => /^\d+$/.test(uid);
</script>

<SeoHead
	title="{data.code} · {m.adminNavGifts()}"
	description={m.adminGiftsText()}
	path="/admin/gifts/{data.code}"
/>

<BackLink href="/admin/gifts">{m.adminPersonBack()}</BackLink>

<PageHead title={data.code} at={data.checkedAt} code>
	{#if gift}
		<a class="admin-button-quiet" href="/admin/gifts?like={encodeURIComponent(data.code)}#create">
			<IconPlus class="size-4" aria-hidden="true" />
			{m.adminGiftLike()}
		</a>
	{/if}
</PageHead>

{#if !data.detail.ok && failureCause(data.detail.error) === 'missing'}
	<div class="admin-empty">
		<p>{m.adminGiftUnknown({ code: data.code })}</p>
		<div class="mt-4 flex flex-wrap gap-2">
			<a class="admin-button" href="/admin/gifts?q={encodeURIComponent(data.code)}#codes">
				<IconSearch class="size-4" aria-hidden="true" />
				{m.adminGiftsSearch()}
			</a>
			<a class="admin-button-quiet" href="/admin/gifts?code={encodeURIComponent(data.code)}#create">
				<IconPlus class="size-4" aria-hidden="true" />
				{m.adminGiftsCreate()}
			</a>
		</div>
	</div>
{:else if !data.detail.ok}
	<SectionProblem error={data.detail.error} />
{:else if gift}
	<p class="-mt-3 mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--muted)]">
		<span
			class="admin-pill"
			data-tone={gift.soon
				? 'warn'
				: gift.status === 'active'
					? 'ok'
					: gift.status === 'scheduled'
						? 'info'
						: undefined}
		>
			{giftStateName(gift.status)}
		</span>
		{stands}
	</p>

	<div class="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[repeat(2,minmax(0,1fr))]">
		<AdminCard title={m.adminGiftHandOn()} icon={IconGift} id="voucher">
			{#snippet children()}
				<GiftTicket terms={gift} code={gift.code} {over}>
					<GiftLinks code={gift.code} url={data.url} />
				</GiftTicket>
				<div class="mt-3 flex flex-wrap gap-2" role="group" aria-label={m.adminGiftQuick()}>
					{#each quick as action (action.id)}
						<button
							type="button"
							class="admin-button-quiet"
							disabled={sender.busy !== null}
							onclick={() => press(action)}
						>
							{action.label}
						</button>
					{/each}
				</div>
			{/snippet}
		</AdminCard>

		<AdminCard title={m.adminGiftProgress()} icon={IconGauge} id="progress">
			{#snippet children()}
				<div class="flex items-center gap-4">
					{#if gift.maxUses > 0}
						<ProgressRing
							value={gift.uses / gift.maxUses}
							text="{Math.round(Math.min(1, gift.uses / gift.maxUses) * 100)}%"
							class="size-20"
						/>
					{/if}
					<div class="min-w-0">
						<p class="text-lg leading-tight font-extrabold text-[var(--strong)]">
							{gift.maxUses
								? m.adminGiftClaimed({
										count: full(gift.uses, locale),
										total: full(gift.maxUses, locale)
									})
								: `${m.adminGiftsUses()}: ${full(gift.uses, locale)}`}
						</p>
						{#if gift.left}
							<p class="mt-1 text-sm text-[var(--muted)]">
								{m.adminGiftFree({ count: full(gift.left, locale) })}
							</p>
						{/if}
						{#if ahead}<p class="mt-1 text-sm text-pretty text-[var(--ink)]">{ahead}</p>{/if}
					</div>
				</div>
				<div class="mt-4 grid grid-cols-2 gap-2">
					<Stat label={m.adminGiftsDaysGranted()} value={giftDaysGranted(gift)} />
					<Stat
						label={m.adminGiftsLastClaim()}
						value={gift.lastClaimAt ? when(gift.lastClaimAt) : null}
						hint={gift.lastClaimAt ? formatDateTime(gift.lastClaimAt) : undefined}
					/>
				</div>
				<p class="mt-3 text-xs text-[var(--muted)]">
					{m.adminGiftsCreatedAt()}: {formatDateTime(gift.createdAt)}
				</p>
			{/snippet}
		</AdminCard>

		{#if gift.maxUses !== 1}
			<AdminCard
				title={m.adminGiftsChart()}
				icon={IconChartColumn}
				description={m.adminGiftsChartText()}
				id="chart"
				class="xl:col-span-2"
			>
				{#snippet children()}
					{#if series.length}
						<BarChart {series} label={m.adminGiftsChart()} unit={m.adminGiftsUses()} />
					{:else}
						<p class="admin-empty">{m.adminGiftsChartEmpty()}</p>
					{/if}
				{/snippet}
			</AdminCard>
		{/if}

		<AdminCard
			title={m.adminGiftsClaims()}
			icon={IconUsers}
			description={m.adminGiftsClaimsText()}
			id="claims"
		>
			{#snippet children()}
				{#if claims.length}
					<ol class="claims">
						{#each listed as claim, index (index)}
							<li>
								<PersonMark name={claim.name ?? `#${claim.uid}`} role={null} />
								<div class="min-w-0 flex-1">
									{#if numeric(claim.uid)}
										<a href="/admin/users/{claim.uid}">{claim.name ?? `#${claim.uid}`}</a>
									{:else}
										<strong>{claim.name ?? m.adminGiftNobody()}</strong>
									{/if}
									{#if claim.name}<span>#{claim.uid}</span>{/if}
								</div>
								<time
									datetime={new Date(claim.claimedAt).toISOString()}
									title={formatDateTime(claim.claimedAt)}
								>
									{when(claim.claimedAt)}
								</time>
							</li>
						{/each}
					</ol>
					{#if claims.length > SHOWN}
						<button type="button" class="admin-button-quiet mt-3" onclick={() => (all = !all)}>
							{all ? m.showLess() : m.intelShowAll({ count: claims.length })}
						</button>
					{/if}
				{:else}
					<p class="admin-empty">{m.adminGiftsClaimsEmpty()}</p>
				{/if}
			{/snippet}
		</AdminCard>

		<AdminCard
			title={m.adminGiftsEdit()}
			icon={IconPencil}
			description={m.adminGiftsEditText()}
			id="edit"
		>
			{#snippet children()}
				<!-- What is stored has changed: the fields start again from there. -->
				{#key JSON.stringify([gift.kind, gift.days, gift.maxUses, gift.validFrom, gift.validUntil])}
					<GiftEdit
						{gift}
						limit={data.proLimit}
						{sender}
						onsaved={(before) => told(m.adminGiftsSaved(), before)}
					/>
				{/key}
				<ActionNotice result={sender.outcome(form as AdminActionResult | null)} />
			{/snippet}
		</AdminCard>
	</div>
{/if}

<style>
	.claims {
		display: grid;
	}
	.claims li {
		display: flex;
		min-height: 3rem;
		align-items: center;
		gap: 0.625rem;
		padding-block: 0.25rem;
		font-size: 0.875rem;
	}
	.claims li + li {
		border-top: 1px solid var(--line);
	}
	.claims a,
	.claims strong {
		font-weight: 700;
		overflow-wrap: anywhere;
		color: var(--strong);
	}
	.claims a {
		padding-block: 0.8rem;
		text-decoration: underline;
		text-decoration-color: color-mix(in srgb, currentColor 35%, transparent);
		text-underline-offset: 3px;
	}
	.claims a:hover {
		color: var(--accent);
		text-decoration-color: currentColor;
	}
	.claims div span {
		display: block;
		font-size: 0.75rem;
		color: var(--muted);
	}
	.claims time {
		flex: none;
		max-width: 45%;
		text-align: right;
		font-size: 0.75rem;
		color: var(--muted);
	}
</style>
