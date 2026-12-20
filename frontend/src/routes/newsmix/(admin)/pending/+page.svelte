<script lang="ts">
	import { enhance } from '$app/forms';
	import { fade } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import IconCheck from '~icons/lucide/check';
	import IconX from '~icons/lucide/x';
	import IconInbox from '~icons/lucide/inbox';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { formatDateTime } from '#lib/date.js';
	import ChannelAvatar from '#lib/newsmix/components/ChannelAvatar.svelte';
	import ChannelLink from '#lib/newsmix/components/ChannelLink.svelte';
	import { channelLink } from '#lib/newsmix/links.js';
	import { regionName } from '#lib/newsmix/regions.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const locale = $derived(localeState.value);
	const out = $derived(prefersReducedMotion.current ? { duration: 0 } : { duration: 160 });
	let busy = $state<string | null>(null);

	const STATUS: Record<string, () => string> = {
		pending: () => m.nmStatusPending(),
		approved: () => m.nmStatusApproved(),
		rejected: () => m.nmStatusRejected()
	};
	const statusLabel = (status: string) => STATUS[status]?.() ?? status;
	const statusClass = (status: string) =>
		status === 'approved'
			? 'badge-success'
			: status === 'rejected'
				? 'badge-error'
				: 'badge-warning';

	const ERRORS: Record<string, () => string> = {
		'not-found': () => m.nmReviewNotFound(),
		'approve-failed': () => m.nmReviewApproveFailed(),
		'approve-creation-failed': () => m.nmReviewCreationFailed()
	};

	const show = (value: string | null | undefined) => value || m.nmNotSet();
	const region = (value: string | null | undefined) =>
		value ? regionName(value, locale) : m.nmNotSet();

	type Edit = (typeof data.edits)[number];
	function changes(edit: Edit) {
		const rows: { label: string; from: string; to: string }[] = [];
		const field = (
			label: string,
			from: string | null | undefined,
			to: string | null | undefined,
			format = show
		) => {
			if (to !== null && to !== undefined && to !== from)
				rows.push({ label, from: format(from), to: format(to) });
		};
		field(m.nmFieldName(), edit.current.channelName, edit.proposed.channelName);
		field(m.nmFieldUsername(), edit.current.username, edit.proposed.username);
		field(m.nmFieldRegion(), edit.current.bias, edit.proposed.bias, region);
		field(m.nmFieldInvite(), edit.current.invite, edit.proposed.invite);
		return rows;
	}

	/** Keep the button busy while an action runs, then refresh the list. */
	const act = (key: string) => () => {
		busy = key;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = null;
		};
	};
</script>

<SeoHead
	title={data.canModerate ? m.nmReviewTitle() : m.nmSubmissionsTitle()}
	description={data.canModerate ? m.nmReviewText() : m.nmSubmissionsText()}
	path="/newsmix/pending"
/>

<header class="mb-4">
	<h1 class="text-2xl font-extrabold tracking-tight sm:text-3xl">
		{data.canModerate ? m.nmReviewTitle() : m.nmSubmissionsTitle()}
	</h1>
	<p class="mt-1 text-sm text-base-content/60">
		{data.canModerate ? m.nmReviewText() : m.nmSubmissionsText()}
	</p>
</header>

