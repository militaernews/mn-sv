<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import IconSend from '~icons/lucide/send';
	import IconUserCog from '~icons/lucide/user-cog';
	import IconUserPlus from '~icons/lucide/user-plus';
	import FilterChips from '#lib/FilterChips.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import ActionNotice from '#lib/admin/ActionNotice.svelte';
	import AdminCard from '#lib/admin/AdminCard.svelte';
	import ChoiceCards from '#lib/admin/ChoiceCards.svelte';
	import CopyButton from '#lib/admin/CopyButton.svelte';
	import DaysField from '#lib/admin/DaysField.svelte';
	import PageHead from '#lib/admin/PageHead.svelte';
	import PersonMark from '#lib/admin/PersonMark.svelte';
	import PersonPicker from '#lib/admin/PersonPicker.svelte';
	import SectionProblem from '#lib/admin/SectionProblem.svelte';
	import SortHead from '#lib/admin/SortHead.svelte';
	import {
		contactOf,
		HOLDER_COLUMNS,
		INVITE_STATES,
		plainSubject,
		readIdentity,
		type Holder,
		type InviteState
	} from '#lib/admin/access.js';
	import { inOrder, readOrder } from '#lib/admin/order.js';
	import { personName } from '#lib/admin/people.js';
	import { grantFields, RIGHT_LABELS, roleLabel, roleTone } from '#lib/admin/roles.js';
	import { roleSteps } from '#lib/admin/roleSteps.js';
	import type { AdminActionResult } from '#lib/admin/section.js';
	import { Sender, type Steps } from '#lib/admin/send.svelte.js';
	import { ago } from '#lib/convert/time.js';
	import { formatDate, formatDateTime } from '#lib/date.js';
	import Ask from '#lib/litfass/Ask.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { keepInUrl } from '#lib/navigate.js';
	import { m } from '#lib/paraglide/messages.js';
	import { RIGHT_NAMES, rightsFor } from '#lib/rights.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const asked = untrack(() => page.url.searchParams);
	const locale = $derived(localeState.value);
	const sender = new Sender();
	let question = $state<Ask>();
	/** What was changed last, so that the eye finds it in the list. */
	let fresh = $state('');

	const result = $derived(form as AdminActionResult | null);
	/** Results are shown next to the form that produced them. */
	const notice = (names: string[]) =>
		result?.action && names.includes(result.action) ? result : null;

	const holders = $derived(data.holders.ok ? data.holders.data : []);
	const nameOf = (holder: Holder) => holder.name ?? plainSubject(holder.subject);
	/** The role that is stored; the other sources cannot be changed here. */
	const directRole = (holder: Holder | undefined) =>
		holder?.source === 'direct' ? holder.role : null;

	// Who may do more
	const FILTERS = ['all', 'admin', 'editor', 'invite', 'never'] as const;
	type Filter = (typeof FILTERS)[number];
	const FITS: Record<Filter, (holder: Holder) => boolean> = {
		all: () => true,
		admin: ({ role }) => role === 'admin',
		editor: ({ role }) => role === 'editor',
		invite: ({ source }) => source === 'invite',
		never: ({ uid }) => uid === null
	};
	const FILTER_LABELS: Record<Filter, () => string> = {
		all: m.nmFilterAll,
		admin: m.adminRolesAdminLabel,
		editor: m.adminRolesEditorLabel,
		invite: m.adminAccessByInvite,
		never: m.adminAccessNever
	};
	let filter = $state<Filter>(FILTERS.find((name) => name === asked.get('role')) ?? 'all');
	let order = $state(readOrder(asked.get('sort'), HOLDER_COLUMNS, 'role'));
	const filters = $derived(
		FILTERS.map((id) => ({
			id,
			label: FILTER_LABELS[id](),
			count: holders.filter(FITS[id]).length
		})).filter(
			({ id, count }) => id === filter || (count > 0 && !(id === 'never' && data.peopleError))
		)
	);
	const shown = $derived(inOrder(holders.filter(FITS[filter]), order, HOLDER_COLUMNS, locale));

	const change = (holder: Holder, next: 'editor' | null) =>
		roleSteps({
			next: () => next,
			who: () => ({
				subject: holder.subject,
				name: nameOf(holder),
				role: directRole(holder),
				self: holder.self
			}),
			sender,
			question: () => question,
			done: ({ subject }) => (fresh = next ? subject : '')
		});

	// Giving a role
	let who = $state('');
	let role = $state<'editor' | 'admin'>('editor');
	const target = $derived.by(() => {
		const identity = readIdentity(who);
		if (!identity) return null;
		const person = data.people.find(({ subject }) => subject === identity.subject);
		const holder = holders.find(({ subject }) => subject === identity.subject);
		const name = person ? personName(person) : (holder?.name ?? identity.value);
		return { ...identity, person, name, role: directRole(holder), self: holder?.self };
	});
	const giving = roleSteps({
		next: () => role,
		who: () => target,
		sender,
		question: () => question,
		done: ({ subject }) => {
			fresh = subject;
			who = '';
		}
	});
	const give: Steps = {
		...giving,
		keep: true,
		ask: (sent) => {
			if (!target) return false;
			// A name was picked or an entry pasted from a list: the action wants the parts.
			sent.set('provider', target.provider);
			sent.set('value', target.value);
			return giving.ask(sent);
		}
	};
	const editorMay = RIGHT_NAMES.filter((right) => rightsFor('editor').has(right));
	const adminMayToo = RIGHT_NAMES.filter(
		(right) => rightsFor('admin').has(right) && !editorMay.includes(right)
	);
	const rights = (names: typeof RIGHT_NAMES) =>
		names.map((right) => RIGHT_LABELS[right]()).join(' · ');
	const roleChoices = $derived([
		{ value: 'editor' as const, label: roleLabel('editor'), text: rights(editorMay) },
		{
			value: 'admin' as const,
			label: roleLabel('admin'),
			text: `${m.adminAccessPlus()} ${rights(adminMayToo)}`
		}
	]);

	// Inviting
	let invited = $state('');
	let inviteName = $state('');
	let days = $state<number | null>(7);
	const guest = $derived.by(() => {
		const identity = readIdentity(invited);
		const holder = holders.find(({ subject }) => subject === identity?.subject);
		return (
			identity && { ...identity, name: holder ? nameOf(holder) : '', role: directRole(holder) }
		);
	});
	const invite: Steps = {
		keep: true,
		ask: (sent) => {
			if (!guest) return false;
			sent.set('telegramId', guest.value);
			return true;
		},
		done: ({ value }) => {
			fresh = value ?? '';
			invited = '';
			inviteName = '';
		}
	};

	const invites = $derived(data.invites.ok ? data.invites.data : []);
	type Invite = (typeof invites)[number];
	const STATE_LABELS: Record<InviteState, () => string> = {
		open: m.adminInvitesOpen,
		used: m.adminInvitesUsed,
		expired: m.adminInvitesExpired,
		revoked: m.adminInvitesRevoked
	};
	let inviteFilter = $state<InviteState | 'all'>(
		INVITE_STATES.find((name) => name === asked.get('invite')) ?? 'all'
	);
	const inviteFilters = $derived([
		{ id: 'all' as const, label: m.nmFilterAll(), count: invites.length },
		...INVITE_STATES.map((id) => ({
			id,
			label: STATE_LABELS[id](),
			count: invites.filter(({ state }) => state === id).length
		})).filter(({ id, count }) => count > 0 || id === inviteFilter)
	]);
	const shownInvites = $derived(
		invites.filter(({ state }) => inviteFilter === 'all' || state === inviteFilter)
	);
	const inviteeOf = ({ name, telegramId }: Pick<Invite, 'name' | 'telegramId'>) =>
		name ?? `tg:${telegramId}`;
	const endsSoon = ({ state, expiresAt }: Invite) =>
		state === 'open' && expiresAt - data.checkedAt < 86_400_000;
	const inviteTone = (one: Invite) =>
		one.state === 'open' ? (endsSoon(one) ? 'warn' : 'ok') : undefined;
	/** A new link helps only somebody who has neither a role nor an open invite. */
	const canRepeat = (one: Invite) =>
		(one.state === 'expired' || one.state === 'revoked') &&
		!one.role &&
		!invites.some(({ state, telegramId }) => state === 'open' && telegramId === one.telegramId);
	const revoking = (one: Invite): Steps => ({
		ask: async () =>
			(await question?.ask({
				title: m.adminInviteAskTitle({ name: inviteeOf(one) }),
				text: m.adminInviteAskText(),
				stay: m.adminKeep(),
				answers: [{ value: 'yes', label: m.adminInvitesRevoke(), tone: 'bad' }]
			})) === 'yes'
	});
	const share = (url: string) =>
		`https://t.me/share/url?${new URLSearchParams({ url, text: m.adminInviteShareText() })}`;

	$effect(() =>
		keepInUrl({ role: [filter, 'all'], sort: [order, 'role'], invite: [inviteFilter, 'all'] })
	);
