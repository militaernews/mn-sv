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
				class="entry"
				aria-labelledby="roles"
			>
				<noscript>
					<label class="admin-field">
						<span>{m.adminRolesProvider()}</span>
						<select name="provider" class="admin-input">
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
						<div class="target" role="status">
							<PersonMark name={target.name} role={target.role ?? target.person?.role} />
							<div class="min-w-0">
								<strong>{target.name}</strong>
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

				<fieldset class="roles">
					<legend>{m.adminRolesRole()}</legend>
					<label>
						<input type="radio" name="role" value="editor" bind:group={role} />
						<span>
							<strong>{m.adminRolesEditorLabel()}</strong>
							{editorMay.map((right) => RIGHT_LABELS[right]()).join(' · ')}
						</span>
					</label>
					<label>
						<input type="radio" name="role" value="admin" bind:group={role} />
						<span>
							<strong>{m.adminRolesAdminLabel()}</strong>
							{m.adminAccessPlus()}
							{adminMayToo.map((right) => RIGHT_LABELS[right]()).join(' · ')}
						</span>
					</label>
				</fieldset>

				<div class="send">
					<button
						type="submit"
						class="admin-button"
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
					<p class="admin-empty">{m.adminRolesEmpty()}</p>
				{:else}
					<FilterChips options={filters} bind:value={filter} label={m.adminRolesRole()} small />
					<div class="admin-stack is-holders mt-3" role="region" aria-labelledby="roles">
						<table class="admin-table">
							<thead>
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
									<th scope="col"><span class="sr-only">{m.adminRolesNone()}</span></th>
								</tr>
							</thead>
							<tbody>
								{#each shown as holder (holder.subject)}
									<tr class={[holder.subject === fresh && 'is-fresh']}>
										<td>
											<div class="person">
												<PersonMark name={nameOf(holder)} role={holder.role} />
												<div class="min-w-0">
													{#if holder.uid}
														<a class="plain" href="/admin/users/{holder.uid}">{nameOf(holder)}</a>
													{:else}
														<strong>{nameOf(holder)}</strong>
													{/if}
													{#if holder.self}<span class="admin-pill">{m.adminAccessYou()}</span>{/if}
													{#if holder.name}<code>{plainSubject(holder.subject)}</code>{/if}
												</div>
											</div>
										</td>
										<td>
											<span class="admin-pill" data-tone={roleTone(holder.role)}>
												{roleLabel(holder.role)}
											</span>
											{#if holder.until}
												<span class="more">
													{m.adminAccessUntil({ date: formatDate(holder.until) })}
												</span>
											{:else if holder.source === 'site'}
												<span class="more">{m.adminAccessBuiltIn()}</span>
											{:else if holder.since}
												<span class="more whitespace-nowrap">
													{m.adminAccessSince({ date: formatDate(holder.since) })}
												</span>
											{/if}
										</td>
										<td data-label={m.adminUsersLastSeen()} class="seen">
											{#if holder.lastAt}
												<span title={formatDateTime(holder.lastAt)}>
													{ago(holder.lastAt, data.checkedAt, locale)}
												</span>
											{:else}
												{data.peopleError ? '—' : m.adminAccessNever()}
											{/if}
										</td>
										<td class="act">
											{#if holder.source === 'direct'}
												<form
													method="POST"
													action="?/revokeRole"
													use:enhance={sender.form('revokeRole', change(holder, null))}
												>
													<input type="hidden" name="subject" value={holder.subject} />
													<button
														type="submit"
														class="admin-button-quiet"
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
														class="admin-button-quiet"
														disabled={sender.busy !== null}
													>
														{m.adminAccessKeep()}
													</button>
												</form>
											{:else}
												<span class="more">{m.adminAccessBuiltInText()}</span>
											{/if}
										</td>
									</tr>
								{:else}
									<tr><td colspan="4" class="none">{m.adminAccessNoOne()}</td></tr>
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
				class="entry is-invite"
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
				<label class="admin-field">
					<span>{m.adminInviteName()}</span>
					<input
						name="username"
						class="admin-input"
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
				<div class="send">
					<button
						type="submit"
						class="admin-button"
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
					<p class="admin-empty">{m.adminInvitesEmpty()}</p>
				{:else}
					<FilterChips
						options={inviteFilters}
						bind:value={inviteFilter}
						label={m.adminInvitesStatus()}
						small
					/>
					<div class="admin-stack mt-3" role="region" aria-labelledby="invites">
						<table class="admin-table">
							<thead>
								<tr>
									<th scope="col">{m.adminInviteFor()}</th>
									<th scope="col">{m.adminInvitesStatus()}</th>
									<th scope="col">{m.adminInviteMade()}</th>
									<th scope="col">{m.adminInvitesLink()}</th>
									<th scope="col"><span class="sr-only">{m.adminInvitesRevoke()}</span></th>
								</tr>
							</thead>
							<tbody>
								{#each shownInvites as one (one.code)}
									<tr class={[fresh && one.url === fresh && 'is-fresh']}>
										<td>
											<div class="person">
												<PersonMark name={inviteeOf(one)} role={one.role} />
												<div class="min-w-0">
													{#if one.uid}
														<a class="plain" href="/admin/users/{one.uid}">{inviteeOf(one)}</a>
													{:else}
														<strong>{inviteeOf(one)}</strong>
													{/if}
													{#if one.name}<code>tg:{one.telegramId}</code>{/if}
												</div>
											</div>
										</td>
										<td>
											<span class="admin-pill" data-tone={inviteTone(one)}>
												{STATE_LABELS[one.state]()}
											</span>
											<span class="more">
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
										<td data-label={m.adminInviteMade()} class="made">
											{#if one.by}
												{m.adminInviteBy({ when: formatDate(one.createdAt), name: one.by })}
											{:else}
												{formatDate(one.createdAt)}
											{/if}
										</td>
										<td class={['links', one.state !== 'open' && 'is-over']}>
											{#if one.state === 'open'}
												<CopyButton
													text={one.url}
													label={m.adminInviteCopy({ name: inviteeOf(one) })}
												/>
												<a
													class="icon-link"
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
										<td class="act">
											{#if one.state === 'open'}
												<form
													method="POST"
													action="?/revokeInvite"
													use:enhance={sender.form('revokeInvite', revoking(one))}
												>
													<input type="hidden" name="code" value={one.code} />
													<button
														type="submit"
														class="admin-button-quiet"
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
														class="admin-button-quiet"
														disabled={sender.busy !== null}
													>
														{m.adminInviteAgain()}
													</button>
												</form>
											{/if}
										</td>
									</tr>
								{:else}
									<tr><td colspan="5" class="none">{m.adminInviteNoneSuch()}</td></tr>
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
	.entry {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(17rem, 100%), 1fr));
		gap: 1rem 1.25rem;
		align-items: start;
	}
	@media (width >= 44rem) {
		.is-invite {
			grid-template-columns: 1.4fr 1fr 1fr;
		}
	}
	.send {
		display: flex;
		grid-column: 1 / -1;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.target {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		border-radius: 0.875rem;
		background: var(--bg-2);
		padding: 0.6rem 0.75rem;
		font-size: 0.8125rem;
		color: var(--muted);
		transition:
			opacity 180ms ease,
			transform 180ms ease;
	}
	@starting-style {
		.target {
			opacity: 0;
			transform: translateY(-0.25rem);
		}
	}
	.target strong {
		display: block;
		overflow-wrap: anywhere;
		color: var(--strong);
	}
	.roles {
		display: grid;
		gap: 0.5rem;
		min-width: 0;
	}
	.roles legend {
		margin-bottom: 0.25rem;
		font-size: 0.8125rem;
		font-weight: 700;
		color: var(--strong);
	}
	.roles label {
		display: flex;
		gap: 0.625rem;
		border: 1px solid var(--line);
		border-radius: 0.875rem;
		padding: 0.625rem 0.75rem;
		font-size: 0.8125rem;
		line-height: 1.4;
		color: var(--muted);
		cursor: pointer;
		transition:
			background-color 150ms ease,
			border-color 150ms ease;
	}
	.roles label:hover {
		border-color: color-mix(in oklab, var(--accent) 50%, var(--line));
	}
	.roles label:has(:checked) {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.roles label:has(:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.roles input {
		flex: none;
		width: 1.1rem;
		height: 1.1rem;
		margin-top: 0.1rem;
		accent-color: var(--accent);
	}
	.roles input:focus-visible {
		outline: none;
	}
	.roles strong {
		display: block;
		font-size: 0.875rem;
		color: var(--strong);
	}
	.person {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 0.625rem;
	}
	.person strong,
	.plain {
		font-weight: 700;
		overflow-wrap: anywhere;
		color: var(--strong);
	}
	.plain {
		padding-block: 0.8rem;
		text-decoration: underline;
		text-decoration-color: color-mix(in srgb, currentColor 35%, transparent);
		text-underline-offset: 3px;
	}
	.plain:hover {
		color: var(--accent);
		text-decoration-color: currentColor;
	}
	.person code {
		display: block;
		font-size: 0.75rem;
		overflow-wrap: anywhere;
		color: var(--muted);
	}
	.more {
		display: block;
		margin-top: 0.15rem;
		font-size: 0.75rem;
		color: var(--muted);
	}
	.is-holders td:first-child {
		width: 42%;
	}
	.act {
		width: 1%;
		text-align: right;
	}
	.none {
		padding-block: 1.25rem;
		text-align: center;
		color: var(--muted);
	}
	.links,
	.seen {
		white-space: nowrap;
	}
	.icon-link {
		position: relative;
		display: inline-grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 0.6rem;
		color: var(--muted);
		vertical-align: top;
		transition:
			background-color 150ms ease,
			color 150ms ease;
	}
	.icon-link::after {
		content: '';
		position: absolute;
		inset: -0.375rem;
	}
	.icon-link:hover {
		background: var(--accent-soft);
		color: var(--accent);
	}
	/* What has just changed stands out for a moment. */
	.is-fresh {
		animation: fresh 2.4s ease-out;
	}
	@keyframes fresh {
		from {
			background: color-mix(in oklab, var(--accent) 22%, transparent);
		}
	}
	@container admin-stack (width < 40rem) {
		.more {
			display: inline;
			margin-left: 0.35rem;
		}
		.act {
			width: auto;
			margin-left: auto;
		}
		/* Name and role take the whole width, the button stands beside the last line. */
		.is-holders tr {
			display: grid;
			grid-template-columns: minmax(0, 1fr) auto;
		}
		.is-holders td:first-child,
		.is-holders td:nth-child(2),
		.is-holders .act:has(.more) {
			grid-column: 1 / -1;
			width: auto;
			margin-left: 0;
			text-align: left;
		}
		.is-holders .act .more {
			margin-left: 0;
		}
		.seen {
			white-space: normal;
		}
		.is-holders .none {
			text-align: center;
		}
		.none,
		.made {
			flex: 1 1 100%;
		}
		.act:empty,
		.links.is-over {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.target {
			transition: none;
		}
	}
</style>
