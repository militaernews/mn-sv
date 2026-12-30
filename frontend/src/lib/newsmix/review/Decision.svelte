<script lang="ts">
	/** The two answers to a suggestion. A rejection is asked about once more because it cannot be
	 *  undone, and so is every answer that starts with a key, which can be a slip. */
	import { tick } from 'svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import IconCheck from '~icons/lucide/check';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import IconLoader from '~icons/lucide/loader-circle';
	import IconX from '~icons/lucide/x';
	import { m } from '#lib/paraglide/messages.js';
	import { reserveBar } from '../bar.js';
	import { obstacle, type Case, type Verdict } from './cases.js';

	interface Props {
		one: Case;
		/** The answer is saved. */
		ondecided: (verdict: Verdict) => Promise<void>;
		/** Somebody else was faster. */
		ongone: () => void;
	}
	let { one, ondecided, ongone }: Props = $props();

	const uid = $props.id();
	/** The suggestion above says why. */
	const locked = $derived(obstacle(one) !== null);
	let asking = $state<Verdict | null>(null);
	let busy = $state<Verdict | null>(null);
	let failure = $state<string | null>(null);
	let sure = $state<HTMLButtonElement>();
	let reject = $state<HTMLButtonElement>();
	let approve = $state<HTMLButtonElement>();

	const suffix = $derived(one.kind === 'creation' ? 'Creation' : '');
	const field = $derived(one.kind === 'creation' ? 'creationId' : 'editId');
	const question = $derived(
		asking === 'rejected'
			? m.nmDeskRejectSure()
			: one.kind === 'creation'
				? m.nmDeskApproveNew()
				: m.nmDeskApproveEdit()
	);
	/** A rejection also deletes an uploaded picture; a removal only keeps the existing one. */
	const picture = $derived(
		one.kind === 'creation'
			? Boolean(one.item.avatar)
			: one.item.proposed.avatarChanged && Boolean(one.item.proposed.avatar)
	);

	export function ask(verdict: Verdict) {
		if (busy || (verdict === 'approved' && locked)) return;
		asking = verdict;
		failure = null;
		void tick().then(() => sure?.focus());
	}
	function cancel() {
		if (busy) return;
		asking = null;
		void tick().then(() => reject?.focus());
	}

	const FAILURES: Record<string, () => string> = {
		'approve-failed': m.nmReviewApproveFailed,
		'approve-creation-failed': m.nmReviewCreationFailed
	};
	const send: SubmitFunction = ({ action }) => {
		const verdict: Verdict = action.search.startsWith('?/approve') ? 'approved' : 'rejected';
		busy = verdict;
		failure = null;
		return async ({ result, update }) => {
			if (result.type === 'success') await ondecided(verdict);
			else if (result.type === 'redirect') await update();
			else {
				const reason = result.type === 'failure' ? String(result.data?.error) : '';
				if (reason === 'not-found') ongone();
				else failure = FAILURES[reason]?.() ?? m.nmDeskFailed();
			}
			busy = null;
			asking = null;
			if (!failure) return;
			// The button was locked while it was sent and has lost the focus by that.
			await tick();
			(verdict === 'approved' ? approve : reject)?.focus();
		};
	};
</script>

