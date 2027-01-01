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
	class="sticky bottom-[calc(var(--dock-height,0px)+0.75rem+env(safe-area-inset-bottom))] z-[15] mt-[1.4rem] flex flex-wrap items-center justify-between gap-[0.6rem] rounded-[1.6rem] border border-line bg-glass p-[0.55rem] shadow-[0_14px_34px_-22px_rgb(0_0_0/0.65)] backdrop-blur-[14px] max-[30rem]:gap-[0.4rem] max-[30rem]:p-[0.45rem]"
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
		<p
			class="flex flex-[1_1_100%] items-center gap-2 px-[0.6rem] text-[0.9rem] font-semibold leading-[1.4] text-strong"
			role="alert"
		>
			<IconCircleAlert class="size-5 shrink-0 text-error" aria-hidden="true" />{failure}
		</p>
	{/if}
	{#if asking}
		<p
			class="flex-[1_1_16rem] px-[0.6rem] text-[0.9rem] font-semibold leading-[1.4] text-strong"
			id="{uid}-question"
		>
			{question}
			{#if asking === 'rejected' && picture}{m.nmDeskRejectPicture()}{/if}
		</p>
		<div class="ml-auto flex flex-[0_1_auto] gap-2 max-[30rem]:flex-[1_1_100%]">
			<button
				type="button"
				class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 max-[30rem]:flex-[1_1_0] max-[30rem]:justify-center max-[30rem]:gap-[0.3rem] max-[30rem]:px-[0.4rem]"
				disabled={busy !== null}
				onclick={cancel}
			>
				{m.nmCancel()}
			</button>
			<form
				method="POST"
				class="contents"
				action="?/{asking === 'approved' ? 'approve' : 'reject'}{suffix}"
				use:enhance={send}
			>
				<input type="hidden" name={field} value={one.item.id} />
				<button
					bind:this={sure}
					class={[
						'btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 max-[30rem]:flex-[1_1_0] max-[30rem]:justify-center max-[30rem]:gap-[0.3rem] max-[30rem]:px-[0.4rem]',
						asking === 'approved'
							? 'is-main'
							: 'border-transparent! bg-[color-mix(in_srgb,var(--color-error)_80%,#000)]! text-white! hover:border-transparent! hover:bg-[color-mix(in_srgb,var(--color-error)_80%,#000)]! hover:text-white!'
					]}
					disabled={busy !== null}
					aria-describedby="{uid}-question"
				>
					{@render go(asking)}
				</button>
			</form>
		</div>
	{:else}
		<form class="contents" method="POST" action="?/reject{suffix}" use:enhance={send}>
			<input type="hidden" name={field} value={one.item.id} />
			<button
				bind:this={reject}
				class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 max-[30rem]:flex-[1_1_0] max-[30rem]:justify-center max-[30rem]:gap-[0.3rem] max-[30rem]:px-[0.4rem]"
				disabled={busy !== null}
				onclick={(event) => {
					event.preventDefault();
					ask('rejected');
				}}
			>
				{@render go('rejected')}<kbd
					class="hidden min-w-[1.35rem] rounded-[0.35rem] border border-current px-[0.3rem] py-[0.05rem] text-center text-[0.72rem] leading-[1.3] opacity-65 [font:inherit] [@media(hover:hover)_and_(pointer:fine)_and_(width>=30rem)]:inline-block"
					aria-hidden="true">R</kbd
				>
			</button>
		</form>
		<form class="contents" method="POST" action="?/approve{suffix}" use:enhance={send}>
			<input type="hidden" name={field} value={one.item.id} />
			<button
				bind:this={approve}
				class="btn btn-primary h-auto min-h-11 flex-none rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 max-[30rem]:flex-[1_1_0] max-[30rem]:justify-center max-[30rem]:gap-[0.3rem] max-[30rem]:px-[0.4rem]"
				disabled={busy !== null || locked}
			>
				{@render go('approved')}<kbd
					class="hidden min-w-[1.35rem] rounded-[0.35rem] border border-current px-[0.3rem] py-[0.05rem] text-center text-[0.72rem] leading-[1.3] opacity-65 [font:inherit] [@media(hover:hover)_and_(pointer:fine)_and_(width>=30rem)]:inline-block"
					aria-hidden="true">A</kbd
				>
			</button>
		</form>
	{/if}
</div>
