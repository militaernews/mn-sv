<script lang="ts">
	/** What somebody suggested and what became of it. What still waits can be changed or taken back. */
	import { tick } from 'svelte';
	import { slide } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import { enhance, type SubmitFunction } from '$app/forms';
	import IconCheck from '~icons/lucide/check';
	import IconClock from '~icons/lucide/clock';
	import IconPenLine from '~icons/lucide/pen-line';
	import IconPlus from '~icons/lucide/plus';
	import IconX from '~icons/lucide/x';
	import { formatDate, formatDateTime } from '#lib/date.js';
	import { m } from '#lib/paraglide/messages.js';
	import { toasts } from '#lib/toast.svelte.js';
	import ChannelAvatar from '../components/ChannelAvatar.svelte';
	import type { Submission } from './cases.js';

	let { list }: { list: Submission[] } = $props();

	const keyOf = (one: Submission) => `${one.kind}-${one.id}`;
	const nameOf = (one: Submission) => one.name ?? String(one.channelId ?? '');
	const open = $derived(list.filter((one) => one.status === 'pending'));
	const decided = $derived(
		list
			.filter((one) => one.status !== 'pending')
			.toSorted((a, b) => (b.decidedAt || b.createdAt).localeCompare(a.decidedAt || a.createdAt))
	);
	const count = (status: string) => list.filter((one) => one.status === status).length;

	/** A channel has a page once it is in the catalogue. */
	const href = (one: Submission) =>
		one.channelId !== null && (one.kind === 'edit' || one.status === 'approved')
			? `/newsmix/channel/${one.channelId}`
			: null;

	const RESULT: Record<string, () => string> = {
		pending: m.nmStatusPending,
		approved: m.nmStatusApproved,
		rejected: m.nmStatusRejected
	};

	let asking = $state<string | null>(null);
	let busy = $state(false);
	async function ask(key: string) {
		asking = key;
		await tick();
		document.getElementById(`nm-sure-${key}`)?.focus();
	}
	async function cancel(key: string) {
		asking = null;
		await tick();
		document.getElementById(`nm-back-${key}`)?.focus();
	}
	const withdraw =
		(one: Submission): SubmitFunction =>
		() => {
			busy = true;
			return async ({ result, update }) => {
				// Also when it is gone already: the list then shows what became of it.
				const failed = result.type === 'error';
				if (!failed) await update({ refreshAll: true });
				busy = false;
				asking = null;
				if (result.type === 'success') toasts.show(m.nmMineWithdrawn({ name: nameOf(one) }));
				else if (result.type !== 'redirect')
					toasts.show(failed ? m.nmDeskFailed() : m.nmReviewNotFound(), { tone: 'error' });
			};
		};
</script>

