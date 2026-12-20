<script lang="ts">
	import { enhance } from '$app/forms';
	import { onMount } from 'svelte';
	import IconGift from '~icons/lucide/gift';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import IconTicket from '~icons/lucide/ticket';
	import IconSearch from '~icons/lucide/search';
	import SeoHead from '#lib/SeoHead.svelte';
	import ActionNotice from '#lib/admin/ActionNotice.svelte';
	import AdminCard from '#lib/admin/AdminCard.svelte';
	import { giftDaysGranted, giftStatus, type GiftStatus } from '#lib/admin/gifts.js';
	import type { AdminActionResult } from '#lib/admin/section.js';
	import { formatDateTime } from '#lib/date.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let busy = $state(false);
	let copied = $state(false);
	/** Minutes behind UTC; the datetime-local fields are wall time. */
	let tzOffset = $state('');
	onMount(() => (tzOffset = String(new Date().getTimezoneOffset())));

	const created = $derived(
		form && 'url' in form && form.ok && form.url && form.code
			? { url: form.url, code: form.code, kind: form.kind ?? '', days: form.days ?? 0 }
			: null
	);
	const failure = $derived(form && !form.ok ? (form as AdminActionResult) : null);
	const gifts = $derived(data.gifts.ok ? data.gifts.data : []);
	const summary = $derived.by(() => {
		const active = gifts.filter((gift) => giftStatus(gift) === 'active').length;
		const claims = gifts.reduce((sum, gift) => sum + gift.uses, 0);
		const days = gifts.reduce((sum, gift) => sum + giftDaysGranted(gift), 0);
		return { codes: gifts.length, active, claims, days };
	});
	const kindLabel = (kind: string) =>
		kind === 'pro'
			? m.adminGiftsKindPro()
			: kind === 'max'
				? m.adminGiftsKindMax()
				: m.adminGiftsKindReset();
	const statusLabel = (status: GiftStatus) =>
		status === 'active'
			? m.adminGiftsStatusActive()
			: status === 'scheduled'
				? m.adminGiftsStatusScheduled()
				: status === 'expired'
					? m.adminGiftsStatusExpired()
					: m.adminGiftsStatusUsedUp();
	const tone = (status: GiftStatus) =>
		status === 'active' ? 'ok' : status === 'scheduled' ? 'warn' : undefined;
	const windowText = (from: number | null, until: number | null) =>
		from || until
			? `${from ? formatDateTime(from) : '…'} – ${until ? formatDateTime(until) : '…'}`
			: m.adminGiftsNoWindow();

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

<SeoHead title={m.adminNavGifts()} description={m.adminGiftsText()} path="/admin/gifts" />

<h1 class="text-2xl font-extrabold tracking-tight text-[var(--strong)] sm:text-3xl">
	{m.adminNavGifts()}
</h1>
<p class="mt-1 text-sm text-[var(--muted)]">{m.adminGiftsText()}</p>

