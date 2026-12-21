<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import IconIdCard from '~icons/lucide/id-card';
	import IconUserCog from '~icons/lucide/user-cog';
	import IconGauge from '~icons/lucide/gauge';
	import IconTicket from '~icons/lucide/ticket';
	import IconGift from '~icons/lucide/gift';
	import IconHistory from '~icons/lucide/history';
	import SeoHead from '#lib/SeoHead.svelte';
	import ActionNotice from '#lib/admin/ActionNotice.svelte';
	import AdminCard from '#lib/admin/AdminCard.svelte';
	import Stat from '#lib/admin/Stat.svelte';
	import { roleLabel, roleTone } from '#lib/admin/roles.js';
	import type { AdminActionResult } from '#lib/admin/section.js';
	import { formatDateTime } from '#lib/date.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let busy = $state<string | null>(null);

	const submit =
		(name: string, confirmText?: string): SubmitFunction =>
		({ cancel }) => {
			if (confirmText && !confirm(confirmText)) return cancel();
			busy = name;
			return async ({ update }) => {
				await update({ reset: false });
				busy = null;
			};
		};

	const result = $derived(form as AdminActionResult | null);
	const notice = (names: string[]) =>
		result?.action && names.includes(result.action) ? result : null;

	const user = $derived(data.user.ok ? data.user.data : null);
	/** What the grant form posts: Telegram id first, else the email. */
	const grantTarget = $derived(
		user?.identity.telegramId
			? { provider: 'telegram', value: String(user.identity.telegramId) }
			: user?.identity.email
				? { provider: 'google', value: user.identity.email }
				: null
	);
	const usagePercent = $derived(
		user?.limits.limit ? Math.min(100, (user.usage.used24h / user.limits.limit) * 100) : 0
	);
	const sourceLabel = (source: string) =>
		source === 'gift' ? m.adminUsersSourceGift() : m.adminUsersSourcePurchase();
	const giftStatus = (status: string) =>
		status === 'active'
			? m.adminUsersGiftActive()
			: status === 'merged'
				? m.adminUsersGiftMerged()
				: status === 'reset'
					? m.adminUsersGiftApplied()
					: m.adminUsersGiftEnded();
	const giftTone = (status: string) =>
		status === 'active' ? 'ok' : status === 'merged' ? 'warn' : undefined;
	const providerLabel = (provider: string | null) =>
		provider === 'google' ? 'Google' : provider === 'telegram' ? 'Telegram' : m.adminUsersUnknown();
	/** A compact, readable form of an event's detail object. */
	const detailText = (detail: Record<string, unknown>) =>
		Object.entries(detail ?? {})
			.filter(([, value]) => value !== null && value !== '' && typeof value !== 'object')
			.map(([key, value]) => `${key}: ${value}`)
			.join(' · ');
</script>

<SeoHead
	title={user ? `${user.label} · ${m.adminNavUsers()}` : m.adminNavUsers()}
	description={m.adminUsersText()}
	path="/admin/users/{data.uid}"
/>

<p class="text-xs font-semibold text-[var(--muted)]">
	<a class="admin-link" href="/admin/users">{m.adminNavUsers()}</a> / #{data.uid}
</p>
<h1 class="mt-1 text-2xl font-extrabold tracking-tight break-all text-[var(--strong)] sm:text-3xl">
	{user?.label ?? `#${data.uid}`}
</h1>

