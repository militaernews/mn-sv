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

<BackLink href="/admin/gifts">{m.adminNavGifts()}</BackLink>

<PageHead title={data.code} at={data.checkedAt} code>
	{#if gift}
		<a
			class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
			href="/admin/gifts?like={encodeURIComponent(data.code)}#create"
		>
			<IconPlus class="size-4" aria-hidden="true" />
			{m.adminGiftLike()}
		</a>
	{/if}
</PageHead>

{#if !data.detail.ok && failureCause(data.detail.error) === 'missing'}
	<div class="rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">
		<p>{m.adminGiftUnknown({ code: data.code })}</p>
		<div class="mt-4 flex flex-wrap gap-2">
			<a
				class="btn btn-primary h-auto min-h-11 rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
				href="/admin/gifts?q={encodeURIComponent(data.code)}#codes"
			>
				<IconSearch class="size-4" aria-hidden="true" />
				{m.adminGiftsSearch()}
			</a>
			<a
				class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
				href="/admin/gifts?code={encodeURIComponent(data.code)}#create"
			>
				<IconPlus class="size-4" aria-hidden="true" />
				{m.adminGiftsCreate()}
			</a>
		</div>
	</div>
{:else if !data.detail.ok}
	<SectionProblem error={data.detail.error} />
{:else if gift}
	<p class="-mt-3 mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
		<span
			class="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--tone,var(--muted))_13%,transparent)] px-2 py-0.5 text-[0.7rem] font-bold whitespace-nowrap text-[var(--tone-ink,var(--muted))]"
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
							class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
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
						<p class="text-lg leading-tight font-extrabold text-strong">
							{gift.maxUses
								? m.adminGiftClaimed({
										count: full(gift.uses, locale),
										total: full(gift.maxUses, locale)
									})
								: `${m.adminGiftsUses()}: ${full(gift.uses, locale)}`}
						</p>
						{#if gift.left}
							<p class="mt-1 text-sm text-muted">
								{m.adminGiftFree({ count: full(gift.left, locale) })}
							</p>
						{/if}
						{#if ahead}<p class="mt-1 text-sm text-pretty text-ink">{ahead}</p>{/if}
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
				<p class="mt-3 text-xs text-muted">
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
						<p class="rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">
							{m.adminGiftsChartEmpty()}
						</p>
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
					<ol class="grid [&>li+li]:border-t [&>li+li]:border-line">
						{#each listed as claim, index (index)}
							<li class="flex min-h-12 items-center gap-2.5 py-1 text-sm">
								<PersonMark name={claim.name ?? `#${claim.uid}`} role={null} />
								<div class="min-w-0 flex-1">
									{#if numeric(claim.uid)}
										<a
											class="py-[0.8rem] font-bold [overflow-wrap:anywhere] text-strong underline decoration-[color-mix(in_srgb,currentColor_35%,transparent)] underline-offset-[3px] hover:text-accent hover:decoration-current"
											href="/admin/users/{claim.uid}">{claim.name ?? `#${claim.uid}`}</a
										>
									{:else}
										<strong class="font-bold [overflow-wrap:anywhere] text-strong"
											>{claim.name ?? m.adminGiftNobody()}</strong
										>
									{/if}
									{#if claim.name}<span class="block text-xs text-muted">#{claim.uid}</span>{/if}
								</div>
								<time
									class="max-w-[45%] flex-none text-right text-xs text-muted"
									datetime={new Date(claim.claimedAt).toISOString()}
									title={formatDateTime(claim.claimedAt)}
								>
									{when(claim.claimedAt)}
								</time>
							</li>
						{/each}
					</ol>
					{#if claims.length > SHOWN}
						<button
							type="button"
							class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 mt-3"
							onclick={() => (all = !all)}
						>
							{all ? m.showLess() : m.intelShowAll({ count: claims.length })}
						</button>
					{/if}
				{:else}
					<p class="rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">
						{m.adminGiftsClaimsEmpty()}
					</p>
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
