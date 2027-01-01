<script lang="ts">
	/** Deleting the account: the typed phrase, what goes with it and what stays in this browser. */
	import IconCheck from '~icons/lucide/check';
	import IconWarning from '~icons/lucide/triangle-alert';
	import { confirmsDelete, DELETE_PHRASE } from '#lib/account.js';
	import Dialog from '#lib/Dialog.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { CHOICES } from './kept.js';

	let { pass }: { /** The running pass that ends with the account. */ pass?: string } = $props();

	const own = $props.id();
	const phraseId = `${own}-phrase`;
	const hintId = `${own}-hint`;
	const failedId = `${own}-failed`;

	let dialog = $state<Dialog>();
	let typed = $state('');
	let alsoHere = $state(false);
	let busy = $state(false);
	let failed = $state(false);
	const allowed = $derived(confirmsDelete(typed));
	const needsPhrase = $derived(typed !== '' && !allowed);
	const describedBy = $derived(
		[needsPhrase && hintId, failed && failedId].filter(Boolean).join(' ') || undefined
	);

	function open(opener: HTMLElement) {
		typed = '';
		alsoHere = failed = false;
		dialog?.open(opener);
	}

	async function remove(event: SubmitEvent) {
		event.preventDefault();
		if (!allowed || busy) return;
		busy = true;
		failed = false;
		const response = await fetch('/api/account', { method: 'DELETE' }).catch(() => null);
		busy = false;
		if (!response?.ok) {
			failed = true;
			return;
		}
		if (alsoHere) {
			for (const key of Object.keys(localStorage)) {
				if (!CHOICES.includes(key)) localStorage.removeItem(key);
			}
		}
		location.href = '/';
	}
</script>

<button
	type="button"
	class="btn h-auto min-h-11 rounded-full border border-[color:light-dark(color-mix(in_oklab,var(--color-error)_82%,black),color-mix(in_oklab,var(--color-error)_60%,white))] bg-transparent px-[1.15rem] text-[0.9375rem] font-bold text-[color:light-dark(color-mix(in_oklab,var(--color-error)_82%,black),color-mix(in_oklab,var(--color-error)_60%,white))] shadow-none transition-colors hover:border-[color:light-dark(color-mix(in_oklab,var(--color-error)_82%,black),color-mix(in_oklab,var(--color-error)_60%,white))] hover:bg-[color-mix(in_srgb,light-dark(color-mix(in_oklab,var(--color-error)_82%,black),color-mix(in_oklab,var(--color-error)_60%,white))_10%,transparent)] disabled:cursor-not-allowed disabled:opacity-45"
	onclick={(event) => open(event.currentTarget)}
>
	{m.settingsDeleteAccount()}
</button>

<Dialog bind:this={dialog} onsubmit={remove} {busy} width="min(30rem, calc(100vw - 2rem))">
	{#snippet title()}
		<span
			class="grid size-[2.4rem] flex-none place-items-center rounded-[0.8rem] bg-[color-mix(in_srgb,light-dark(color-mix(in_oklab,var(--color-error)_82%,black),color-mix(in_oklab,var(--color-error)_60%,white))_14%,transparent)] text-[color:light-dark(color-mix(in_oklab,var(--color-error)_82%,black),color-mix(in_oklab,var(--color-error)_60%,white))]"
		>
			<IconWarning class="size-5" aria-hidden="true" />
		</span>
		{m.settingsDeleteAccount()}
	{/snippet}

	<p class="mt-[0.85rem] text-[0.9375rem] leading-normal text-muted">{m.settingsDeleteText()}</p>
	{#if pass}
		<p
			class="mt-[0.85rem] rounded-[0.9rem] bg-accent-soft px-[0.9rem] py-3 text-[0.9375rem] font-bold leading-normal text-ink"
		>
			{pass}
		</p>
	{/if}

	<label for={phraseId} class="mt-[1.1rem] block text-[0.9375rem] font-bold text-strong"
		>{m.settingsDeleteConfirmLabel({ phrase: DELETE_PHRASE })}</label
	>
	<div class="relative mt-[0.4rem]">
		<input
			id={phraseId}
			class="input h-[2.875rem] w-full rounded-[0.8rem] border-line bg-page px-[0.9rem] pr-11 text-base tracking-[0.04em] text-ink focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-[var(--ring)]"
			bind:value={typed}
			autocomplete="off"
			autocorrect="off"
			autocapitalize="characters"
			spellcheck="false"
			enterkeyhint="done"
			aria-invalid={needsPhrase ? 'true' : undefined}
			aria-describedby={describedBy}
		/>
		<IconCheck
			class={[
				'absolute top-1/2 right-[0.9rem] size-5 -translate-y-1/2 text-accent transition-opacity duration-200',
				allowed ? 'opacity-100' : 'opacity-0'
			]}
			aria-hidden="true"
		/>
	</div>
	{#if needsPhrase}
		<p id={hintId} class="mt-[0.4rem] text-[0.8125rem] leading-[1.4] text-muted" role="status">
			{m.settingsDeleteConfirmHint({ phrase: DELETE_PHRASE })}
		</p>
	{/if}

	<label
		class="mt-[0.6rem] flex min-h-11 cursor-pointer items-center gap-[0.7rem] text-[0.9375rem] font-semibold text-strong"
	>
		<input
			type="checkbox"
			class="checkbox checkbox-primary [--size:1.375rem] [--radius-selector:0.4rem]"
			bind:checked={alsoHere}
		/>
		{m.settingsDeleteAlso()}
	</label>

	{#if failed}
		<p
			id={failedId}
			class="mt-[0.85rem] text-[0.9375rem] font-bold leading-normal text-[color:light-dark(color-mix(in_oklab,var(--color-error)_82%,black),color-mix(in_oklab,var(--color-error)_60%,white))]"
			role="alert"
		>
			{m.settingsDeleteFailed()}
		</p>
	{/if}

	{#snippet actions()}
		<!-- svelte-ignore a11y_autofocus: the safe answer gets the focus -->
		<button
			type="button"
			class="btn h-auto min-h-11 rounded-full border border-line bg-transparent px-[1.15rem] text-[0.9375rem] font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-transparent disabled:cursor-not-allowed disabled:opacity-45"
			autofocus
			disabled={busy}
			onclick={() => dialog?.close()}
		>
			{m.settingsDeleteCancel()}
		</button>
		<button
			type="submit"
			class="btn h-auto min-h-11 rounded-full border-transparent bg-[color-mix(in_oklab,var(--color-error)_82%,black)] px-[1.15rem] text-[0.9375rem] font-bold text-white shadow-none transition-colors hover:border-transparent hover:bg-[color-mix(in_oklab,var(--color-error)_82%,black)] disabled:cursor-not-allowed disabled:opacity-45"
			disabled={!allowed || busy}
		>
			{busy ? m.settingsDeleteBusy() : m.settingsDeleteButton()}
		</button>
	{/snippet}
</Dialog>