{#if !data.user.ok}
	<div class="admin-unavailable mt-5" role="status">
		{m.adminSectionUnavailable()} <code class="text-xs">{data.user.error}</code>
	</div>
{:else if user}
	<div class="mt-2 flex flex-wrap items-center gap-2">
		<span class="admin-pill" data-tone={roleTone(user.limits.role)}>
			{roleLabel(user.limits.role)}
		</span>
		{#if user.passes.active}
			<span class="text-xs text-[var(--muted)]">
				{m.adminUsersPassUntil({
					plan: roleLabel(user.passes.active.plan),
					date: formatDateTime(user.passes.active.until)
				})}
			</span>
		{/if}
	</div>

	<div class="mt-5 grid gap-4 xl:grid-cols-2">
		<AdminCard title={m.adminUsersIdentity()} icon={IconIdCard} id="identity">
			{#snippet children()}
				<dl class="admin-facts">
					<div>
						<dt>{m.adminUsersName()}</dt>
						<dd>{user.identity.name ?? '—'}</dd>
					</div>
					<div>
						<dt>{m.adminUsersFirstName()}</dt>
						<dd>{user.firstName || '—'}</dd>
					</div>
					<div>
						<dt>{m.adminUsersUsername()}</dt>
						<dd class="font-mono text-sm">{user.username ? `@${user.username}` : '—'}</dd>
					</div>
					<div>
						<dt>{m.adminUsersEmail()}</dt>
						<dd>
							{#if user.identity.email}
								<a class="admin-link" href="mailto:{user.identity.email}">{user.identity.email}</a>
							{:else}—{/if}
						</dd>
					</div>
					<div>
						<dt>{m.adminRolesTelegram()}</dt>
						<dd class="font-mono text-sm">
							{#if user.identity.telegramId}
								<a class="admin-link" href="tg://user?id={user.identity.telegramId}">
									{user.identity.telegramId}
								</a>
							{:else}—{/if}
						</dd>
					</div>
					<div>
						<dt>{m.adminRolesProvider()}</dt>
						<dd>{providerLabel(user.identity.provider)}</dd>
					</div>
					<div>
						<dt>{m.adminUsersUid()}</dt>
						<dd class="font-mono text-sm">{data.uid}</dd>
					</div>
					<div>
						<dt>{m.adminUsersFirstSeen()}</dt>
						<dd class="font-mono text-sm">{user.firstAt ? formatDateTime(user.firstAt) : '—'}</dd>
					</div>
					<div>
						<dt>{m.adminUsersLastSeen()}</dt>
						<dd class="font-mono text-sm">{user.lastAt ? formatDateTime(user.lastAt) : '—'}</dd>
					</div>
					<div>
						<dt>{m.adminUsersEvents()}</dt>
						<dd class="font-mono text-sm">{user.events}</dd>
					</div>
				</dl>
				{#if !user.identity.subject}
					<p class="admin-empty mt-4">{m.adminUsersNoLogin()}</p>
				{/if}
			{/snippet}
		</AdminCard>

		<AdminCard title={m.adminUsersRank()} icon={IconUserCog} id="rank">
			{#snippet children()}
				<dl class="admin-facts">
					<div>
						<dt>{m.adminUsersEffectiveRole()}</dt>
						<dd>
							<span class="admin-pill" data-tone={roleTone(user.limits.role)}>
								{roleLabel(user.limits.role)}
							</span>
						</dd>
					</div>
					<div>
						<dt>{m.adminUsersGrant()}</dt>
						<dd>
							{#if user.grant}
								{roleLabel(user.grant.role)}
								<span class="block font-mono text-xs text-[var(--muted)]">
									{m.adminRolesGrantedAt()}
									{user.grant.grantedAt > 1 ? formatDateTime(user.grant.grantedAt) : '—'}
								</span>
							{:else if user.rolesUnavailable}
								<span class="text-[var(--muted)]">{m.adminSectionUnavailable()}</span>
							{:else}—{/if}
						</dd>
					</div>
					<div>
						<dt>{m.adminUsersLastRole()}</dt>
						<dd>{user.lastRole ? roleLabel(user.lastRole) : '—'}</dd>
					</div>
					<div>
						<dt>{m.adminUsersRights()}</dt>
						<dd class="font-mono text-xs">{user.limits.rights.join(', ') || '—'}</dd>
					</div>
				</dl>

				{#if grantTarget}
					<form
						method="POST"
						action="?/grantRole"
						use:enhance={submit('grantRole')}
						class="mt-5 flex flex-wrap items-end gap-2"
					>
						<input type="hidden" name="provider" value={grantTarget.provider} />
						<input type="hidden" name="value" value={grantTarget.value} />
						<label class="admin-field">
							<span>{m.adminRolesRole()}</span>
							<select name="role" class="admin-input" value={user.grant?.role ?? 'editor'}>
								<option value="editor">{m.adminRolesEditorLabel()}</option>
								<option value="admin">{m.adminRolesAdminLabel()}</option>
							</select>
						</label>
						<button type="submit" class="admin-button" disabled={busy !== null}>
							{busy === 'grantRole' ? m.adminSaving() : m.adminRolesGrant()}
						</button>
					</form>
					{#if user.grant}
						<form
							method="POST"
							action="?/revokeRole"
							class="mt-2"
							use:enhance={submit(
								'revokeRole',
								m.adminRolesConfirmRevoke({ subject: user.grant.subject })
							)}
						>
							<input type="hidden" name="subject" value={user.grant.subject} />
							<button type="submit" class="admin-button-quiet" disabled={busy !== null}>
								{m.adminRolesNone()}
							</button>
						</form>
					{/if}
				{:else}
					<p class="admin-empty mt-4">{m.adminUsersNoGrantTarget()}</p>
				{/if}
				<ActionNotice result={notice(['grantRole', 'revokeRole'])} />
			{/snippet}
		</AdminCard>

		<AdminCard title={m.adminUsersUsage()} icon={IconGauge} id="usage">
			{#snippet children()}
				<div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
					<Stat
						label={m.adminUsersUsed24h()}
						value={user.limits.limit
							? `${user.usage.used24h} / ${user.limits.limit}`
							: user.usage.used24h}
						hint={user.limits.unlimited
							? m.adminUsersUnlimited()
							: user.limits.limit
								? undefined
								: m.adminUsersNoApps()}
						tone={user.limits.limit && user.usage.used24h >= user.limits.limit ? 'bad' : undefined}
					/>
					<Stat label={m.adminUsersUsedTotal()} value={user.usage.usedTotal} />
					<Stat label={m.adminUsersExports()} value={user.usage.exported} />
					<Stat
						label={m.adminUsersInvited()}
						value={user.referrals.invited}
						hint={m.adminUsersConverted({ count: user.referrals.converted })}
					/>
					<Stat
						label={m.adminUsersLastUse()}
						value={user.usage.lastUsedAt ? formatDateTime(user.usage.lastUsedAt) : null}
					/>
				</div>
				{#if user.limits.limit}
					<div class="admin-meter mt-4" data-tone={usagePercent >= 100 ? 'bad' : undefined}>
						<span style:width="{usagePercent}%"></span>
					</div>
				{/if}
				{#if user.rewards.length}
					<p class="mt-4 text-xs text-[var(--muted)]">
						{m.adminUsersRewards()}:
						{#each user.rewards as reward, index (reward.kind)}
							{index ? ', ' : ''}<span class="font-mono">{reward.kind}</span>
							({formatDateTime(reward.grantedAt)})
						{/each}
					</p>
				{/if}
				<form
					method="POST"
					action="?/resetUsage"
					class="mt-4"
					use:enhance={submit('resetUsage', m.adminUsersConfirmReset())}
				>
					<input type="hidden" name="uid" value={data.uid} />
					<button
						type="submit"
						class="admin-button-quiet"
						disabled={busy !== null || user.usage.used24h === 0}
					>
						{busy === 'resetUsage' ? m.adminSaving() : m.adminUsersResetUsage()}
					</button>
				</form>
				<ActionNotice result={notice(['resetUsage'])} />
			{/snippet}
		</AdminCard>

		<AdminCard
			title={m.adminUsersPasses()}
			icon={IconTicket}
			description={m.adminUsersPassesText()}
			id="passes"
		>
			{#snippet children()}
				{#if user.passes.entries.length === 0}
					<p class="admin-empty">{m.adminUsersPassesEmpty()}</p>
				{:else}
					<!-- svelte-ignore a11y_no_noninteractive_tabindex (keyboard users must be able to scroll the table) -->
					<div class="admin-table-wrap" tabindex="0" role="region" aria-labelledby="passes">
						<table class="admin-table">
							<thead>
								<tr>
									<th scope="col">{m.adminUsersSource()}</th>
									<th scope="col">{m.adminUsersPlan()}</th>
									<th scope="col">{m.adminUsersFrom()}</th>
									<th scope="col">{m.adminUsersUntil()}</th>
								</tr>
							</thead>
							<tbody>
								{#each user.passes.entries as pass (`${pass.source}-${pass.at}-${pass.ref}`)}
									{const active = $derived(
										pass.from <= data.checkedAt && pass.until > data.checkedAt
									)}
									<tr>
										<td>
											{sourceLabel(pass.source)}
											{#if pass.ref}
												<span class="block font-mono text-[11px] text-[var(--muted)]"
													>{pass.ref}</span
												>
											{/if}
										</td>
										<td>
											<span class="admin-pill" data-tone={active ? 'ok' : undefined}>
												{roleLabel(pass.plan)} · {m.adminUsersDays({ days: pass.days })}
											</span>
										</td>
										<td class="font-mono text-xs whitespace-nowrap">{formatDateTime(pass.from)}</td>
										<td class="font-mono text-xs whitespace-nowrap">{formatDateTime(pass.until)}</td
										>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			{/snippet}
		</AdminCard>

		<AdminCard
			title={m.adminUsersGifts()}
			icon={IconGift}
			description={m.adminUsersGiftsText()}
			id="gifts"
		>
			{#snippet children()}
				{#if user.gifts.length === 0}
					<p class="admin-empty">{m.adminUsersGiftsEmpty()}</p>
				{:else}
					<!-- svelte-ignore a11y_no_noninteractive_tabindex (keyboard users must be able to scroll the table) -->
					<div class="admin-table-wrap" tabindex="0" role="region" aria-labelledby="gifts">
						<table class="admin-table">
							<thead>
								<tr>
									<th scope="col">{m.adminUsersGiftCode()}</th>
									<th scope="col">{m.adminUsersPlan()}</th>
									<th scope="col">{m.adminUsersGiftRedeemed()}</th>
									<th scope="col">{m.adminUsersGiftUntil()}</th>
									<th scope="col">{m.adminUsersGiftStatus()}</th>
								</tr>
							</thead>
							<tbody>
								{#each user.gifts as gift (gift.code)}
									<tr>
										<td><code class="font-mono text-xs">{gift.code}</code></td>
										<td>
											{#if gift.kind === 'reset'}
												{m.adminUsersGiftQuota()}
											{:else}
												{roleLabel(gift.kind)} · {m.adminUsersDays({ days: gift.days })}
											{/if}
										</td>
										<td class="font-mono text-xs whitespace-nowrap">
											{gift.redeemedAt ? formatDateTime(gift.redeemedAt) : '—'}
										</td>
										<td class="font-mono text-xs whitespace-nowrap">
											{gift.until ? formatDateTime(gift.until) : '—'}
										</td>
										<td>
											<span class="admin-pill" data-tone={giftTone(gift.status)}>
												{giftStatus(gift.status)}
											</span>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			{/snippet}
		</AdminCard>
	</div>

	<div class="mt-4">
		<AdminCard
			title={m.adminUsersHistory()}
			icon={IconHistory}
			description={m.adminUsersHistoryText()}
			id="history"
		>
			{#snippet children()}
				{#if user.history.length === 0}
					<p class="admin-empty">{m.adminUsersHistoryEmpty()}</p>
				{:else}
					<!-- svelte-ignore a11y_no_noninteractive_tabindex (keyboard users must be able to scroll the table) -->
					<div class="admin-table-wrap" tabindex="0" role="region" aria-labelledby="history">
						<table class="admin-table">
							<thead>
								<tr>
									<th scope="col">{m.adminUsersWhen()}</th>
									<th scope="col">{m.adminUsersEvent()}</th>
									<th scope="col">{m.adminRolesRole()}</th>
									<th scope="col">{m.adminUsersDetail()}</th>
								</tr>
							</thead>
							<tbody>
								{#each user.history as event, index (index)}
									<tr>
										<td class="font-mono text-xs whitespace-nowrap">{formatDateTime(event.at)}</td>
										<td>
											<span class="font-mono text-xs font-bold">{event.kind}</span>
											{#if event.target}
												<span class="block max-w-64 truncate text-xs text-[var(--muted)]">
													{event.target}
												</span>
											{/if}
										</td>
										<td>{roleLabel(event.role)}</td>
										<td class="max-w-80 truncate text-xs text-[var(--muted)]">
											{detailText(event.detail) || '—'}
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			{/snippet}
		</AdminCard>
	</div>
{/if}
