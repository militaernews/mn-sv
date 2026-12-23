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
	<li out:slide={{ duration: prefersReducedMotion.current ? 0 : 180 }}>
		<ChannelAvatar name={nameOf(one)} username={one.username} avatarUrl={one.avatar} size="md" />
		<div class="what">
			<h3>
				{#if link}<a href={link}>{nameOf(one)}</a>{:else}{nameOf(one)}{/if}
			</h3>
			<p>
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
		<p class={['result', one.status]}>
			{#if one.status === 'approved'}
				<IconCheck class="size-4" aria-hidden="true" />
			{:else if one.status === 'rejected'}
				<IconX class="size-4" aria-hidden="true" />
			{:else}
				<IconClock class="size-4" aria-hidden="true" />
			{/if}
			{RESULT[one.status]?.() ?? one.status}
			{#if one.status !== 'pending' && one.decidedAt}
				<time datetime={one.decidedAt} title={formatDateTime(one.decidedAt)}>
					{formatDate(one.decidedAt)}
				</time>
			{/if}
		</p>
		{#if one.status === 'pending'}
			<!-- svelte-ignore a11y_no_noninteractive_element_interactions (Escape anywhere means no) -->
			<div
				class="acts"
				role="group"
				aria-label={nameOf(one)}
				onkeydown={(event) => {
					if (event.key === 'Escape' && asking === key && !busy) void cancel(key);
				}}
			>
				{#if asking === key}
					<p id="nm-ask-{key}">{m.nmMineSure()}</p>
					<button type="button" class="nm-pill" disabled={busy} onclick={() => cancel(key)}>
						{m.nmCancel()}
					</button>
				{:else if one.kind === 'edit' && one.channelId !== null}
					<a class="nm-pill" href="/newsmix/channel/{one.channelId}/edit">{m.nmMineChange()}</a>
				{/if}
				<form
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
							class="nm-pill take"
							disabled={busy}
							aria-describedby="nm-ask-{key}">{m.nmWithdraw()}</button
						>
					{:else}
						<button
							id="nm-back-{key}"
							class="nm-pill"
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

<p class="sum">
	{m.nmMineCount({
		open: open.length,
		approved: count('approved'),
		rejected: count('rejected')
	})}
</p>

{#if open.length}
	<section aria-labelledby="nm-mine-open">
		<h2 id="nm-mine-open">{m.nmMineOpen()}</h2>
		<p class="note">{m.nmReviewNotice()}</p>
		<ul>
			{#each open as one (keyOf(one))}{@render row(one)}{/each}
		</ul>
	</section>
{/if}
{#if decided.length}
	<section aria-labelledby="nm-mine-decided">
		<h2 id="nm-mine-decided">{m.nmMineDecided()}</h2>
		<ul>
			{#each decided as one (keyOf(one))}{@render row(one)}{/each}
		</ul>
	</section>
{/if}

<style>
	.sum {
		margin-bottom: 0.9rem;
		font-size: 0.9375rem;
		font-weight: 600;
		color: var(--ink);
	}
	section + section {
		margin-top: 1.6rem;
	}
	h2 {
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--strong);
	}
	.note {
		font-size: 0.875rem;
		color: var(--muted);
	}
	ul {
		overflow: clip;
		margin-top: 0.6rem;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
	}
	li {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 0.5rem 0.85rem;
		padding: 0.85rem 1rem;
	}
	li + li {
		border-top: 1px solid var(--line);
	}
	.what {
		min-width: 0;
		line-height: 1.4;
	}
	h3 {
		font-weight: 700;
		overflow-wrap: anywhere;
		color: var(--strong);
	}
	/* Easy to hit without taking up the room for it. */
	h3 a {
		display: inline-block;
		margin-block: -0.75rem;
		padding-block: 0.75rem;
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.what p {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		column-gap: 0.35rem;
		font-size: 0.8rem;
		color: var(--muted);
	}
	.result {
		grid-column: 2;
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		justify-self: start;
		gap: 0.1rem 0.4rem;
		border-radius: 999px;
		background: color-mix(in srgb, var(--tone, var(--muted)) 16%, transparent);
		padding: 0.25rem 0.75rem;
		font-size: 0.82rem;
		font-weight: 700;
		color: var(--ink);
	}
	.result > :global(svg) {
		color: color-mix(in srgb, var(--tone, var(--muted)) 65%, var(--ink));
	}
	.result time {
		font-weight: 500;
	}
	.approved {
		--tone: var(--color-success);
	}
	.rejected {
		--tone: var(--color-error);
	}
	.pending {
		--tone: var(--color-warning);
	}
	.acts {
		grid-column: 1 / -1;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: 0.5rem;
	}
	.acts form {
		display: contents;
	}
	.acts p {
		flex: 1 1 14rem;
		font-size: 0.875rem;
		font-weight: 600;
		line-height: 1.4;
		color: var(--strong);
	}
	.take {
		border-color: transparent;
		background: color-mix(in srgb, var(--color-error) 80%, #000);
		color: #fff;
	}
	@media (width >= 48rem) {
		li {
			grid-template-columns: auto minmax(0, 1fr) auto;
			padding: 0.9rem 1.25rem;
		}
		.result {
			grid-column: auto;
		}
	}
</style>