<div class="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
	<AdminCard title={m.adminGiftsCreate()} icon={IconGift} id="gift-create">
		{#snippet children()}
			<form
				method="POST"
				action="?/create"
				class="space-y-3"
				use:enhance={() => {
					busy = true;
					copied = false;
					return async ({ update }) => {
						await update();
						busy = false;
					};
				}}
			>
				<input type="hidden" name="tzOffset" value={tzOffset} />
				<label class="admin-field">
					<span>{m.adminGiftsKind()}</span>
					<select name="kind" class="admin-input">
						<option value="pro">{m.adminGiftsKindPro()}</option>
						<option value="max">{m.adminGiftsKindMax()}</option>
						<option value="reset">{m.adminGiftsKindReset()}</option>
					</select>
				</label>
				<div class="grid grid-cols-2 gap-3">
					<label class="admin-field">
						<span>{m.adminGiftsDays()}</span>
						<input name="days" class="admin-input" type="number" min="1" max="90" value="30" />
					</label>
					<label class="admin-field">
						<span>{m.adminGiftsMaxUses()}</span>
						<input
							name="maxUses"
							class="admin-input"
							type="number"
							min="0"
							max="1000000"
							value="1"
							aria-describedby="gift-uses-hint"
						/>
					</label>
				</div>
				<p id="gift-uses-hint" class="-mt-1 text-xs text-[var(--muted)]">
					{m.adminGiftsMaxUsesHint()}
				</p>
				<div class="grid gap-3 sm:grid-cols-2">
					<label class="admin-field">
						<span>{m.adminGiftsValidFrom()}</span>
						<input name="validFrom" class="admin-input" type="datetime-local" />
					</label>
					<label class="admin-field">
						<span>{m.adminGiftsValidUntil()}</span>
						<input name="validUntil" class="admin-input" type="datetime-local" />
					</label>
				</div>
				<label class="admin-field">
					<span>{m.adminGiftsCode()}</span>
					<input
						name="code"
						class="admin-input font-mono"
						pattern="[A-Za-z0-9_\-]{'{'}4,64{'}'}"
						maxlength="64"
						autocomplete="off"
						placeholder="SUMMER-2026"
						aria-describedby="gift-code-hint"
					/>
					<small id="gift-code-hint" class="mt-1 block text-xs text-[var(--muted)]">
						{m.adminGiftsCodeHint()}
					</small>
				</label>
				<button type="submit" class="admin-button w-full" disabled={busy}>
					{busy ? m.adminSaving() : m.adminGiftsCreate()}
				</button>
			</form>
			<ActionNotice result={failure} />
		{/snippet}
	</AdminCard>

	<div class="min-w-0 space-y-4">
		{#if created}
			<AdminCard title={m.adminGiftsCreated()} icon={IconCheck} id="gift-created">
				{#snippet children()}
					<div aria-live="polite">
						<p class="font-mono text-lg font-bold break-all text-[var(--accent)] select-all">
							{created.code}
						</p>
						<p class="mt-1 text-sm text-[var(--muted)]">
							{kindLabel(created.kind)} · {m.adminUsageDays({ days: created.days })}
						</p>
						<p class="mt-2 font-mono text-xs break-all text-[var(--muted)]">{created.url}</p>
						<button type="button" class="admin-button-quiet mt-3" onclick={() => copy(created.url)}>
							{#if copied}
								<IconCheck class="size-4" aria-hidden="true" />{m.adminCopied()}
							{:else}
								<IconCopy class="size-4" aria-hidden="true" />{m.adminCopyLink()}
							{/if}
						</button>
					</div>
				{/snippet}
			</AdminCard>
		{/if}

		<AdminCard
			title={m.adminGiftsList()}
			icon={IconTicket}
			description={m.adminGiftsListText()}
			section={data.gifts}
			id="gift-list"
		>
			{#snippet actions()}
				<form method="GET" class="flex items-center gap-2">
					<input
						name="q"
						value={data.q}
						class="admin-input w-40"
						placeholder={m.adminGiftsSearch()}
						aria-label={m.adminGiftsSearch()}
					/>
					<button type="submit" class="admin-button-quiet" aria-label={m.adminGiftsSearch()}>
						<IconSearch class="size-4" aria-hidden="true" />
					</button>
				</form>
			{/snippet}
			{#snippet children(list)}
				<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
					<div class="admin-stat">
						<strong>{summary.codes}</strong><span>{m.adminGiftsStatCodes()}</span>
					</div>
					<div class="admin-stat">
						<strong>{summary.active}</strong><span>{m.adminGiftsStatusActive()}</span>
					</div>
					<div class="admin-stat">
						<strong>{summary.claims}</strong><span>{m.adminGiftsUses()}</span>
					</div>
					<div class="admin-stat">
						<strong>{summary.days}</strong><span>{m.adminGiftsDaysGranted()}</span>
					</div>
				</div>
				{#if list.length}
					<!-- svelte-ignore a11y_no_noninteractive_tabindex (keyboard users must be able to scroll the table) -->
					<div class="admin-table-wrap mt-3" tabindex="0" role="region" aria-labelledby="gift-list">
						<table class="admin-table">
							<thead>
								<tr>
									<th scope="col">{m.adminGiftsCodeLabel()}</th>
									<th scope="col">{m.adminGiftsKind()}</th>
									<th scope="col">{m.adminGiftsUses()}</th>
									<th scope="col">{m.adminGiftsWindow()}</th>
									<th scope="col">{m.adminGiftsStatus()}</th>
								</tr>
							</thead>
							<tbody>
								{#each list as gift (gift.code)}
									{@const status = giftStatus(gift)}
									<tr>
										<td>
											<a class="admin-link font-mono text-xs" href="/admin/gifts/{gift.code}"
												>{gift.code}</a
											>
										</td>
										<td class="whitespace-nowrap">
											{kindLabel(gift.kind)} · {m.adminUsageDays({ days: gift.days })}
										</td>
										<td class="whitespace-nowrap">
											{gift.uses}{#if gift.maxUses}<span class="text-[var(--muted)]">
													/ {gift.maxUses}</span
												>{:else}<span class="text-[var(--muted)]">
													/ {m.adminGiftsUnlimited()}</span
												>{/if}
										</td>
										<td class="text-xs whitespace-nowrap">
											{windowText(gift.validFrom, gift.validUntil)}
										</td>
										<td>
											<span class="admin-pill" data-tone={tone(status)}>{statusLabel(status)}</span>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{:else}
					<p class="admin-empty">{m.adminGiftsListEmpty()}</p>
				{/if}
			{/snippet}
		</AdminCard>
	</div>
</div>

<style>
	.admin-stat {
		display: grid;
		gap: 0.1rem;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background: var(--bg-2);
		padding: 0.55rem 0.7rem;
	}
	.admin-stat strong {
		font-size: 1.15rem;
		font-weight: 800;
		color: var(--strong);
	}
	.admin-stat span {
		font-size: 0.7rem;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--muted);
	}
</style>
