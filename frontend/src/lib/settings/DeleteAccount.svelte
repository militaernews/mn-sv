<script lang="ts">
	/** Deleting the account: the typed phrase, what goes with it and what stays in this browser. */
	import IconCheck from '~icons/lucide/check';
	import IconWarning from '~icons/lucide/triangle-alert';
	import { confirmsDelete, DELETE_PHRASE } from '#lib/account.js';
	import { m } from '#lib/paraglide/messages.js';
	import { CHOICES } from './kept.js';

	let { pass }: { /** The running pass that ends with the account. */ pass?: string } = $props();

	let dialog = $state<HTMLDialogElement>();
	let typed = $state('');
	let alsoHere = $state(false);
	let busy = $state(false);
	let failed = $state(false);
	const allowed = $derived(confirmsDelete(typed));

	function open() {
		typed = '';
		alsoHere = failed = false;
		dialog?.showModal();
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

<button type="button" class="danger" onclick={open}>{m.settingsDeleteAccount()}</button>

<dialog bind:this={dialog} aria-labelledby="delete-title" closedby={busy ? 'none' : 'any'}>
	<form onsubmit={remove}>
		<h2 id="delete-title">
			<span class="mark"><IconWarning class="size-5" aria-hidden="true" /></span>
			{m.settingsDeleteAccount()}
		</h2>
		<p>{m.settingsDeleteText()}</p>
		{#if pass}<p class="pass">{pass}</p>{/if}

		<label for="delete-phrase">{m.settingsDeleteConfirmLabel({ phrase: DELETE_PHRASE })}</label>
		<div class="field">
			<input
				id="delete-phrase"
				bind:value={typed}
				autocomplete="off"
				autocorrect="off"
				autocapitalize="characters"
				spellcheck="false"
				enterkeyhint="done"
				aria-describedby={failed ? 'delete-failed' : undefined}
			/>
			<IconCheck class={['ok', allowed && 'is-ok']} aria-hidden="true" />
		</div>

		<label class="also">
			<input type="checkbox" class="checkbox checkbox-primary" bind:checked={alsoHere} />
			{m.settingsDeleteAlso()}
		</label>

		{#if failed}
			<p id="delete-failed" class="failed" role="alert">{m.settingsDeleteFailed()}</p>
		{/if}
		<div class="ends">
			<!-- svelte-ignore a11y_autofocus: the safe answer gets the focus -->
			<button type="button" class="keep" autofocus disabled={busy} onclick={() => dialog?.close()}>
				{m.settingsDeleteCancel()}
			</button>
			<button type="submit" class="danger is-solid" disabled={!allowed || busy}>
				{busy ? m.settingsDeleteBusy() : m.settingsDeleteButton()}
			</button>
		</div>
	</form>
</dialog>

<style>
	/* The red of the site is made for surfaces; as text it needs more contrast in both themes. */
	button,
	dialog {
		--red: light-dark(
			color-mix(in oklab, var(--color-error) 82%, black),
			color-mix(in oklab, var(--color-error) 60%, white)
		);
	}
	.danger,
	.keep {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding-inline: 1.15rem;
		font-size: 0.9375rem;
		font-weight: 700;
		color: var(--strong);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			opacity 180ms ease;
	}
	.danger {
		border-color: color-mix(in srgb, var(--red) 55%, transparent);
		color: var(--red);
	}
	.danger:hover {
		border-color: var(--red);
		background: color-mix(in srgb, var(--red) 10%, transparent);
	}
	.keep:hover {
		border-color: var(--accent);
	}
	.is-solid,
	.is-solid:hover {
		border-color: transparent;
		background: color-mix(in oklab, var(--color-error) 82%, black);
		color: white;
	}
	button:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}

	dialog {
		width: min(30rem, calc(100vw - 2rem));
		margin: auto;
		overscroll-behavior: contain;
		border: 1px solid var(--line);
		border-radius: 1.375rem;
		background: var(--card);
		padding: 1.4rem;
		color: var(--ink);
	}
	dialog::backdrop {
		overflow: hidden;
		overscroll-behavior: contain;
		background: rgb(2 10 24 / 0.6);
	}
	@media (prefers-reduced-motion: no-preference) {
		dialog[open] {
			animation: arrive 200ms ease;
		}
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
	}
	h2 {
		display: flex;
		align-items: center;
		gap: 0.7rem;
		font-size: 1.2rem;
		font-weight: 800;
		color: var(--strong);
	}
	.mark {
		display: grid;
		flex: none;
		place-items: center;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 0.8rem;
		background: color-mix(in srgb, var(--red) 14%, transparent);
		color: var(--red);
	}
	form > p {
		margin-top: 0.85rem;
		font-size: 0.9375rem;
		line-height: 1.5;
		color: var(--muted);
	}
	form > .pass {
		border-radius: 0.9rem;
		background: var(--accent-soft);
		padding: 0.75rem 0.9rem;
		font-weight: 700;
		color: var(--ink);
	}
	form > .failed {
		font-weight: 700;
		color: var(--red);
	}
	label {
		display: block;
		margin-top: 1.1rem;
		font-size: 0.9375rem;
		font-weight: 700;
		color: var(--strong);
	}
	.field {
		position: relative;
		margin-top: 0.4rem;
	}
	.field input {
		width: 100%;
		height: 2.875rem;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		background: var(--bg);
		padding-inline: 0.9rem 2.75rem;
		font-size: 1rem;
		letter-spacing: 0.04em;
		color: var(--ink);
	}
	.field input:focus-visible {
		border-color: var(--accent);
		outline: 2px solid var(--ring);
	}
	.field :global(.ok) {
		position: absolute;
		top: 50%;
		right: 0.9rem;
		width: 1.25rem;
		height: 1.25rem;
		translate: 0 -50%;
		color: var(--accent);
		opacity: 0;
		transition: opacity 180ms ease;
	}
	.field :global(.is-ok) {
		opacity: 1;
	}
	.also {
		display: flex;
		align-items: center;
		gap: 0.7rem;
		min-height: 2.75rem;
		margin-top: 0.6rem;
		font-weight: 600;
		cursor: pointer;
	}
	/* Square corners: a round box would read as "pick one". */
	.also input {
		--size: 1.375rem;
		--radius-selector: 0.4rem;
	}
	.ends {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 0.6rem;
		margin-top: 1.1rem;
	}
	@media (width < 28rem) {
		.ends > button {
			flex: 1 1 100%;
		}
	}
</style>