{#snippet go(verdict: Verdict)}
	{#if busy === verdict}
		<IconLoader class="size-4 animate-spin" aria-hidden="true" />
	{:else if verdict === 'approved'}
		<IconCheck class="size-4" aria-hidden="true" />
	{:else}
		<IconX class="size-4" aria-hidden="true" />
	{/if}
	{verdict === 'approved' ? m.nmApprove() : m.nmReject()}
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (Escape anywhere in the question) -->
<div
	class="answers"
	{@attach reserveBar}
	role="group"
	aria-label={one.name}
	onkeydown={(event) => {
		if (event.key !== 'Escape' || !asking) return;
		event.stopPropagation();
		cancel();
	}}
>
	{#if failure}
		<p class="failure" role="alert">
			<IconCircleAlert class="size-5" aria-hidden="true" />{failure}
		</p>
	{/if}
	{#if asking}
		<p class="question" id="{uid}-question">
			{question}
			{#if asking === 'rejected' && picture}{m.nmDeskRejectPicture()}{/if}
		</p>
		<div class="pair">
			<button type="button" class="nm-pill" disabled={busy !== null} onclick={cancel}>
				{m.nmCancel()}
			</button>
			<form
				method="POST"
				action="?/{asking === 'approved' ? 'approve' : 'reject'}{suffix}"
				use:enhance={send}
			>
				<input type="hidden" name={field} value={one.item.id} />
				<button
					bind:this={sure}
					class={['nm-pill', asking === 'approved' ? 'is-strong' : 'no']}
					disabled={busy !== null}
					aria-describedby="{uid}-question"
				>
					{@render go(asking)}
				</button>
			</form>
		</div>
	{:else}
		<form method="POST" action="?/reject{suffix}" use:enhance={send}>
			<input type="hidden" name={field} value={one.item.id} />
			<button
				bind:this={reject}
				class="nm-pill"
				disabled={busy !== null}
				onclick={(event) => {
					event.preventDefault();
					ask('rejected');
				}}
			>
				{@render go('rejected')}<kbd aria-hidden="true">R</kbd>
			</button>
		</form>
		<form method="POST" action="?/approve{suffix}" use:enhance={send}>
			<input type="hidden" name={field} value={one.item.id} />
			<button bind:this={approve} class="nm-pill is-strong" disabled={busy !== null || locked}>
				{@render go('approved')}<kbd aria-hidden="true">A</kbd>
			</button>
		</form>
	{/if}
</div>

<style>
	/* In reach however long the suggestion is, above the navigation of a phone. */
	.answers {
		position: sticky;
		bottom: calc(var(--dock-height, 0px) + 0.75rem + env(safe-area-inset-bottom));
		z-index: 15;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.6rem;
		margin-top: 1.4rem;
		border: 1px solid var(--line);
		border-radius: 1.6rem;
		background: var(--bg-glass);
		padding: 0.55rem;
		backdrop-filter: blur(14px);
		box-shadow: 0 14px 34px -22px rgb(0 0 0 / 0.65);
	}
	/* The site's button back to the top would lie on the one of this bar. */
	:global(button.to-top.to-top) {
		bottom: calc(
			max(1rem, env(safe-area-inset-bottom)) + var(--dock-height, 0px) + var(--nm-bar, 0px)
		);
	}
	.answers form {
		display: contents;
	}
	.question,
	.failure {
		flex: 1 1 16rem;
		padding-inline: 0.6rem;
		font-size: 0.9rem;
		font-weight: 600;
		line-height: 1.4;
		color: var(--strong);
	}
	.failure {
		display: flex;
		flex-basis: 100%;
		align-items: center;
		gap: 0.5rem;
	}
	.failure > :global(svg) {
		flex: none;
		color: var(--color-error);
	}
	.pair {
		display: flex;
		flex: 0 1 auto;
		gap: 0.5rem;
		margin-left: auto;
	}
	/* White on the plain red would be too faint for text of this size. */
	.no {
		border-color: transparent;
		background: color-mix(in srgb, var(--color-error) 80%, #000);
		color: #fff;
	}
	kbd {
		display: none;
		min-width: 1.35rem;
		border: 1px solid currentColor;
		border-radius: 0.35rem;
		padding: 0.05rem 0.3rem;
		font: inherit;
		font-size: 0.72rem;
		line-height: 1.3;
		text-align: center;
		opacity: 0.65;
	}
	@media (hover: hover) and (pointer: fine) and (width >= 30rem) {
		kbd {
			display: inline-block;
		}
	}
	/* Two halves of one row where there is no room to spare: a second row would take the case's
	   place. */
	@media (width < 30rem) {
		.answers {
			gap: 0.4rem;
			padding: 0.45rem;
		}
		.answers button {
			flex: 1 1 0;
			justify-content: center;
			gap: 0.3rem;
			padding-inline: 0.4rem;
		}
		.pair {
			flex: 1 1 100%;
		}
	}
</style>
