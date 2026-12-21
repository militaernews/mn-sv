<script lang="ts">
	import IconUserSearch from '~icons/lucide/user-search';
	import IconSearch from '~icons/lucide/search';
	import SeoHead from '#lib/SeoHead.svelte';
	import AdminCard from '#lib/admin/AdminCard.svelte';
	import { formatDateTime } from '#lib/date.js';
	import { m } from '#lib/paraglide/messages.js';
	import { roleLabel, roleTone } from '#lib/admin/roles.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<SeoHead title={m.adminNavUsers()} description={m.adminUsersText()} path="/admin/users" />

<h1 class="text-2xl font-extrabold tracking-tight text-[var(--strong)] sm:text-3xl">
	{m.adminNavUsers()}
</h1>
<p class="mt-1 text-sm text-[var(--muted)]">{m.adminUsersText()}</p>

<div class="mt-5 space-y-4">
	<AdminCard title={m.adminUsersTitle()} icon={IconUserSearch} id="users">
		{#snippet children()}
			<form method="GET" class="flex gap-2" role="search" data-sveltekit-keepfocus>
				<label class="admin-field min-w-0 flex-1">
					<span class="sr-only">{m.adminUsersSearch()}</span>
					<input
						name="q"
						type="search"
						class="admin-input"
						value={data.q}
						maxlength="100"
						autocomplete="off"
						placeholder={m.adminUsersSearchHint()}
					/>
				</label>
				<button type="submit" class="admin-button">
					<IconSearch class="size-4" aria-hidden="true" />
					<span class="sr-only sm:not-sr-only">{m.adminUsersSearch()}</span>
				</button>
			</form>

			<div class="mt-4">
				{#if !data.users.ok}
					<div class="admin-unavailable" role="status">
						{m.adminSectionUnavailable()} <code class="text-xs">{data.users.error}</code>
					</div>
				{:else if data.users.data.length === 0}
					<p class="admin-empty">{data.q ? m.adminUsersNoMatch() : m.adminUsersEmpty()}</p>
				{:else}
					<p id="users-list" class="mb-2 text-xs text-[var(--muted)]">
						{m.adminUsersCount({ count: data.users.data.length })}
					</p>
					<!-- svelte-ignore a11y_no_noninteractive_tabindex (keyboard users must be able to scroll the table) -->
					<div class="admin-table-wrap" tabindex="0" role="region" aria-labelledby="users-list">
						<table class="admin-table">
							<thead>
								<tr>
									<th scope="col">{m.adminUsersUser()}</th>
									<th scope="col">{m.adminRolesRole()}</th>
									<th scope="col" class="text-right">{m.adminUsersEvents()}</th>
									<th scope="col">{m.adminUsersLastSeen()}</th>
								</tr>
							</thead>
							<tbody>
								{#each data.users.data as user (user.uid)}
									{const role = $derived(user.grant ?? user.lastRole)}
									<tr class="admin-row-link">
										<td class="max-w-72">
											<a
												class="admin-link block truncate font-semibold"
												href="/admin/users/{user.uid}"
											>
												{user.firstName || user.label}
											</a>
											<span class="block truncate font-mono text-[11px] text-[var(--muted)]">
												#{user.uid}{#if user.username}
													· @{user.username}{/if}{#if user.email}
													· {user.email}{:else if user.telegramId}
													· tg:{user.telegramId}{/if}
											</span>
										</td>
										<td>
											<span class="admin-pill" data-tone={roleTone(role)}>{roleLabel(role)}</span>
										</td>
										<td class="text-right font-mono text-xs">{user.events}</td>
										<td class="font-mono text-xs whitespace-nowrap">
											{formatDateTime(user.lastAt)}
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
