<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import IconUserCog from '~icons/lucide/user-cog';
	import IconUserPlus from '~icons/lucide/user-plus';
	import SeoHead from '#lib/SeoHead.svelte';
	import ActionNotice from '#lib/admin/ActionNotice.svelte';
	import AdminCard from '#lib/admin/AdminCard.svelte';
	import type { AdminActionResult } from '#lib/admin/section.js';
	import { formatDate } from '#lib/date.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let provider = $state<'google' | 'telegram'>('google');
	let busy = $state<string | null>(null);

	const submit =
		(name: string, confirmText?: string): SubmitFunction =>
		({ cancel }) => {
			if (confirmText && !confirm(confirmText)) return cancel();
			busy = name;
			return async ({ update }) => {
				// Resets the form after a success and reloads the tables.
				await update();
				busy = null;
			};
		};

	const result = $derived(form as AdminActionResult | null);
	/** Results are shown next to the form that produced them. */
	const notice = (names: string[]) =>
		result?.action && names.includes(result.action) ? result : null;
	const statusLabel = {
		open: m.adminInvitesOpen,
		used: m.adminInvitesUsed,
		revoked: m.adminInvitesRevoked,
		expired: m.adminInvitesExpired
	};
	const statusTone = { open: 'ok', used: undefined, revoked: 'bad', expired: 'warn' } as const;
</script>

<SeoHead title={m.adminNavAccess()} description={m.adminAccessText()} path="/admin/access" />

<h1 class="text-2xl font-extrabold tracking-tight text-[var(--strong)] sm:text-3xl">
	{m.adminNavAccess()}
</h1>
<p class="mt-1 text-sm text-[var(--muted)]">{m.adminAccessText()}</p>