</script>

<SeoHead title={m.adminNavAccess()} description={m.adminAccessText()} path="/admin/access" />

<PageHead title={m.adminNavAccess()} text={m.adminAccessText()} at={data.checkedAt} />

<div class="space-y-4">
	{#if data.peopleError}
		<SectionProblem error={data.peopleError} name={m.adminAccessNames()} />
	{/if}

	<AdminCard
		title={m.adminRolesTitle()}
		icon={IconUserCog}
		description={m.adminRolesText()}
		id="roles"
	>
		{#snippet children()}
			<form
				method="POST"
				action="?/grantRole"
				use:enhance={sender.form('grantRole', give)}
				class="grid grid-cols-[repeat(auto-fit,minmax(min(17rem,100%),1fr))] items-start gap-x-5 gap-y-4"
				aria-labelledby="roles"
			>
				<noscript>
					<label class="block text-[0.8125rem]">
						<span class="mb-1 block font-bold text-strong">{m.adminRolesProvider()}</span>
						<select
							name="provider"
							class="w-full min-h-11 rounded-xl border border-line bg-page-2 px-3 py-2 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
						>
							<option value="google">{m.adminRolesGoogle()}</option>
							<option value="telegram">{m.adminRolesTelegram()}</option>
						</select>
					</label>
				</noscript>
				<div class="min-w-0">
					<PersonPicker
						people={data.people}
						bind:value={who}
						name="value"
						label={m.adminAccessWho()}
						hint={target ? undefined : m.adminAccessWhoHint()}
					/>
					{#if target}
						<div
							class="flex items-center gap-2.5 rounded-[0.875rem] bg-page-2 px-3 py-[0.6rem] text-[0.8125rem] text-muted transition-[opacity,transform] duration-[180ms] ease-[ease] starting:-translate-y-1 starting:opacity-0 motion-reduce:transition-none"
							role="status"
						>
							<PersonMark name={target.name} role={target.role ?? target.person?.role} />
							<div class="min-w-0">
								<strong class="block [overflow-wrap:anywhere] text-strong">{target.name}</strong>
								{#if target.person}
									<span>
										{contactOf(target.person)} · {roleLabel(target.person.role)} ·
										{m.adminUsersLastSeen()}: {ago(target.person.lastAt, data.checkedAt, locale)}
									</span>
								{:else if !data.peopleError}
									<span>{m.adminAccessNew()}</span>
								{/if}
							</div>
						</div>
					{/if}
				</div>

				<ChoiceCards
					name="role"
					label={m.adminRolesRole()}
					options={roleChoices}
					bind:value={role}
				/>

				<div class="col-span-full flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
					<button
						type="submit"
						class="btn btn-primary h-auto min-h-11 rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
						disabled={sender.busy !== null || target?.role === role}
					>
						{#if sender.busy === 'grantRole'}
							{m.adminSaving()}
						{:else if target?.role && target.role !== role}
							{m.adminAccessChange({ role: roleLabel(role) })}
						{:else}
							{m.adminAccessGive()}
						{/if}
					</button>
					{#if target?.role === role}
						<p>{m.adminAccessHas({ name: target.name, role: roleLabel(role) })}</p>
					{/if}
				</div>
			</form>
			<ActionNotice result={sender.outcome(notice(['grantRole', 'revokeRole']))} />

			<div class="mt-6">
				{#if !data.holders.ok}
					<SectionProblem error={data.holders.error} />
				{:else if holders.length === 0}
					<p class="rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">{m.adminRolesEmpty()}</p>
				{:else}
					<FilterChips options={filters} bind:value={filter} label={m.adminRolesRole()} small />
					<!-- svelte-ignore a11y_no_noninteractive_tabindex -- wide table scrolls here -->
					<div
						class="@container mt-3 overflow-x-auto overscroll-x-contain rounded-xl border border-line bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
						role="region"
						aria-labelledby="roles"
						tabindex="0"
					>
						<table class="w-full border-collapse text-left text-sm @max-[40rem]:block">
							<thead class="@max-[40rem]:block @max-[40rem]:sr-only">
								<tr>
									<SortHead
										column="name"
										label={m.adminAccessPerson()}
										first={HOLDER_COLUMNS.name.first}
										bind:order
									/>
									<SortHead
										column="role"
										label={m.adminRolesRole()}
										first={HOLDER_COLUMNS.role.first}
										bind:order
									/>
									<SortHead
										column="seen"
										label={m.adminUsersLastSeen()}
										first={HOLDER_COLUMNS.seen.first}
										bind:order
									/>
									<th
										class="whitespace-nowrap bg-page-2 px-3 py-2 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
										scope="col"><span class="sr-only">{m.adminRolesNone()}</span></th
									>
								</tr>
							</thead>
							<tbody class="@max-[40rem]:block [&>tr+tr]:border-t [&>tr+tr]:border-line">
								{#each shown as holder (holder.subject)}
									<tr
										class={[
											'@max-[40rem]:grid @max-[40rem]:grid-cols-[minmax(0,1fr)_auto] @max-[40rem]:items-center @max-[40rem]:gap-x-4 @max-[40rem]:gap-y-1.5 @max-[40rem]:px-3.5 @max-[40rem]:py-3',
											holder.subject === fresh && 'motion-safe:animate-[access-fresh_2.4s_ease-out]'
										]}
									>
										<td
											class="w-[42%] px-3 py-2 align-middle @max-[40rem]:col-span-full @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:w-auto @max-[40rem]:p-0 @max-[40rem]:text-left"
										>
											<div class="flex min-w-0 items-center gap-2.5">
												<PersonMark name={nameOf(holder)} role={holder.role} />
												<div class="min-w-0">
													{#if holder.uid}
														<a
															class="py-[0.8rem] font-bold [overflow-wrap:anywhere] text-strong underline decoration-[color-mix(in_srgb,currentColor_35%,transparent)] underline-offset-[3px] hover:text-accent hover:decoration-current"
															href="/admin/users/{holder.uid}">{nameOf(holder)}</a
														>
													{:else}
														<strong class="font-bold [overflow-wrap:anywhere] text-strong"
															>{nameOf(holder)}</strong
														>
													{/if}
													{#if holder.self}<span
															class="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--tone,var(--muted))_13%,transparent)] px-2 py-0.5 text-[0.7rem] font-bold whitespace-nowrap text-[var(--tone-ink,var(--muted))]"
															>{m.adminAccessYou()}</span
														>{/if}
													{#if holder.name}<code
															class="block text-xs [overflow-wrap:anywhere] text-muted"
															>{plainSubject(holder.subject)}</code
														>{/if}
												</div>
											</div>
										</td>
										<td
											class="px-3 py-2 align-middle @max-[40rem]:col-span-full @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:w-auto @max-[40rem]:p-0 @max-[40rem]:text-left"
										>
											<span
												class="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--tone,var(--muted))_13%,transparent)] px-2 py-0.5 text-[0.7rem] font-bold whitespace-nowrap text-[var(--tone-ink,var(--muted))]"
												data-tone={roleTone(holder.role)}
											>
												{roleLabel(holder.role)}
											</span>
											{#if holder.until}
												<span
													class="mt-[0.15rem] block text-xs text-muted @max-[40rem]:mt-0 @max-[40rem]:ml-[0.35rem] @max-[40rem]:inline"
												>
													{m.adminAccessUntil({ date: formatDate(holder.until) })}
												</span>
											{:else if holder.source === 'site'}
												<span
													class="mt-[0.15rem] block text-xs text-muted @max-[40rem]:mt-0 @max-[40rem]:ml-[0.35rem] @max-[40rem]:inline"
													>{m.adminAccessBuiltIn()}</span
												>
											{:else if holder.since}
												<span
													class="mt-[0.15rem] block text-xs whitespace-nowrap text-muted @max-[40rem]:mt-0 @max-[40rem]:ml-[0.35rem] @max-[40rem]:inline"
												>
													{m.adminAccessSince({ date: formatDate(holder.since) })}
												</span>
											{/if}
										</td>
										<td
											class="whitespace-nowrap px-3 py-2 align-middle @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0 @max-[40rem]:whitespace-normal @max-[40rem]:text-[0.8125rem] @max-[40rem]:before:text-muted @max-[40rem]:before:content-[attr(data-label)_':_']"
											data-label={m.adminUsersLastSeen()}
										>
											{#if holder.lastAt}
												<span title={formatDateTime(holder.lastAt)}>
													{ago(holder.lastAt, data.checkedAt, locale)}
												</span>
											{:else}
												{data.peopleError ? '—' : m.adminAccessNever()}
											{/if}
										</td>
										<td
											class="w-[1%] px-3 py-2 text-right align-middle @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:w-auto @max-[40rem]:p-0 @max-[40rem]:ml-auto @max-[40rem]:has-[.more]:col-span-full @max-[40rem]:has-[.more]:ml-0 @max-[40rem]:has-[.more]:text-left @max-[40rem]:has-[.more]:w-auto @max-[40rem]:[&_.more]:ml-0 @max-[40rem]:empty:hidden"
										>
											{#if holder.source === 'direct'}
												<form
													method="POST"
													action="?/revokeRole"
													use:enhance={sender.form('revokeRole', change(holder, null))}
												>
													<input type="hidden" name="subject" value={holder.subject} />
													<button
														type="submit"
														class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
														disabled={sender.busy !== null}
														aria-label={m.adminAccessTakeFrom({ name: nameOf(holder) })}
													>
														{m.adminRolesNone()}
													</button>
												</form>
											{:else if holder.source === 'invite'}
												{const fields = $derived(grantFields(holder.subject))}
												<form
													method="POST"
													action="?/grantRole"
													use:enhance={sender.form('grantRole', change(holder, 'editor'))}
												>
													<input type="hidden" name="provider" value={fields?.provider} />
													<input type="hidden" name="value" value={fields?.value} />
													<input type="hidden" name="role" value="editor" />
													<button
														type="submit"
														class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
														disabled={sender.busy !== null}
													>
														{m.adminAccessKeep()}
													</button>
												</form>
											{:else}
												<span
													class="mt-[0.15rem] block text-xs text-muted @max-[40rem]:mt-0 @max-[40rem]:ml-[0.35rem] @max-[40rem]:inline"
													>{m.adminAccessBuiltInText()}</span
												>
											{/if}
										</td>
									</tr>
								{:else}
									<tr
										><td
											colspan="4"
											class="px-3 py-5 text-center text-muted @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:flex-[1_1_100%] @max-[40rem]:px-0 @max-[40rem]:py-5"
											>{m.adminAccessNoOne()}</td
										></tr
									>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</div>
		{/snippet}
	</AdminCard>

	<AdminCard
		title={m.adminInvitesTitle()}
		icon={IconUserPlus}
		description={m.adminInvitesText()}
		id="invites"
	>
		{#snippet children()}
			<form
				method="POST"
				action="?/createInvite"
				use:enhance={sender.form('createInvite', invite)}
				class="grid grid-cols-[repeat(auto-fit,minmax(min(17rem,100%),1fr))] items-start gap-x-5 gap-y-4 min-[44rem]:grid-cols-[1.4fr_1fr_1fr]"
				aria-labelledby="invites"
			>
				<div class="min-w-0">
					<PersonPicker
						people={data.people}
						bind:value={invited}
						name="telegramId"
						label={m.adminAccessWhoTelegram()}
						telegram
						onpick={(person) => (inviteName = personName(person))}
					/>
				</div>
				<label class="block text-[0.8125rem]">
					<span class="mb-1 block font-bold text-strong">{m.adminInviteName()}</span>
					<input
						name="username"
						class="w-full min-h-11 rounded-xl border border-line bg-page-2 px-3 py-2 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
						maxlength="64"
						autocomplete="off"
						bind:value={inviteName}
					/>
				</label>
				<DaysField
					bind:value={days}
					label={m.adminInvitesDays()}
					presets={[1, 7, 30]}
					from={data.checkedAt}
				/>
				<div class="col-span-full flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
					<button
						type="submit"
						class="btn btn-primary h-auto min-h-11 rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
						disabled={sender.busy !== null || Boolean(guest?.role)}
					>
						{sender.busy === 'createInvite' ? m.adminSaving() : m.adminInvitesCreate()}
					</button>
					{#if guest?.role}
						<p>{m.adminAccessHas({ name: guest.name, role: roleLabel(guest.role) })}</p>
					{/if}
				</div>
			</form>
			<ActionNotice result={notice(['createInvite', 'revokeInvite'])} />

			<div class="mt-6">
				{#if !data.invites.ok}
					<SectionProblem error={data.invites.error} />
				{:else if invites.length === 0}
					<p class="rounded-xl bg-page-2 px-4 py-3.5 text-sm text-muted">{m.adminInvitesEmpty()}</p>
				{:else}
					<FilterChips
						options={inviteFilters}
						bind:value={inviteFilter}
						label={m.adminInvitesStatus()}
						small
					/>
					<!-- svelte-ignore a11y_no_noninteractive_tabindex -- wide table scrolls here -->
					<div
						class="@container mt-3 overflow-x-auto overscroll-x-contain rounded-xl border border-line bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
						role="region"
						aria-labelledby="invites"
						tabindex="0"
					>
						<table class="w-full border-collapse text-left text-sm @max-[40rem]:block">
							<thead class="@max-[40rem]:block @max-[40rem]:sr-only">
								<tr>
									<th
										class="whitespace-nowrap bg-page-2 px-3 py-2 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
										scope="col">{m.adminInviteFor()}</th
									>
									<th
										class="whitespace-nowrap bg-page-2 px-3 py-2 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
										scope="col">{m.adminInvitesStatus()}</th
									>
									<th
										class="whitespace-nowrap bg-page-2 px-3 py-2 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
										scope="col">{m.adminInviteMade()}</th
									>
									<th
										class="whitespace-nowrap bg-page-2 px-3 py-2 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
										scope="col">{m.adminInvitesLink()}</th
									>
									<th
										class="whitespace-nowrap bg-page-2 px-3 py-2 align-middle text-[0.7rem] font-bold tracking-[0.06em] uppercase text-muted"
										scope="col"><span class="sr-only">{m.adminInvitesRevoke()}</span></th
									>
								</tr>
							</thead>
							<tbody class="@max-[40rem]:block [&>tr+tr]:border-t [&>tr+tr]:border-line">
								{#each shownInvites as one (one.code)}
									<tr
										class={[
											'@max-[40rem]:flex @max-[40rem]:flex-wrap @max-[40rem]:items-center @max-[40rem]:gap-x-4 @max-[40rem]:gap-y-1.5 @max-[40rem]:px-3.5 @max-[40rem]:py-3',
											fresh &&
												one.url === fresh &&
												'motion-safe:animate-[access-fresh_2.4s_ease-out]'
										]}
									>
										<td
											class="px-3 py-2 align-middle @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:flex-[1_1_100%] @max-[40rem]:p-0"
										>
											<div class="flex min-w-0 items-center gap-2.5">
												<PersonMark name={inviteeOf(one)} role={one.role} />
												<div class="min-w-0">
													{#if one.uid}
														<a
															class="py-[0.8rem] font-bold [overflow-wrap:anywhere] text-strong underline decoration-[color-mix(in_srgb,currentColor_35%,transparent)] underline-offset-[3px] hover:text-accent hover:decoration-current"
															href="/admin/users/{one.uid}">{inviteeOf(one)}</a
														>
													{:else}
														<strong class="font-bold [overflow-wrap:anywhere] text-strong"
															>{inviteeOf(one)}</strong
														>
													{/if}
													{#if one.name}<code
															class="block text-xs [overflow-wrap:anywhere] text-muted"
															>tg:{one.telegramId}</code
														>{/if}
												</div>
											</div>
										</td>
										<td
											class="px-3 py-2 align-middle @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0"
										>
											<span
												class="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--tone,var(--muted))_13%,transparent)] px-2 py-0.5 text-[0.7rem] font-bold whitespace-nowrap text-[var(--tone-ink,var(--muted))]"
												data-tone={inviteTone(one)}
											>
												{STATE_LABELS[one.state]()}
											</span>
											<span
												class="mt-[0.15rem] block text-xs text-muted @max-[40rem]:mt-0 @max-[40rem]:ml-[0.35rem] @max-[40rem]:inline"
											>
												{#if one.state === 'open'}
													{m.adminInviteEnds({ when: ago(one.expiresAt, data.checkedAt, locale) })}
												{:else}
													{ago(
														one.usedAt ?? one.revokedAt ?? one.expiresAt,
														data.checkedAt,
														locale
													)}
												{/if}
												{#if one.role}
													· {roleLabel(one.role)}
												{:else if one.accessUntil && one.accessUntil > data.checkedAt}
													· {m.adminInviteAccess({ date: formatDate(one.accessUntil) })}
												{/if}
											</span>
										</td>
										<td
											class="px-3 py-2 align-middle @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:flex-[1_1_100%] @max-[40rem]:p-0 @max-[40rem]:text-[0.8125rem] @max-[40rem]:before:text-muted @max-[40rem]:before:content-[attr(data-label)_':_']"
											data-label={m.adminInviteMade()}
										>
											{#if one.by}
												{m.adminInviteBy({ when: formatDate(one.createdAt), name: one.by })}
											{:else}
												{formatDate(one.createdAt)}
											{/if}
										</td>
										<td
											class={[
												'px-3 py-2 align-middle whitespace-nowrap',
												one.state === 'open'
													? '@max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:p-0'
													: '@max-[40rem]:hidden'
											]}
										>
											{#if one.state === 'open'}
												<CopyButton
													text={one.url}
													label={m.adminInviteCopy({ name: inviteeOf(one) })}
												/>
												<a
													class="relative inline-grid size-8 place-items-center rounded-[0.6rem] align-top text-muted transition-[background-color,color] duration-150 ease-[ease] after:absolute after:inset-[-0.375rem] after:content-[''] hover:bg-accent-soft hover:text-accent"
													href={share(one.url)}
													target="_blank"
													rel="noreferrer"
													aria-label="{m.adminInviteShare()}: {inviteeOf(one)}"
													title={m.adminInviteShare()}
												>
													<IconSend class="size-4" aria-hidden="true" />
												</a>
											{/if}
										</td>
										<td
											class="w-[1%] px-3 py-2 text-right align-middle @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:w-auto @max-[40rem]:p-0 @max-[40rem]:ml-auto @max-[40rem]:empty:hidden"
										>
											{#if one.state === 'open'}
												<form
													method="POST"
													action="?/revokeInvite"
													use:enhance={sender.form('revokeInvite', revoking(one))}
												>
													<input type="hidden" name="code" value={one.code} />
													<button
														type="submit"
														class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
														disabled={sender.busy !== null}
														aria-label={m.adminInviteRevokeFor({ name: inviteeOf(one) })}
													>
														{m.adminInvitesRevoke()}
													</button>
												</form>
											{:else if canRepeat(one)}
												<form
													method="POST"
													action="?/createInvite"
													use:enhance={sender.form('createInvite', {
														done: ({ value }) => (fresh = value ?? '')
													})}
												>
													<input type="hidden" name="telegramId" value={one.telegramId} />
													<input type="hidden" name="username" value={one.username ?? ''} />
													<input type="hidden" name="days" value="7" />
													<button
														type="submit"
														class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
														disabled={sender.busy !== null}
													>
														{m.adminInviteAgain()}
													</button>
												</form>
											{/if}
										</td>
									</tr>
								{:else}
									<tr
										><td
											colspan="5"
											class="px-3 py-5 text-center text-muted @max-[40rem]:block @max-[40rem]:min-w-0 @max-[40rem]:flex-[1_1_100%] @max-[40rem]:px-0 @max-[40rem]:py-5"
											>{m.adminInviteNoneSuch()}</td
										></tr
									>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</div>
		{/snippet}
	</AdminCard>
</div>

<Ask bind:this={question} />

<style>
	@keyframes -global-access-fresh {
		from {
			background: color-mix(in oklab, var(--accent) 22%, transparent);
		}
	}
</style>
