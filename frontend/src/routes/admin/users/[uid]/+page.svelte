<script lang="ts">
	import { enhance } from '$app/forms';
	import { refreshAll } from '$app/navigation';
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
	import BackLink from '#lib/admin/BackLink.svelte';
	import EventHistory from '#lib/admin/EventHistory.svelte';
	import CopyButton from '#lib/admin/CopyButton.svelte';
	import MeterList from '#lib/admin/MeterList.svelte';
	import PageHead from '#lib/admin/PageHead.svelte';
	import PassLine from '#lib/admin/PassLine.svelte';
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
</script>

<SeoHead
	title={user ? `${name} · ${m.adminNavUsers()}` : m.adminNavUsers()}
	description={m.adminUsersText()}
	path="/admin/users/{data.uid}"
/>

<BackLink href="/admin/users">{m.adminPersonBack()}</BackLink>

{#if !data.user.ok}
	<PageHead title="#{data.uid}" at={data.checkedAt} />
	<SectionProblem error={data.user.error} />
{:else if !user}
	<PageHead title={m.adminPersonUnknown()} at={data.checkedAt} />
	<div class="rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">
		<p>{m.adminPersonUnknownText({ uid: data.uid })}</p>
		<a
			class="btn btn-primary h-auto min-h-11 rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 mt-4"
			href="/admin/users?q={data.uid}"
		>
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
				<span
					class="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--tone,var(--muted))_13%,transparent)] px-2 py-0.5 text-[0.7rem] font-bold whitespace-nowrap text-[var(--tone-ink,var(--muted))]"
					data-tone={roleTone(user.limits.role)}
				>
					{roleLabel(user.limits.role)}
				</span>
				{#if user.lastAt}
					<span class="text-muted">
						{m.adminUsersLastSeen()}:
						<time
							class="text-ink"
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
					<p class="flex items-center gap-2 text-lg font-extrabold text-strong">
						{#if user.limits.unlimited}
							<IconInfinity class="size-6 text-accent" aria-hidden="true" />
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
						<button
							type="submit"
							class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
							disabled={sender.busy !== null}
						>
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
					<h3 class="mt-5 mb-2 text-sm font-bold text-strong">
						{m.adminUsersOpens()}
						<span class="font-normal text-muted">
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
					<p class="text-lg font-extrabold text-strong">{roleLabel(user.limits.role)}</p>
					<p class="text-sm text-muted">{reason}</p>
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

					<ul
						class="my-4 grid list-none grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-x-4 gap-y-[0.4rem] text-sm text-strong"
						aria-label={m.adminUsersRights()}
					>
						{#each RIGHT_NAMES as right (right)}
							{const has = $derived(user.limits.rights.includes(right))}
							<li class={['flex gap-2 leading-[1.35]', !has && 'text-muted']} title={right}>
								{#if has}
									<IconCheck class="mt-[0.1rem] size-4 shrink-0 text-accent" aria-hidden="true" />
								{:else}
									<IconMinus class="mt-[0.1rem] size-4 shrink-0" aria-hidden="true" />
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
					<dl
						class="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-x-6 gap-y-3 [&_dt]:text-xs [&_dt]:font-semibold [&_dt]:text-muted [&_dd]:mt-0.5 [&_dd]:[overflow-wrap:anywhere] [&_dd]:text-strong"
					>
						<div>
							<dt>{m.adminUsersUid()}</dt>
							<dd class="flex min-h-8 items-center gap-1">
								<span class="font-mono text-sm">{data.uid}</span>
								<CopyButton text={String(data.uid)} label={m.adminUsersUid()} />
							</dd>
						</div>
						{#if user.identity.email}
							<div>
								<dt>{m.adminUsersEmail()}</dt>
								<dd class="flex min-h-8 items-center gap-1">
									<a
										class="py-[0.8rem] font-bold [overflow-wrap:anywhere] text-strong underline decoration-[color-mix(in_srgb,currentColor_35%,transparent)] underline-offset-[3px] hover:text-accent hover:decoration-current"
										href="mailto:{user.identity.email}">{user.identity.email}</a
									>
									<CopyButton text={user.identity.email} label={m.adminUsersEmail()} />
								</dd>
							</div>
						{/if}
						{#if user.identity.telegramId}
							<div>
								<dt>{m.adminRolesTelegram()}</dt>
								<dd class="flex min-h-8 items-center gap-1">
									<a
										class="py-[0.8rem] font-mono text-sm font-bold [overflow-wrap:anywhere] text-strong underline decoration-[color-mix(in_srgb,currentColor_35%,transparent)] underline-offset-[3px] hover:text-accent hover:decoration-current"
										href="tg://user?id={user.identity.telegramId}"
									>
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
								<dd class="flex min-h-8 items-center gap-1">
									<a
										class="py-[0.8rem] font-mono text-sm font-bold [overflow-wrap:anywhere] text-strong underline decoration-[color-mix(in_srgb,currentColor_35%,transparent)] underline-offset-[3px] hover:text-accent hover:decoration-current"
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
						<p class="mt-4 rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">
							{m.adminUsersNoLogin()}
						</p>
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
				<a
					class="inline-flex min-h-11 items-center gap-1 -my-2.5 text-[0.8125rem] font-bold text-accent whitespace-nowrap hover:underline hover:underline-offset-[3px]"
					href="/admin/gifts#create"
				>
					<IconPlus class="size-4" aria-hidden="true" />
					{m.adminGiftsCreate()}
				</a>
			{/snippet}
			{#snippet children()}
				{#if rows.length === 0}
					<p class="rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">
						{m.adminUsersPassesEmpty()}
					</p>
				{:else}
					<PassLine passes={user.passes.entries} active={user.passes.active} now={data.checkedAt} />
					<!-- svelte-ignore a11y_no_noninteractive_tabindex -- wide table scrolls here -->
					<div
						class={[
							'@container overflow-x-auto overscroll-x-contain rounded-xl border border-line bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
							user.passes.entries.length > 0 && 'mt-4'
						]}
						role="region"
						aria-labelledby="passes"
						tabindex="0"
					>
						<table class="w-full border-collapse text-left text-sm @max-[40rem]:block">
							<thead class="@max-[40rem]:block @max-[40rem]:sr-only">
								<tr>
									<th
										class="whitespace-nowrap bg-page-2 px-3 py-2 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
										scope="col">{m.adminUsersSource()}</th
									>
									<th
										class="whitespace-nowrap bg-page-2 px-3 py-2 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
										scope="col">{m.adminUsersPlan()}</th
									>
									<th
										class="whitespace-nowrap bg-page-2 px-3 py-2 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
										scope="col">{m.adminUsersFrom()}</th
									>
									<th
										class="whitespace-nowrap bg-page-2 px-3 py-2 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
										scope="col">{m.adminUsersGiftUntil()}</th
									>
									<th
										class="whitespace-nowrap bg-page-2 px-3 py-2 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
										scope="col">{m.adminUsersGiftStatus()}</th
									>
								</tr>
							</thead>
							<tbody class="@max-[40rem]:block [&>tr+tr]:border-t [&>tr+tr]:border-line">
								{#each rows as row (row.key)}
									<tr
										class="@max-[40rem]:flex @max-[40rem]:flex-wrap @max-[40rem]:items-center @max-[40rem]:gap-x-4 @max-[40rem]:gap-y-1.5 @max-[40rem]:px-3.5 @max-[40rem]:py-3"
									>
										<td
											class="px-3 py-2 align-middle @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:flex-[1_1_100%] @max-[40rem]:p-0"
										>
											{#if row.code}
												<a
													class="py-[0.8rem] font-mono text-[0.8125rem] font-bold [overflow-wrap:anywhere] text-strong underline decoration-[color-mix(in_srgb,currentColor_35%,transparent)] underline-offset-[3px] hover:text-accent hover:decoration-current"
													href="/admin/gifts/{encodeURIComponent(row.code)}"
												>
													{row.code}
												</a>
												<span class="block text-xs text-muted">
													{m.adminUsersSourceGift()}
												</span>
											{:else}
												<span class="font-semibold text-strong">
													{SOURCES[row.source]()}
												</span>
											{/if}
										</td>
										<td
											class="px-3 py-2 align-middle @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0 @max-[40rem]:text-[0.8125rem] @max-[40rem]:before:text-muted @max-[40rem]:before:content-[attr(data-label)_':_']"
											data-label={m.adminUsersPlan()}
										>
											{row.kind === 'reset' ? m.adminUsersGiftQuota() : roleLabel(row.kind)}
											{#if row.days && row.kind !== 'reset'}
												· {daysText(row.days)}
											{/if}
										</td>
										<td
											class="px-3 py-2 align-middle @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0 @max-[40rem]:text-[0.8125rem] @max-[40rem]:before:text-muted @max-[40rem]:before:content-[attr(data-label)_':_']"
											data-label={m.adminUsersFrom()}>{row.at ? formatDateTime(row.at) : '—'}</td
										>
										<td
											class="px-3 py-2 align-middle @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0 @max-[40rem]:text-[0.8125rem] @max-[40rem]:before:text-muted @max-[40rem]:before:content-[attr(data-label)_':_']"
											data-label={m.adminUsersGiftUntil()}
										>
											{row.until ? formatDateTime(row.until) : '—'}
										</td>
										<td
											class="px-3 py-2 align-middle @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0"
										>
											<span
												class="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--tone,var(--muted))_13%,transparent)] px-2 py-0.5 text-[0.7rem] font-bold whitespace-nowrap text-[var(--tone-ink,var(--muted))]"
												data-tone={STATUS[row.status].tone}
											>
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
					<p class="rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">
						{m.adminUsersHistoryEmpty()}
					</p>
				{:else}
					<EventHistory events={user.history} now={data.checkedAt} />
				{/if}
			{/snippet}
		</AdminCard>
	</div>
{/if}

<Ask bind:this={question} />
