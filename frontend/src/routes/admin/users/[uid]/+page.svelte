<script lang="ts">
	import { enhance } from '$app/forms';
	import { afterNavigate, refreshAll } from '$app/navigation';
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconCheck from '~icons/lucide/check';
	import IconGauge from '~icons/lucide/gauge';
	import IconHistory from '~icons/lucide/history';
	import IconIdCard from '~icons/lucide/id-card';
	import IconInfinity from '~icons/lucide/infinity';
	import IconMinus from '~icons/lucide/minus';
	import IconPlus from '~icons/lucide/plus';
	import IconSearch from '~icons/lucide/search';
	import IconTicket from '~icons/lucide/ticket';
	import IconUserCog from '~icons/lucide/user-cog';
	import SeoHead from '#lib/SeoHead.svelte';
	import ActionNotice from '#lib/admin/ActionNotice.svelte';
	import AdminCard from '#lib/admin/AdminCard.svelte';
	import CopyButton from '#lib/admin/CopyButton.svelte';
	import MeterList from '#lib/admin/MeterList.svelte';
	import PageHead from '#lib/admin/PageHead.svelte';
	import PassLine from '#lib/admin/PassLine.svelte';
	import PersonHistory from '#lib/admin/PersonHistory.svelte';
	import PersonMark from '#lib/admin/PersonMark.svelte';
	import RoleChange from '#lib/admin/RoleChange.svelte';
	import SectionProblem from '#lib/admin/SectionProblem.svelte';
	import Stat from '#lib/admin/Stat.svelte';
	import { tally } from '#lib/admin/history.js';
	import { daysText, targetName } from '#lib/admin/labels.js';
	import { benefits, type Benefit } from '#lib/admin/passes.js';
	import { personName } from '#lib/admin/people.js';
	import { RIGHT_LABELS, roleLabel, roleTone } from '#lib/admin/roles.js';
	import type { AdminActionResult } from '#lib/admin/section.js';
	import { Sender } from '#lib/admin/send.svelte.js';
	import { ago } from '#lib/convert/time.js';
	import { formatDate, formatDateTime } from '#lib/date.js';
	import Ask from '#lib/litfass/Ask.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import UsesToday from '#lib/profile/UsesToday.svelte';
	import { RIGHT_NAMES } from '#lib/rights.js';
	import { toasts } from '#lib/toast.svelte.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const sender = new Sender();
	let question = $state<Ask>();

	const result = $derived(form as AdminActionResult | null);
	const notice = (names: string[]) =>
		result?.action && names.includes(result.action) ? result : null;

	const user = $derived(data.user.ok && data.user.data.known ? data.user.data : null);
	const name = $derived(
		user
			? personName({ name: user.identity.name, firstName: user.firstName, label: user.label })
			: `#${data.uid}`
	);
	const locale = $derived(localeState.value);

	/** Why the person has this rank. */
	const reason = $derived.by(() => {
		if (!user) return '';
		const { role } = user.limits;
		if (user.grant?.role === role)
			return user.grant.grantedAt > 1
				? m.adminRankDirect({ date: formatDate(user.grant.grantedAt) })
				: m.adminUsersGrant();
		if (user.builtIn === role) return m.adminRankBuiltIn();
		if (user.seenRole === role) return m.adminRankLastVisit({ role: roleLabel(role) });
		if (user.invited && role === 'editor')
			return m.adminRankInvite({ date: formatDate(user.invited) });
		if (user.passes.active)
			return m.adminRankPass({ date: formatDateTime(user.passes.active.until) });
		if (user.seen && !user.passError) return m.adminRankSeen({ plan: roleLabel(user.seen) });
		if (user.seen) return m.adminRankLastVisit({ role: roleLabel(role) });
		return m.adminRankNone();
	});

	const rows = $derived(
		user
			? benefits(user.passes.entries, user.gifts, user.passes.active, data.checkedAt)
			: ([] as Benefit[])
	);
	const STATUS: Record<Benefit['status'], { label: () => string; tone?: 'ok' | 'warn' }> = {
		active: { label: m.adminUsersGiftActive, tone: 'ok' },
		merged: { label: m.adminUsersGiftMerged, tone: 'warn' },
		reset: { label: m.adminUsersGiftApplied },
		ended: { label: m.adminUsersGiftEnded }
	};

	const SOURCES: Record<Benefit['source'], () => string> = {
		gift: m.adminUsersSourceGift,
		purchase: m.adminUsersSourcePurchase,
		reward: m.adminUsersSourceReward,
		stored: m.adminUsersSourceStored
	};

	/** Which pages the person opens, from the events that are loaded. */
	const opened = $derived(
		tally(
			(user?.history ?? [])
				.filter((event) => event.kind === 'app_open' && event.target)
				.map((event) => targetName(event.target))
		).map(({ value, count }) => ({ key: value, label: value, value: count }))
	);

	const providers = { google: 'Google', telegram: 'Telegram' };

	const resetSteps = {
		ask: async () =>
			(await question?.ask({
				title: m.adminAskResetTitle({ name }),
				text: m.adminAskResetText({
					count: user?.usage.used24h ?? 0,
					limit: user?.limits.limit ?? 0
				}),
				stay: m.litfassCancel(),
				answers: [{ value: 'yes', label: m.adminUsersResetUsage(), tone: 'main' }]
			})) === 'yes',
		done: () => void toasts.show(m.adminUsersUsageReset())
	};

	/** Somebody who came from the list goes back to it as it was, with search and filters. */
	let cameFromList = $state(false);
	afterNavigate(({ from }) => {
		if (from) cameFromList = from.url.pathname === '/admin/users';
	});
	function back(event: MouseEvent) {
		if (!cameFromList || event.metaKey || event.ctrlKey || event.shiftKey) return;
		event.preventDefault();
		history.back();
	}