{#if form && 'error' in form && form.error}
	<div role="alert" class="mb-4 alert rounded-box alert-error">
		<IconCircleAlert class="size-5" aria-hidden="true" />
		<span class="text-sm">{ERRORS[form.error]?.() ?? m.nmLoadError()}</span>
	</div>
{/if}

{#if data.loadError}
	<div role="alert" class="alert rounded-box alert-warning">
		<IconCircleAlert class="size-5" aria-hidden="true" />
		<span class="text-sm">{m.nmLoadError()}</span>
	</div>
{:else if data.canModerate}
	<section class="mb-6" aria-labelledby="nm-new">
		<h2 id="nm-new" class="mb-2 flex items-center gap-2 text-lg font-bold">
			{m.nmReviewCreations()}
			<span class="badge badge-sm">{data.creations.length}</span>
		</h2>
		{#if data.creations.length}
			<ul class="space-y-3">
				{#each data.creations as item (item.id)}
					<li class="tg-panel p-4" out:fade={out}>
						<div class="flex items-start gap-3">
							<ChannelAvatar
								name={item.channelName}
								username={item.username}
								avatarUrl={item.avatar}
								size="md"
							/>
							<div class="min-w-0 flex-1">
								<p class="truncate font-semibold">
									<!-- Not in Newsmix yet: the handle opens the channel on Telegram. -->
									<ChannelLink
										link={channelLink(item.channelId ?? 0, item.username)}
										class="hover:underline">{item.channelName}</ChannelLink
									>
								</p>
								<p class="truncate text-sm text-base-content/60">
									{item.username ? `@${item.username}` : m.nmPrivate()} · {region(item.bias)}
								</p>
								<p class="mt-1 text-xs text-base-content/50">
									{m.nmSubmittedBy({
										name: item.submittedBy ?? '—',
										date: formatDateTime(item.createdAt)
									})}
								</p>
							</div>
						</div>
						<dl class="mt-3 grid gap-2 text-sm sm:grid-cols-2">
							<div>
								<dt class="text-base-content/60">{m.nmFieldChannelId()}</dt>
								<dd class="font-mono text-xs">{item.channelId ?? '—'}</dd>
							</div>
							{#if item.invite}
								<div>
									<dt class="text-base-content/60">{m.nmFieldInvite()}</dt>
									<dd class="font-mono text-xs break-all">{item.invite}</dd>
								</div>
							{/if}
							{#if item.bloats.length}
								<div class="sm:col-span-2">
									<dt class="text-base-content/60">{m.nmFieldBloats()}</dt>
									<dd class="mt-1 space-y-1">
										{#each item.bloats as pattern, i (i)}
											<code class="block rounded bg-base-300/50 px-2 py-1 text-xs break-all"
												>{pattern}</code
											>
										{/each}
									</dd>
								</div>
							{/if}
						</dl>
						<div class="mt-4 flex flex-wrap justify-end gap-2">
							<form method="POST" action="?/rejectCreation" use:enhance={act(`rc${item.id}`)}>
								<input type="hidden" name="creationId" value={item.id} />
								<button
									class="btn btn-outline btn-error btn-sm max-sm:btn-md rounded-full"
									disabled={busy !== null}
								>
									<IconX class="size-4" aria-hidden="true" />{m.nmReject()}
								</button>
							</form>
							<form method="POST" action="?/approveCreation" use:enhance={act(`ac${item.id}`)}>
								<input type="hidden" name="creationId" value={item.id} />
								<button
									class="btn btn-sm btn-success max-sm:btn-md rounded-full"
									disabled={busy !== null}
								>
									{#if busy === `ac${item.id}`}
										<span class="loading loading-xs loading-spinner"></span>
									{:else}
										<IconCheck class="size-4" aria-hidden="true" />
									{/if}
									{m.nmApprove()}
								</button>
							</form>
						</div>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="tg-panel px-4 py-6 text-center text-sm text-base-content/60">
				{m.nmReviewCreationsEmpty()}
			</p>
		{/if}
	</section>

	<section aria-labelledby="nm-edits">
		<h2 id="nm-edits" class="mb-2 flex items-center gap-2 text-lg font-bold">
			{m.nmReviewEdits()}
			<span class="badge badge-sm">{data.edits.length}</span>
		</h2>
		{#if data.edits.length}
			<ul class="space-y-3">
				{#each data.edits as edit (edit.id)}
					{const rows = $derived(changes(edit))}
					<li class="tg-panel p-4" out:fade={out}>
						<div class="flex items-start justify-between gap-3">
							<div class="min-w-0">
								<a href="/newsmix/channel/{edit.channelId}" class="font-semibold hover:underline">
									{edit.current.channelName ?? edit.channelId}
								</a>
								<p class="mt-0.5 text-xs text-base-content/50">
									{m.nmSubmittedBy({
										name: edit.submittedBy ?? '—',
										date: formatDateTime(edit.createdAt)
									})}
								</p>
							</div>
						</div>

						<div class="mt-3 space-y-2">
							{#each rows as row (row.label)}
								<div class="rounded-field border border-base-300/60 p-3 text-sm">
									<p class="mb-1.5 text-xs font-semibold text-base-content/60">{row.label}</p>
									<p class="flex gap-2 rounded bg-error/10 px-2 py-1">
										<span class="font-mono text-error" aria-hidden="true">−</span>
										<span class="break-all">{row.from}</span>
									</p>
									<p class="mt-1 flex gap-2 rounded bg-success/10 px-2 py-1">
										<span class="font-mono text-success" aria-hidden="true">+</span>
										<span class="break-all">{row.to}</span>
									</p>
								</div>
							{/each}
							{#if edit.proposed.avatarChanged}
								<div class="rounded-field border border-base-300/60 p-3 text-sm">
									<p class="mb-1.5 text-xs font-semibold text-base-content/60">
										{m.nmFieldAvatar()}
									</p>
									<div class="flex items-center gap-3">
										<ChannelAvatar
											name={edit.current.channelName ?? '#'}
											username={edit.current.username}
											avatarUrl={edit.current.avatar}
											size="sm"
										/>
										<span aria-hidden="true">→</span>
										<ChannelAvatar
											name={edit.proposed.channelName ?? edit.current.channelName ?? '#'}
											avatarUrl={edit.proposed.avatar}
											size="sm"
										/>
									</div>
								</div>
							{/if}
							{#if edit.proposed.bloats}
								<div class="rounded-field border border-base-300/60 p-3 text-sm">
									<p class="mb-1.5 text-xs font-semibold text-base-content/60">
										{m.nmFieldBloats()}
									</p>
									{#if edit.proposed.bloats.length}
										{#each edit.proposed.bloats as pattern, i (i)}
											<code class="mt-1 block rounded bg-base-300/50 px-2 py-1 text-xs break-all"
												>{pattern}</code
											>
										{/each}
									{:else}
										<p class="text-base-content/60">{m.nmBloatsCleared()}</p>
									{/if}
								</div>
							{/if}
							{#if !rows.length && !edit.proposed.avatarChanged && !edit.proposed.bloats}
								<p class="text-sm text-base-content/60">{m.nmReviewNoChanges()}</p>
							{/if}
						</div>

						<div class="mt-4 flex flex-wrap justify-end gap-2">
							<form method="POST" action="?/reject" use:enhance={act(`re${edit.id}`)}>
								<input type="hidden" name="editId" value={edit.id} />
								<button
									class="btn btn-outline btn-error btn-sm max-sm:btn-md rounded-full"
									disabled={busy !== null}
								>
									<IconX class="size-4" aria-hidden="true" />{m.nmReject()}
								</button>
							</form>
							<form method="POST" action="?/approve" use:enhance={act(`ae${edit.id}`)}>
								<input type="hidden" name="editId" value={edit.id} />
								<button
									class="btn btn-sm btn-success max-sm:btn-md rounded-full"
									disabled={busy !== null}
								>
									{#if busy === `ae${edit.id}`}
										<span class="loading loading-xs loading-spinner"></span>
									{:else}
										<IconCheck class="size-4" aria-hidden="true" />
									{/if}
									{m.nmApprove()}
								</button>
							</form>
						</div>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="tg-panel px-4 py-6 text-center text-sm text-base-content/60">
				{m.nmReviewEditsEmpty()}
			</p>
		{/if}
	</section>
{:else if data.mine.length}
	<ul class="tg-panel divide-y divide-base-300/40 overflow-hidden">
		{#each data.mine as item (`${item.kind}${item.id}`)}
			<li class="flex items-center gap-3 px-4 py-3" out:fade={out}>
				<div class="min-w-0 flex-1">
					<p class="truncate font-medium">
						{#if item.channelId && (item.kind === 'edit' || item.status === 'approved')}
							<a href="/newsmix/channel/{item.channelId}" class="hover:underline">
								{item.name ?? item.channelId}
							</a>
						{:else}
							{item.name ?? item.channelId}
						{/if}
					</p>
					<p class="text-xs text-base-content/50">
						{item.kind === 'edit' ? m.nmKindEdit() : m.nmKindCreation()} · {formatDateTime(
							item.createdAt
						)}
					</p>
				</div>
				<span class="badge badge-sm {statusClass(item.status)}">{statusLabel(item.status)}</span>
				{#if item.status === 'pending'}
					<form
						method="POST"
						action={item.kind === 'edit' ? '?/remove' : '?/removeCreation'}
						use:enhance={act(`w${item.kind}${item.id}`)}
					>
						<input
							type="hidden"
							name={item.kind === 'edit' ? 'editId' : 'creationId'}
							value={item.id}
						/>
						<button
							class="btn btn-circle btn-ghost btn-sm max-sm:btn-md hover:text-error"
							aria-label={m.nmWithdraw()}
							title={m.nmWithdraw()}
							disabled={busy !== null}
						>
							<IconX class="size-4" aria-hidden="true" />
						</button>
					</form>
				{/if}
			</li>
		{/each}
	</ul>
{:else}
	<div class="tg-panel px-6 py-10 text-center sm:py-14">
		<span
			class="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-base-300/60 text-base-content/50"
		>
			<IconInbox class="size-7" aria-hidden="true" />
		</span>
		<h2 class="text-lg font-semibold">{m.nmSubmissionsEmptyTitle()}</h2>
		<p class="mx-auto mt-1 max-w-sm text-sm text-base-content/60">
			{m.nmSubmissionsEmptyText()}
		</p>
		<a href="/newsmix/channel/new" class="btn btn-primary btn-sm mt-5 rounded-full">
			{m.nmAddChannel()}
		</a>
	</div>
{/if}
