<script lang="ts">
	import { enhance } from '$app/forms';
	import { onMount } from 'svelte';
	import IconGift from '~icons/lucide/gift';
	import IconChartColumn from '~icons/lucide/chart-column';
	import IconTicket from '~icons/lucide/ticket';
	import IconUsers from '~icons/lucide/users';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import SeoHead from '#lib/SeoHead.svelte';
	import ActionNotice from '#lib/admin/ActionNotice.svelte';
	import AdminCard from '#lib/admin/AdminCard.svelte';
	import {
		chartDays,
		giftDaysGranted,
		giftRemaining,
		giftStatus,
		localInput,
		type GiftStatus
	} from '#lib/admin/gifts.js';
	import { formatDateUtc, formatDateTime } from '#lib/date.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let busy = $state(false);
	let copied = $state(false);
	let tzOffset = $state('');
	let fromInput = $state('');
	let untilInput = $state('');
	let editKind = $state('pro');

	const detail = $derived(data.detail.ok ? data.detail.data : null);
	const gift = $derived(detail?.gift ?? null);
	const claims = $derived(detail?.claims ?? []);
	const status = $derived(gift ? giftStatus(gift) : 'expired');
	const chart = $derived(chartDays(detail?.daily ?? []));
	const peak = $derived(Math.max(1, ...chart.map((day) => day.count)));
	const remaining = $derived(gift ? giftRemaining(gift) : null);
	const daysGranted = $derived(gift ? giftDaysGranted(gift) : 0);

	onMount(() => {
		tzOffset = String(new Date().getTimezoneOffset());
		if (!detail) return;
		fromInput = localInput(detail.gift.validFrom);
		untilInput = localInput(detail.gift.validUntil);
		editKind = detail.gift.kind;
	});

	const kindLabel = (kind: string) =>
		kind === 'pro'
			? m.adminGiftsKindPro()
			: kind === 'max'
				? m.adminGiftsKindMax()
				: m.adminGiftsKindReset();
	const statusLabel = (value: GiftStatus) =>
		value === 'active'
			? m.adminGiftsStatusActive()
			: value === 'scheduled'
				? m.adminGiftsStatusScheduled()
				: value === 'expired'
					? m.adminGiftsStatusExpired()
					: m.adminGiftsStatusUsedUp();
	const tone = (value: GiftStatus) =>
		value === 'active' ? 'ok' : value === 'scheduled' ? 'warn' : undefined;

	async function copy(text: string) {
		try {
			await navigator.clipboard.writeText(text);
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {
			copied = false;
		}
	}
</script>

<SeoHead
	title="{data.code} · {m.adminNavGifts()}"
	description={m.adminGiftsText()}
	path="/admin/gifts/{data.code}"
/>

<p class="text-xs font-semibold text-[var(--muted)]">
	<a class="admin-link" href="/admin/gifts">{m.adminNavGifts()}</a> / <code>{data.code}</code>
</p>
<h1
	class="mt-1 font-mono text-2xl font-extrabold tracking-tight break-all text-[var(--strong)] sm:text-3xl"
>
	{data.code}
</h1>

{#if gift}
	<div class="mt-2 flex flex-wrap items-center gap-2">
		<span class="admin-pill" data-tone={tone(status)}>{statusLabel(status)}</span>
		<span class="admin-pill">{kindLabel(gift.kind)}</span>
		<span class="admin-pill">
			{m.adminGiftsUses()}: {gift.uses}{gift.maxUses
				? ` / ${gift.maxUses}`
				: ` / ${m.adminGiftsUnlimited()}`}
		</span>
		<button
			type="button"
			class="admin-button-quiet ml-auto"
			onclick={() => copy(`${location.origin}/gift/${gift.code}`)}
		>
			{#if copied}
				<IconCheck class="size-4" aria-hidden="true" />{m.adminCopied()}
			{:else}
				<IconCopy class="size-4" aria-hidden="true" />{m.adminCopyLink()}
			{/if}
		</button>
	</div>

	<div class="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
		<div class="gift-stat">
			<strong>{gift.uses}</strong><span>{m.adminGiftsUses()}</span>
		</div>
		<div class="gift-stat">
			<strong>{remaining ?? '∞'}</strong><span>{m.adminGiftsRemaining()}</span>
		</div>
		<div class="gift-stat">
			<strong>{daysGranted}</strong><span>{m.adminGiftsDaysGranted()}</span>
		</div>
		<div class="gift-stat">
			<strong>{gift.days}</strong><span>{m.adminGiftsDays()}</span>
		</div>
	</div>
{/if}

<div class="mt-4 grid gap-4 [&>*]:min-w-0 xl:grid-cols-2">
	<AdminCard
		title={m.adminGiftsChart()}
		icon={IconChartColumn}
		description={m.adminGiftsChartText()}
		section={data.detail}
		id="gift-chart"
	>
		{#snippet children()}
			{#if chart.length}
				<div
					class="gift-chart"
					role="img"
					aria-label={m.adminGiftsChartLabel({ claims: gift?.uses ?? 0, days: chart.length })}
				>
					{#each chart as day (day.day)}
						<span class="gift-bar" title="{formatDateUtc(day.day)} · {day.count}">
							<span class="gift-bar-fill" style:height="{(day.count / peak) * 100}%"></span>
						</span>
					{/each}
				</div>
				<div class="gift-axis">
					<span>{formatDateUtc(chart[0].day)}</span>
					<span>{formatDateUtc(chart.at(-1)?.day)}</span>
				</div>
			{:else}
				<p class="admin-empty">{m.adminGiftsChartEmpty()}</p>
			{/if}
		{/snippet}
	</AdminCard>

	<AdminCard
		title={m.adminGiftsEdit()}
		icon={IconGift}
		description={m.adminGiftsEditText()}
		id="gift-edit"
	>
		{#snippet children()}
			{#if gift}
				<form
					method="POST"
					action="?/update"
					class="space-y-3"
					use:enhance={() => {
						busy = true;
						return async ({ update }) => {
							await update();
							busy = false;
						};
					}}
				>
					<input type="hidden" name="code" value={gift.code} />
					<input type="hidden" name="tzOffset" value={tzOffset} />
					<label class="admin-field">
						<span>{m.adminGiftsKind()}</span>
						<select name="kind" class="admin-input" bind:value={editKind}>
							<option value="pro">{m.adminGiftsKindPro()}</option>
							<option value="max">{m.adminGiftsKindMax()}</option>
							<option value="reset">{m.adminGiftsKindReset()}</option>
						</select>
					</label>
					<div class="grid grid-cols-2 gap-3">
						<label class="admin-field">
							<span>{m.adminGiftsDays()}</span>
							<input
								name="days"
								class="admin-input"
								type="number"
								min="1"
								max="90"
								value={gift.days}
							/>
						</label>
						<label class="admin-field">
							<span>{m.adminGiftsMaxUses()}</span>
							<input
								name="maxUses"
								class="admin-input"
								type="number"
								min="0"
								max="1000000"
								value={gift.maxUses}
								aria-describedby="gift-edit-uses-hint"
							/>
						</label>
					</div>
					<p id="gift-edit-uses-hint" class="-mt-1 text-xs text-[var(--muted)]">
						{m.adminGiftsMaxUsesHint()}
					</p>
					<div class="grid gap-3 sm:grid-cols-2">
						<label class="admin-field">
							<span>{m.adminGiftsValidFrom()}</span>
							<input
								name="validFrom"
								class="admin-input"
								type="datetime-local"
								bind:value={fromInput}
							/>
						</label>
						<label class="admin-field">
							<span>{m.adminGiftsValidUntil()}</span>
							<input
								name="validUntil"
								class="admin-input"
								type="datetime-local"
								bind:value={untilInput}
							/>
						</label>
					</div>
					<button type="submit" class="admin-button w-full" disabled={busy}>
						{busy ? m.adminSaving() : m.adminGiftsSave()}
					</button>
				</form>
				<ActionNotice result={form} />
			{/if}
		{/snippet}
	</AdminCard>

	<AdminCard
		title={m.adminGiftsClaims()}
		icon={IconUsers}
		description={m.adminGiftsClaimsText()}
		section={data.detail}
		id="gift-claims"
	>
		{#snippet children()}
			{#if claims.length}
				<!-- svelte-ignore a11y_no_noninteractive_tabindex (keyboard users must be able to scroll the table) -->
				<div class="admin-table-wrap" tabindex="0" role="region" aria-labelledby="gift-claims">
					<table class="admin-table">
						<thead>
							<tr>
								<th scope="col">#</th>
								<th scope="col">{m.adminGiftsClaimUser()}</th>
								<th scope="col">{m.adminGiftsClaimAt()}</th>
							</tr>
						</thead>
						<tbody>
							{#each claims as claim, index (index)}
								<tr>
									<td class="text-xs text-[var(--muted)]">{claims.length - index}</td>
									<td>
										{#if claim.name}
											<span class="font-semibold">{claim.name}</span>
											<span class="ml-1 font-mono text-xs text-[var(--muted)]">{claim.uid}</span>
										{:else}
											<span class="font-mono text-xs">{claim.uid}</span>
										{/if}
									</td>
									<td class="font-mono text-xs whitespace-nowrap"
										>{formatDateTime(claim.claimedAt)}</td
									>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<p class="admin-empty">{m.adminGiftsClaimsEmpty()}</p>
			{/if}
		{/snippet}
	</AdminCard>

	<AdminCard title={m.adminGiftsDetails()} icon={IconTicket} id="gift-details">
		{#snippet children()}
			{#if gift}
				<dl class="gift-facts">
					<div>
						<dt>{m.adminGiftsCodeLabel()}</dt>
						<dd class="font-mono">{gift.code}</dd>
					</div>
					<div>
						<dt>{m.adminGiftsStatus()}</dt>
						<dd>{statusLabel(status)}</dd>
					</div>
					<div>
						<dt>{m.adminGiftsWindow()}</dt>
						<dd>
							{gift.validFrom || gift.validUntil
								? `${gift.validFrom ? formatDateTime(gift.validFrom) : '…'} – ${gift.validUntil ? formatDateTime(gift.validUntil) : '…'}`
								: m.adminGiftsNoWindow()}
						</dd>
					</div>
					<div>
						<dt>{m.adminGiftsCreatedAt()}</dt>
						<dd>{formatDateTime(gift.createdAt)}</dd>
					</div>
					<div>
						<dt>{m.adminGiftsLastClaim()}</dt>
						<dd>{gift.lastClaimAt ? formatDateTime(gift.lastClaimAt) : '—'}</dd>
					</div>
				</dl>
			{/if}
		{/snippet}
	</AdminCard>
</div>

<style>
	.gift-stat {
		display: grid;
		gap: 0.1rem;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background: var(--bg-2);
		padding: 0.55rem 0.7rem;
	}
	.gift-stat strong {
		font-size: 1.15rem;
		font-weight: 800;
		color: var(--strong);
	}
	.gift-stat span {
		font-size: 0.7rem;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--muted);
	}
	.gift-chart {
		display: flex;
		align-items: flex-end;
		gap: 2px;
		height: 8rem;
		padding-top: 0.25rem;
	}
	.gift-bar {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		height: 100%;
		border-radius: 3px 3px 0 0;
		background: color-mix(in oklab, var(--accent) 12%, transparent);
	}
	.gift-bar-fill {
		position: absolute;
		inset: auto 0 0;
		min-height: 2px;
		border-radius: 3px 3px 0 0;
		background: var(--accent);
	}
	.gift-axis {
		display: flex;
		justify-content: space-between;
		margin-top: 0.35rem;
		font-size: 0.7rem;
		font-weight: 700;
		color: var(--muted);
	}
	.gift-facts {
		display: grid;
		gap: 0.5rem;
	}
	.gift-facts div {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.5rem;
		border-bottom: 1px solid var(--line);
		padding-bottom: 0.5rem;
	}
	.gift-facts dt {
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--muted);
	}
	.gift-facts dd {
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--ink);
	}
</style>