<div class="mt-5 space-y-4">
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
				use:enhance={submit('grantRole')}
				class="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)_9rem_auto] sm:items-end"
			>
				<label class="admin-field">
					<span>{m.adminRolesProvider()}</span>
					<select name="provider" class="admin-input" bind:value={provider}>
						<option value="google">{m.adminRolesGoogle()}</option>
						<option value="telegram">{m.adminRolesTelegram()}</option>
					</select>
				</label>
				<label class="admin-field">
					<span>{provider === 'telegram' ? m.adminRolesTelegram() : m.adminRolesGoogle()}</span>
					{#if provider === 'telegram'}
						<input
							name="value"
							class="admin-input"
							inputmode="numeric"
							pattern="[0-9]+"
							autocomplete="off"
							required
						/>
					{:else}
						<input name="value" class="admin-input" type="email" autocomplete="off" required />
					{/if}
				</label>
				<label class="admin-field">
					<span>{m.adminRolesRole()}</span>
					<select name="role" class="admin-input">
						<option value="editor">{m.adminRolesEditorLabel()}</option>
						<option value="admin">{m.adminRolesAdminLabel()}</option>
					</select>
				</label>
				<button type="submit" class="admin-button" disabled={busy !== null}>
					{busy === 'grantRole' ? m.adminSaving() : m.adminRolesGrant()}
				</button>
			</form>
			<ActionNotice result={notice(['grantRole', 'revokeRole'])} />

			<h3 id="roles-list" class="mt-6 text-sm font-bold text-[var(--strong)]">
				{m.adminRolesList()}
			</h3>
			<div class="mt-2">
				{#if !data.roles.ok}
					<div class="admin-unavailable" role="status">
						{m.adminSectionUnavailable()} <code class="text-xs">{data.roles.error}</code>
					</div>
				{:else if data.roles.data.length === 0}
					<p class="admin-empty">{m.adminRolesEmpty()}</p>
				{:else}
					<!-- svelte-ignore a11y_no_noninteractive_tabindex (keyboard users must be able to scroll the table) -->
					<div class="admin-table-wrap" tabindex="0" role="region" aria-labelledby="roles-list">
						<table class="admin-table">
							<thead>
								<tr>
									<th scope="col">{m.adminRolesValue()}</th>
									<th scope="col">{m.adminRolesRole()}</th>
									<th scope="col">{m.adminRolesGrantedAt()}</th>
									<th scope="col"><span class="sr-only">{m.adminRolesNone()}</span></th>
								</tr>
							</thead>
							<tbody>
								{#each data.roles.data as grant (grant.subject)}
									<tr>
										<td class="font-mono text-xs break-all">
											<a
												class="admin-link"
												href="/admin/users?q={encodeURIComponent(grant.subject)}"
												title={m.adminUsersFind()}
											>
												{grant.subject}
											</a>
										</td>
										<td>
											<span class="admin-pill" data-tone={grant.role === 'admin' ? 'warn' : 'ok'}>
												{grant.role === 'admin'
													? m.adminRolesAdminLabel()
													: m.adminRolesEditorLabel()}
											</span>
										</td>
										<td class="font-mono text-xs whitespace-nowrap">
											{grant.grantedAt > 1 ? formatDate(grant.grantedAt) : '—'}
										</td>
										<td class="text-right">
											<form
												method="POST"
												action="?/revokeRole"
												use:enhance={submit(
													'revokeRole',
													m.adminRolesConfirmRevoke({ subject: grant.subject })
												)}
											>
												<input type="hidden" name="subject" value={grant.subject} />
												<button type="submit" class="admin-button-quiet" disabled={busy !== null}>
													{m.adminRolesNone()}
												</button>
											</form>
										</td>
									</tr>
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
				use:enhance={submit('createInvite')}
				class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7rem_auto] sm:items-end"
			>
				<label class="admin-field">
					<span>{m.adminInvitesTelegramId()}</span>
					<input
						name="telegramId"
						class="admin-input"
						inputmode="numeric"
						pattern="[0-9]+"
						autocomplete="off"
						required
					/>
				</label>
				<label class="admin-field">
					<span>{m.adminInvitesUsername()}</span>
					<input
						name="username"
						class="admin-input"
						maxlength="64"
						autocomplete="off"
						placeholder={m.adminInvitesUsernameHint()}
					/>
				</label>
				<label class="admin-field">
					<span>{m.adminInvitesDays()}</span>
					<input name="days" class="admin-input" type="number" min="1" max="90" value="7" />
				</label>
				<button type="submit" class="admin-button" disabled={busy !== null}>
					{busy === 'createInvite' ? m.adminSaving() : m.adminInvitesCreate()}
				</button>
			</form>
			<ActionNotice result={notice(['createInvite', 'revokeInvite'])} />

			<h3 id="invites-list" class="mt-6 text-sm font-bold text-[var(--strong)]">
				{m.adminInvitesList()}
			</h3>
			<div class="mt-2">
				{#if !data.invites.ok}
					<div class="admin-unavailable" role="status">
						{m.adminSectionUnavailable()} <code class="text-xs">{data.invites.error}</code>
					</div>
				{:else if data.invites.data.length === 0}
					<p class="admin-empty">{m.adminInvitesEmpty()}</p>
				{:else}
					<!-- svelte-ignore a11y_no_noninteractive_tabindex (keyboard users must be able to scroll the table) -->
					<div class="admin-table-wrap" tabindex="0" role="region" aria-labelledby="invites-list">
						<table class="admin-table">
							<thead>
								<tr>
									<th scope="col">{m.adminInvitesTelegramId()}</th>
									<th scope="col">{m.adminInvitesUsername()}</th>
									<th scope="col">{m.adminInvitesStatus()}</th>
									<th scope="col">{m.adminInvitesExpires()}</th>
									<th scope="col">{m.adminInvitesLink()}</th>
									<th scope="col"><span class="sr-only">{m.adminInvitesRevoke()}</span></th>
								</tr>
							</thead>
							<tbody>
								{#each data.invites.data as invite (invite.code)}
									<tr>
										<td class="font-mono text-xs">{invite.telegramId}</td>
										<td>{invite.username || '—'}</td>
										<td>
											<span class="admin-pill" data-tone={statusTone[invite.status]}>
												{statusLabel[invite.status]()}
											</span>
										</td>
										<td class="font-mono text-xs whitespace-nowrap">
											{formatDate(invite.expiresAt)}
										</td>
										<td class="max-w-56 truncate">
											<a class="admin-link font-mono" href={invite.url}>{invite.url}</a>
										</td>
										<td class="text-right">
											{#if invite.status === 'open'}
												<form
													method="POST"
													action="?/revokeInvite"
													use:enhance={submit('revokeInvite', m.adminInvitesConfirmRevoke())}
												>
													<input type="hidden" name="code" value={invite.code} />
													<button type="submit" class="admin-button-quiet" disabled={busy !== null}>
														{m.adminInvitesRevoke()}
													</button>
												</form>
											{/if}
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</div>
		{/snippet}
	</AdminCard>
</div>