</script>

<SeoHead
	title={user ? `${name} · ${m.adminNavUsers()}` : m.adminNavUsers()}
	description={m.adminUsersText()}
	path="/admin/users/{data.uid}"
/>

<a class="admin-link mb-1" href="/admin/users" onclick={back}>
	<IconArrowLeft class="size-4" aria-hidden="true" />
	{m.adminPersonBack()}
</a>

{#if !data.user.ok}
	<PageHead title="#{data.uid}" at={data.checkedAt} />
	<SectionProblem error={data.user.error} />
{:else if !user}
	<PageHead title={m.adminPersonUnknown()} at={data.checkedAt} />
	<div class="admin-empty">
		<p>{m.adminPersonUnknownText({ uid: data.uid })}</p>
		<a class="admin-button mt-4" href="/admin/users?q={data.uid}">
			<IconSearch class="size-4" aria-hidden="true" />
			{m.adminPersonSearch()}
		</a>
	</div>
{:else}
	<div class="flex items-start gap-4">
		<span class="hidden sm:block"><PersonMark {name} role={user.limits.role} large /></span>
		<div class="min-w-0 flex-1">
			<PageHead title={name} at={data.checkedAt} />
			<p class="-mt-3 mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
				<span class="admin-pill" data-tone={roleTone(user.limits.role)}>
					{roleLabel(user.limits.role)}
				</span>
				{#if user.lastAt}
					<span class="text-[var(--muted)]">
						{m.adminUsersLastSeen()}:
						<time
							class="text-[var(--ink)]"
							datetime={new Date(user.lastAt).toISOString()}
							title={formatDateTime(user.lastAt)}
						>
							{ago(user.lastAt, data.checkedAt, locale)}
						</time>
					</span>
				{/if}
			</p>
		</div>
	</div>

	<div class="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[repeat(2,minmax(0,1fr))]">
		<AdminCard
			title={m.adminUsersUsage()}
			icon={IconGauge}
			description={user.daily ? m.adminUsersSees() : undefined}
			id="usage"
		>
			{#snippet children()}
				{#if user.daily?.used}
					<UsesToday daily={user.daily} onfree={() => void refreshAll()} />
				{:else}
					<p class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
						{#if user.limits.unlimited}
							<IconInfinity class="size-6 text-[var(--accent)]" aria-hidden="true" />
							{m.adminUsersUnlimited()}
						{:else if user.limits.limit}
							{m.adminUsersAllFree({ limit: user.limits.limit })}
						{:else}
							{m.adminUsersNoApps()}
						{/if}
					</p>
				{/if}

				{#if user.limits.limit && user.usage.used24h > 0}
					<form
						method="POST"
						action="?/resetUsage"
						class="mt-3"
						use:enhance={sender.form('resetUsage', resetSteps)}
					>
						<input type="hidden" name="uid" value={data.uid} />
						<button type="submit" class="admin-button-quiet" disabled={sender.busy !== null}>
							{sender.busy === 'resetUsage' ? m.adminSaving() : m.adminUsersResetUsage()}
						</button>
					</form>
				{/if}
				<ActionNotice result={sender.outcome(notice(['resetUsage']))} />

				<div class="mt-4 grid grid-cols-2 gap-3">
					<div class="col-span-2">
						<Stat
							label={m.adminUsersUsedTotal()}
							value={user.usage.usedTotal}
							hint={user.usage.lastUsedAt
								? `${m.adminUsersLastUse()}: ${ago(user.usage.lastUsedAt, data.checkedAt, locale)}`
								: undefined}
						/>
					</div>
					<Stat label={m.adminUsersExports()} value={user.usage.exported} />
					<Stat
						label={m.adminUsersInvited()}
						value={user.referrals.invited}
						hint={m.adminUsersConverted({ count: user.referrals.converted })}
					/>
				</div>

				{#if opened.length}
					<h3 class="mt-5 mb-2 text-sm font-bold text-[var(--strong)]">
						{m.adminUsersOpens()}
						<span class="font-normal text-[var(--muted)]">
							{m.adminUsersOpensFrom({ count: user.history.length })}
						</span>
					</h3>
					<MeterList items={opened} show={5} />
				{/if}
			{/snippet}
		</AdminCard>

		<div class="grid content-start gap-4">
			<AdminCard title={m.adminUsersRank()} icon={IconUserCog} id="rank">
				{#snippet children()}
					<p class="text-lg font-extrabold text-[var(--strong)]">{roleLabel(user.limits.role)}</p>
					<p class="text-sm text-[var(--muted)]">{reason}</p>
					{#if user.rolesError}
						<div class="mt-3">
							<SectionProblem error={user.rolesError} name={m.adminUsersGrant()} />
						</div>
					{/if}
					{#if user.passError}
						<div class="mt-3">
							<SectionProblem error={user.passError} name={m.adminUsersSourceStored()} />
						</div>
					{/if}

					<ul class="rights" aria-label={m.adminUsersRights()}>
						{#each RIGHT_NAMES as right (right)}
							{const has = $derived(user.limits.rights.includes(right))}
							<li class={[!has && 'is-missing']} title={right}>
								{#if has}
									<IconCheck class="size-4 text-[var(--accent)]" aria-hidden="true" />
								{:else}
									<IconMinus class="size-4" aria-hidden="true" />
									<span class="sr-only">{m.adminRightMissing()}</span>
								{/if}
								{RIGHT_LABELS[right]()}
							</li>
						{/each}
					</ul>

					{#if !user.rolesError}
						<RoleChange
							subject={user.identity.subject}
							{name}
							role={user.grant?.role ?? null}
							self={user.self}
							{sender}
							{question}
						/>
					{/if}
					<ActionNotice result={sender.outcome(notice(['grantRole', 'revokeRole']))} />
				{/snippet}
			</AdminCard>

			<AdminCard title={m.adminUsersIdentity()} icon={IconIdCard} id="identity">
				{#snippet children()}
					<dl class="admin-facts">
						<div>
							<dt>{m.adminUsersUid()}</dt>
							<dd class="copyable">
								<span class="font-mono text-sm">{data.uid}</span>
								<CopyButton text={String(data.uid)} label={m.adminUsersUid()} />
							</dd>
						</div>
						{#if user.identity.email}
							<div>
								<dt>{m.adminUsersEmail()}</dt>
								<dd class="copyable">
									<a class="plain" href="mailto:{user.identity.email}">{user.identity.email}</a>
									<CopyButton text={user.identity.email} label={m.adminUsersEmail()} />
								</dd>
							</div>
						{/if}
						{#if user.identity.telegramId}
							<div>
								<dt>{m.adminRolesTelegram()}</dt>
								<dd class="copyable">
									<a class="plain font-mono text-sm" href="tg://user?id={user.identity.telegramId}">
										{user.identity.telegramId}
									</a>
									<CopyButton
										text={String(user.identity.telegramId)}
										label={m.adminRolesTelegram()}
									/>
								</dd>
							</div>
						{/if}
						{#if user.username}
							<div>
								<dt>{m.adminUsersUsername()}</dt>
								<dd class="copyable">
									<a
										class="plain font-mono text-sm"
										href="https://t.me/{user.username}"
										target="_blank"
										rel="noreferrer">@{user.username}</a
									>
									<CopyButton text="@{user.username}" label={m.adminUsersUsername()} />
								</dd>
							</div>
						{/if}
						<div>
							<dt>{m.adminUsersFirstName()}</dt>
							<dd>{user.firstName || '—'}</dd>
						</div>
						<div>
							<dt>{m.adminRolesProvider()}</dt>
							<dd>
								{user.identity.provider ? providers[user.identity.provider] : m.adminUsersUnknown()}
							</dd>
						</div>
						<div>
							<dt>{m.adminUsersFirstSeen()}</dt>
							<dd>{user.firstAt ? formatDateTime(user.firstAt) : '—'}</dd>
						</div>
						<div>
							<dt>{m.adminUsersLastRole()}</dt>
							<dd>{user.lastRole ? roleLabel(user.lastRole) : '—'}</dd>
						</div>
					</dl>
					{#if !user.identity.subject}
						<p class="admin-empty mt-4">{m.adminUsersNoLogin()}</p>
					{/if}
				{/snippet}
			</AdminCard>
		</div>

		<AdminCard
			title={m.adminUsersPassesGifts()}
			icon={IconTicket}
			description={m.adminUsersPassesText()}
			id="passes"
			class="xl:col-span-2"
		>
			{#snippet actions()}
				<a class="admin-link" href="/admin/gifts#create">
					<IconPlus class="size-4" aria-hidden="true" />
					{m.adminGiftsCreate()}
				</a>
			{/snippet}
			{#snippet children()}
				{#if rows.length === 0}
					<p class="admin-empty">{m.adminUsersPassesEmpty()}</p>
				{:else}
					<PassLine passes={user.passes.entries} active={user.passes.active} now={data.checkedAt} />
					<div
						class={['admin-stack', user.passes.entries.length > 0 && 'mt-4']}
						role="region"
						aria-labelledby="passes"
					>
						<table class="admin-table">
							<thead>
								<tr>
									<th scope="col">{m.adminUsersSource()}</th>
									<th scope="col">{m.adminUsersPlan()}</th>
									<th scope="col">{m.adminUsersFrom()}</th>
									<th scope="col">{m.adminUsersGiftUntil()}</th>
									<th scope="col">{m.adminUsersGiftStatus()}</th>
								</tr>
							</thead>
							<tbody>
								{#each rows as row (row.key)}
									<tr>
										<td>
											{#if row.code}
												<a class="code" href="/admin/gifts/{encodeURIComponent(row.code)}">
													{row.code}
												</a>
												<span class="block text-xs text-[var(--muted)]">
													{m.adminUsersSourceGift()}
												</span>
											{:else}
												<span class="font-semibold text-[var(--strong)]">
													{SOURCES[row.source]()}
												</span>
											{/if}
										</td>
										<td data-label={m.adminUsersPlan()}>
											{row.kind === 'reset' ? m.adminUsersGiftQuota() : roleLabel(row.kind)}
											{#if row.days && row.kind !== 'reset'}
												· {daysText(row.days)}
											{/if}
										</td>
										<td data-label={m.adminUsersFrom()}>{row.at ? formatDateTime(row.at) : '—'}</td>
										<td data-label={m.adminUsersGiftUntil()}>
											{row.until ? formatDateTime(row.until) : '—'}
										</td>
										<td>
											<span class="admin-pill" data-tone={STATUS[row.status].tone}>
												{STATUS[row.status].label()}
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

		<AdminCard
			title={m.adminUsersHistory()}
			icon={IconHistory}
			description={m.adminUsersHistoryText()}
			id="history"
			class="xl:col-span-2"
		>
			{#snippet children()}
				{#if user.history.length === 0}
					<p class="admin-empty">{m.adminUsersHistoryEmpty()}</p>
				{:else}
					<PersonHistory events={user.history} now={data.checkedAt} />
				{/if}
			{/snippet}
		</AdminCard>
	</div>
{/if}

<Ask bind:this={question} />

<style>
	.rights {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
		gap: 0.4rem 1rem;
		margin-block: 1rem;
		font-size: 0.875rem;
		color: var(--strong);
	}
	.rights li {
		display: flex;
		gap: 0.5rem;
		line-height: 1.35;
	}
	.rights :global(svg) {
		flex: none;
		margin-top: 0.1rem;
	}
	.is-missing {
		color: var(--muted);
	}
	.copyable {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		min-height: 2rem;
	}
	.plain,
	.code {
		/* A finger gets 44 px; padding does not move the lines of inline text. */
		padding-block: 0.8rem;
		text-decoration: underline;
		text-decoration-color: color-mix(in srgb, currentColor 35%, transparent);
		text-underline-offset: 3px;
		overflow-wrap: anywhere;
	}
	.plain:hover,
	.code:hover {
		color: var(--accent);
		text-decoration-color: currentColor;
	}
	.code {
		font-family: var(--font-mono);
		font-size: 0.8125rem;
		font-weight: 700;
		color: var(--strong);
	}
</style>