{#snippet row(one: Submission)}
	{const key = $derived(keyOf(one))}
	{const link = $derived(href(one))}
	<li
		class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-[0.85rem] gap-y-2 px-4 py-[0.85rem] [&+&]:border-t [&+&]:border-line md:grid-cols-[auto_minmax(0,1fr)_auto] md:px-5 md:py-[0.9rem]"
		out:slide={{ duration: prefersReducedMotion.current ? 0 : 180 }}
	>
		<ChannelAvatar name={nameOf(one)} username={one.username} avatarUrl={one.avatar} size="md" />
		<div class="min-w-0 leading-[1.4]">
			<h3 class="font-bold [overflow-wrap:anywhere] text-strong">
				{#if link}<a class="-my-3 inline-block py-3 underline underline-offset-[0.2em]" href={link}
						>{nameOf(one)}</a
					>{:else}{nameOf(one)}{/if}
			</h3>
			<p class="flex flex-wrap items-center gap-x-[0.35rem] text-[0.8rem] text-muted">
				{#if one.kind === 'edit'}
					<IconPenLine class="size-3.5" aria-hidden="true" />{m.nmKindEdit()}
				{:else}
					<IconPlus class="size-3.5" aria-hidden="true" />{m.nmKindCreation()}
				{/if}
				{#if one.createdAt}
					<span aria-hidden="true">·</span>
					<time datetime={one.createdAt} title={formatDateTime(one.createdAt)}>
						{m.nmMineSentOn({ date: formatDate(one.createdAt) })}
					</time>
				{/if}
			</p>
		</div>
		<p
			class={[
				'col-start-2 inline-flex flex-wrap items-center justify-self-start gap-x-[0.4rem] gap-y-[0.1rem] rounded-full px-3 py-1 text-[0.82rem] font-bold text-ink md:col-auto',
				'bg-[color-mix(in_srgb,var(--tone)_16%,transparent)]',
				one.status === 'approved'
					? '[--tone:var(--color-success)]'
					: one.status === 'rejected'
						? '[--tone:var(--color-error)]'
						: '[--tone:var(--color-warning)]'
			]}
		>
			{#if one.status === 'approved'}
				<IconCheck
					class="size-4 text-[color-mix(in_srgb,var(--tone)_65%,var(--ink))]"
					aria-hidden="true"
				/>
			{:else if one.status === 'rejected'}
				<IconX
					class="size-4 text-[color-mix(in_srgb,var(--tone)_65%,var(--ink))]"
					aria-hidden="true"
				/>
			{:else}
				<IconClock
					class="size-4 text-[color-mix(in_srgb,var(--tone)_65%,var(--ink))]"
					aria-hidden="true"
				/>
			{/if}
			{RESULT[one.status]?.() ?? one.status}
			{#if one.status !== 'pending' && one.decidedAt}
				<time class="font-medium" datetime={one.decidedAt} title={formatDateTime(one.decidedAt)}>
					{formatDate(one.decidedAt)}
				</time>
			{/if}
		</p>
		{#if one.status === 'pending'}
			<!-- svelte-ignore a11y_no_noninteractive_element_interactions (Escape anywhere means no) -->
			<div
				class="col-span-full flex flex-wrap items-center justify-end gap-2"
				role="group"
				aria-label={nameOf(one)}
				onkeydown={(event) => {
					if (event.key === 'Escape' && asking === key && !busy) void cancel(key);
				}}
			>
				{#if asking === key}
					<p
						class="flex-[1_1_14rem] text-sm font-semibold leading-[1.4] text-strong"
						id="nm-ask-{key}"
					>
						{m.nmMineSure()}
					</p>
					<button
						type="button"
						class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
						disabled={busy}
						onclick={() => cancel(key)}
					>
						{m.nmCancel()}
					</button>
				{:else if one.kind === 'edit' && one.channelId !== null}
					<a
						class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
						href="/newsmix/channel/{one.channelId}/edit">{m.nmMineChange()}</a
					>
				{/if}
				<form
					class="contents"
					method="POST"
					action={one.kind === 'edit' ? '?/remove' : '?/removeCreation'}
					use:enhance={withdraw(one)}
				>
					<input
						type="hidden"
						name={one.kind === 'edit' ? 'editId' : 'creationId'}
						value={one.id}
					/>
					{#if asking === key}
						<button
							id="nm-sure-{key}"
							class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 border-transparent! bg-[color-mix(in_srgb,var(--color-error)_80%,#000)]! text-white! hover:border-transparent! hover:bg-[color-mix(in_srgb,var(--color-error)_80%,#000)]! hover:text-white!"
							disabled={busy}
							aria-describedby="nm-ask-{key}">{m.nmWithdraw()}</button
						>
					{:else}
						<button
							id="nm-back-{key}"
							class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
							onclick={(event) => {
								event.preventDefault();
								void ask(key);
							}}>{m.nmWithdraw()}</button
						>
					{/if}
				</form>
			</div>
		{/if}
	</li>
{/snippet}

<p class="mb-[0.9rem] text-[0.9375rem] font-semibold text-ink">
	{m.nmMineCount({
		open: open.length,
		approved: count('approved'),
		rejected: count('rejected')
	})}
</p>

{#if open.length}
	<section class="[&+&]:mt-[1.6rem]" aria-labelledby="nm-mine-open">
		<h2 id="nm-mine-open" class="text-[1.05rem] font-extrabold text-strong">{m.nmMineOpen()}</h2>
		<p class="text-sm text-muted">{m.nmReviewNotice()}</p>
		<ul class="mt-[0.6rem] overflow-clip rounded-[1.1rem] border border-line bg-card">
			{#each open as one (keyOf(one))}{@render row(one)}{/each}
		</ul>
	</section>
{/if}
{#if decided.length}
	<section class="[&+&]:mt-[1.6rem]" aria-labelledby="nm-mine-decided">
		<h2 id="nm-mine-decided" class="text-[1.05rem] font-extrabold text-strong">
			{m.nmMineDecided()}
		</h2>
		<ul class="mt-[0.6rem] overflow-clip rounded-[1.1rem] border border-line bg-card">
			{#each decided as one (keyOf(one))}{@render row(one)}{/each}
		</ul>
	</section>
{/if}
