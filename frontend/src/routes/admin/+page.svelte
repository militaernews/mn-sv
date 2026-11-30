<script lang="ts">
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import IconShield from '~icons/lucide/shield';
	import IconActivity from '~icons/lucide/activity';
	import IconUserPlus from '~icons/lucide/user-plus';
	import IconGift from '~icons/lucide/gift';
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { formatDate, formatDateTime } from '#lib/date.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	let telegramId = $state('');
	let inviteUsername = $state('');
	let days = $state(7);
	let saving = $state(false);
	let roleProvider = $state<'google' | 'telegram'>('google');
	let roleValue = $state('');
	let roleName = $state<'admin' | 'editor' | ''>('editor');

	const telemetry = $derived(data.telemetry);
	const maxCount = $derived(Math.max(1, ...telemetry.series.map((point) => point.count)));
	const refresh = () => {
		saving = true;
		return async () => {
			await invalidateAll();
			saving = false;
		};
	};
</script>

{#key localeState.value}
	<SeoHead title={s('adminTitle')} description={s('adminText')} path="/admin" />
	<main class="mx-auto max-w-5xl px-4 py-12 sm:px-6">
		<a
			href="/profile"
			class="inline-flex items-center gap-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--accent)]"
		>
			<IconArrowLeft class="size-4" aria-hidden="true" />
			{s('navProfile')}
		</a>
		<h1
			class="mt-5 flex items-center gap-3 text-3xl font-extrabold text-[var(--strong)] sm:text-4xl"
		>
			<IconShield class="size-8 text-[var(--accent)]" />
			{s('adminTitle')}
		</h1>
		<p class="mt-2 text-[var(--muted)]">{s('adminText')}</p>

		<a
			href="/admin/gifts"
			class="mt-6 flex items-center justify-between rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 transition-colors hover:border-[var(--accent)]"
		>
			<span>
				<strong class="block text-lg font-extrabold text-[var(--strong)]">Gift codes</strong>
				<span class="mt-1 block text-sm text-[var(--muted)]"
					>Create redeemable Pro, Max or usage-reset codes.</span
				>
			</span>
			<span class="text-[var(--accent)]">→</span>
		</a>

		<a
			href="/admin/health"
			class="mt-6 flex items-center justify-between rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 transition-colors hover:border-[var(--accent)]"
		>
			<span>
				<strong class="block text-lg font-extrabold text-[var(--strong)]"
					>{s('adminHealthTitle')}</strong
				>
				<span class="mt-1 block text-sm text-[var(--muted)]">{s('adminHealthText')}</span>
			</span>
			<span class="text-[var(--accent)]">→</span>
		</a>

		<section class="mt-8 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm">
			<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
				<IconActivity class="size-5 text-[var(--accent)]" />
				{s('adminTelemetryTitle')}
			</h2>
			<p class="mt-1 text-sm text-[var(--muted)]">{s('adminTelemetryText')}</p>

			<ul class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
				<li class="rounded-xl bg-[var(--bg-2)] p-4 text-center">
					<strong class="block text-2xl text-[var(--accent)]">{telemetry.total}</strong>
					<span class="text-xs text-[var(--muted)]">{s('adminTelemetryEvents')}</span>
				</li>
				<li class="rounded-xl bg-[var(--bg-2)] p-4 text-center">
					<strong class="block text-2xl text-[var(--accent)]">{telemetry.uniqueUsers}</strong>
					<span class="text-xs text-[var(--muted)]">{s('adminTelemetryUsers')}</span>
				</li>
				<li class="rounded-xl bg-[var(--bg-2)] p-4 text-center">
					<strong class="block text-2xl text-[var(--accent)]">{telemetry.mcp.calls}</strong>
					<span class="text-xs text-[var(--muted)]">{s('adminTelemetryMcp')}</span>
				</li>
				<li class="rounded-xl bg-[var(--bg-2)] p-4 text-center">
					<strong class="block text-2xl text-[var(--accent)]">{telemetry.mcp.exports}</strong>
					<span class="text-xs text-[var(--muted)]">{s('adminTelemetryExports')}</span>
				</li>
			</ul>

			<div class="mt-6">
				<h3 class="text-sm font-bold text-[var(--strong)]">{s('adminTelemetryDays')}</h3>
				<div class="mt-3 flex h-32 items-end gap-1" aria-label={s('adminTelemetryDays')}>
					{#each telemetry.series as point (point.date)}
						<div
							class="group flex h-full flex-1 flex-col justify-end"
							title="{point.date}: {point.count}"
						>
							<div
								class="w-full rounded-t bg-[var(--accent)] opacity-80 transition group-hover:opacity-100"
								style="height: {Math.max(2, (point.count / maxCount) * 100)}%"
							></div>
						</div>
					{/each}
				</div>
			</div>

			<div class="mt-6 grid gap-4 sm:grid-cols-3">
				<div>
					<h3 class="text-sm font-bold text-[var(--strong)]">{s('adminTelemetryByKind')}</h3>
					<ul class="mt-2 space-y-1 text-sm">
						{#each telemetry.byKind as [key, count] (key)}
							<li class="flex justify-between gap-3"><span>{key}</span><strong>{count}</strong></li>
						{:else}
							<li class="text-[var(--muted)]">–</li>
						{/each}
					</ul>
				</div>
				<div>
					<h3 class="text-sm font-bold text-[var(--strong)]">{s('adminTelemetryByRole')}</h3>
					<ul class="mt-2 space-y-1 text-sm">
						{#each telemetry.byRole as [key, count] (key)}
							<li class="flex justify-between gap-3"><span>{key}</span><strong>{count}</strong></li>
						{:else}
							<li class="text-[var(--muted)]">–</li>
						{/each}
					</ul>
				</div>
				<div>
					<h3 class="text-sm font-bold text-[var(--strong)]">{s('adminTelemetryByTarget')}</h3>
					<ul class="mt-2 space-y-1 text-sm">
						{#each telemetry.byTarget as [key, count] (key)}
							<li class="flex justify-between gap-3">
								<span class="truncate">{key || '–'}</span><strong>{count}</strong>
							</li>
						{:else}
							<li class="text-[var(--muted)]">–</li>
						{/each}
					</ul>
				</div>
			</div>

			<h3 class="mt-6 text-sm font-bold text-[var(--strong)]">{s('adminTelemetryRecent')}</h3>
			<div class="mt-2 overflow-x-auto">
				<table class="w-full text-left text-sm">
					<thead class="text-xs text-[var(--muted)] uppercase">
						<tr
							><th class="py-2">{s('adminTelemetryTime')}</th><th>{s('adminTelemetryRole')}</th><th
								>{s('adminTelemetryKind')}</th
							><th>{s('adminTelemetryTarget')}</th><th>UID</th></tr
						>
					</thead>
					<tbody>
						{#each telemetry.recent as event (event.at + event.kind + event.uid)}
							<tr class="border-t border-[var(--line)]">
								<td class="py-2 pr-3 whitespace-nowrap">{formatDateTime(event.at)}</td>
								<td class="pr-3">{event.role}</td>
								<td class="pr-3">{event.kind}</td>
								<td class="pr-3">{event.target || '–'}</td>
								<td>{event.uid || '–'}</td>
							</tr>
						{:else}
							<tr><td colspan="5" class="py-3 text-[var(--muted)]">–</td></tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>

		<section class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm">
			<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
				<IconUserPlus class="size-5 text-[var(--accent)]" />
				{s('adminRolesTitle')}
			</h2>
			<p class="mt-1 text-sm text-[var(--muted)]">{s('adminRolesText')}</p>

			<form
				method="POST"
				action="?/setIdentityRole"
				use:enhance={refresh()}
				class="mt-4 flex flex-wrap items-end gap-3"
			>
				<label class="text-sm">
					<span class="block font-bold text-[var(--strong)]">{s('adminRolesProvider')}</span>
					<select
						name="provider"
						bind:value={roleProvider}
						class="mt-1 rounded-lg border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2"
					>
						<option value="google">{s('adminRolesGoogle')}</option>
						<option value="telegram">{s('adminRolesTelegram')}</option>
					</select>
				</label>
				<label class="text-sm">
					<span class="block font-bold text-[var(--strong)]">{s('adminRolesValue')}</span>
					<input
						name="value"
						type={roleProvider === 'telegram' ? 'number' : 'email'}
						min="1"
						required
						bind:value={roleValue}
						class="mt-1 w-56 rounded-lg border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2"
					/>
				</label>
				<label class="text-sm">
					<span class="block font-bold text-[var(--strong)]">{s('adminRolesRole')}</span>
					<select
						name="role"
						bind:value={roleName}
						class="mt-1 rounded-lg border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2"
					>
						<option value="editor">{s('adminRolesEditorLabel')}</option>
						<option value="admin">{s('adminRolesAdminLabel')}</option>
						<option value="">{s('adminRolesNone')}</option>
					</select>
				</label>
				<button
					type="submit"
					disabled={saving}
					class="rounded-full bg-[var(--accent)] px-5 py-2 text-sm font-bold text-[var(--card)] disabled:opacity-50"
				>
					{s('adminRolesGrant')}
				</button>
			</form>

			<h3 class="mt-6 text-sm font-bold text-[var(--strong)]">{s('adminRolesList')}</h3>
			<div class="mt-2 overflow-x-auto">
				<table class="w-full text-left text-sm">
					<thead class="text-xs text-[var(--muted)] uppercase">
						<tr
							><th class="py-2">{s('adminRolesValue')}</th><th>{s('adminRolesRole')}</th><th
							></th></tr
						>
					</thead>
					<tbody>
						{#each data.roles as grant (grant.subject)}
							<tr class="border-t border-[var(--line)]">
								<td class="py-2 pr-3">{grant.subject}</td>
								<td class="pr-3">
									{grant.role === 'admin' ? s('adminRolesAdminLabel') : s('adminRolesEditorLabel')}
								</td>
								<td>
									<form method="POST" action="?/setIdentityRole" use:enhance={refresh()}>
										<input type="hidden" name="provider" value="google" />
										<input type="hidden" name="role" value="" />
										<input type="hidden" name="value" value={grant.subject} />
										<button
											type="submit"
											class="text-xs font-bold text-[var(--muted)] hover:text-[var(--accent)]"
											>{s('adminRolesNone')}</button
										>
									</form>
								</td>
							</tr>
						{:else}
							<tr><td colspan="3" class="py-3 text-[var(--muted)]">{s('adminRolesEmpty')}</td></tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>

		<section class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm">
			<h2 class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]">
				<IconUserPlus class="size-5 text-[var(--accent)]" />
				{s('adminInvitesTitle')}
			</h2>
			<p class="mt-1 text-sm text-[var(--muted)]">{s('adminInvitesText')}</p>

			<form
				method="POST"
				action="?/create"
				use:enhance={refresh()}
				class="mt-4 flex flex-wrap items-end gap-3"
			>
				<label class="text-sm">
					<span class="block font-bold text-[var(--strong)]">{s('adminInvitesTelegramId')}</span>
					<input
						name="telegramId"
						type="number"
						min="1"
						required
						bind:value={telegramId}
						class="mt-1 w-48 rounded-lg border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2"
					/>
				</label>
				<label class="text-sm">
					<span class="block font-bold text-[var(--strong)]">{s('adminInvitesUsername')}</span>
					<input
						name="username"
						type="text"
						maxlength="64"
						placeholder={s('adminInvitesUsernameHint')}
						bind:value={inviteUsername}
						class="mt-1 w-48 rounded-lg border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2"
					/>
				</label>
				<label class="text-sm">
					<span class="block font-bold text-[var(--strong)]">{s('adminInvitesDays')}</span>
					<input
						name="days"
						type="number"
						min="1"
						max="90"
						bind:value={days}
						class="mt-1 w-24 rounded-lg border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2"
					/>
				</label>
				<button
					type="submit"
					disabled={saving}
					class="rounded-full bg-[var(--accent)] px-5 py-2 text-sm font-bold text-[var(--card)] disabled:opacity-50"
				>
					{s('adminInvitesCreate')}
				</button>
			</form>

			<div class="mt-5 overflow-x-auto">
				<table class="w-full text-left text-sm">
					<thead class="text-xs text-[var(--muted)] uppercase">
						<tr
							><th class="py-2">Telegram ID</th><th>{s('adminInvitesUsername')}</th><th
								>{s('adminInvitesLink')}</th
							><th>{s('adminInvitesStatus')}</th><th>{s('adminInvitesExpires')}</th><th></th></tr
						>
					</thead>
					<tbody>
						{#each data.invites as invite (invite.code)}
							<tr class="border-t border-[var(--line)]">
								<td class="py-2 pr-3">{invite.telegramId}</td>
								<td class="pr-3">{invite.username || '—'}</td>
								<td class="max-w-xs truncate pr-3"
									><a href={invite.url} class="text-[var(--accent)] hover:underline">{invite.url}</a
									></td
								>
								<td class="pr-3"
									>{invite.usedAt
										? s('adminInvitesUsed')
										: invite.revokedAt
											? s('adminInvitesRevoked')
											: s('adminInvitesOpen')}</td
								>
								<td class="pr-3 whitespace-nowrap">{formatDate(invite.expiresAt)}</td>
								<td>
									<form method="POST" action="?/revoke" use:enhance={refresh()}>
										<input type="hidden" name="code" value={invite.code} />
										<button
											type="submit"
											class="text-xs font-bold text-[var(--muted)] hover:text-[var(--accent)]"
											>{s('adminInvitesRevoke')}</button
										>
									</form>
								</td>
							</tr>
						{:else}
							<tr><td colspan="6" class="py-3 text-[var(--muted)]">–</td></tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>
		<SiteFooter />
	</main>
{/key}
