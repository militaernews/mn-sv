<script lang="ts" module>
	export interface Question {
		title: string;
		text?: string;
		/** The answer that changes nothing. It has the focus and is what closing means. */
		stay: string;
		answers: { value: string; label: string; tone?: 'main' | 'bad' }[];
	}
</script>

<script lang="ts">
	/** A question that has to be answered before something is lost or paid for. */
	import { tick } from 'svelte';

	let dialog = $state<HTMLDialogElement>();
	let question = $state.raw<Question>();
	let settle: ((answer: string) => void) | undefined;
	/** Where focus goes back to when the question is answered or dismissed. */
	let opener: HTMLElement | null = null;

	/** Resolves to the value of the chosen answer, or to '' when nothing should change. */
	export async function ask(next: Question): Promise<string> {
		question = next;
		await tick();
		const focused = document.activeElement;
		opener = focused instanceof HTMLElement ? focused : null;
		dialog?.showModal();
		return new Promise((resolve) => (settle = resolve));
	}

	function closed() {
		if (!dialog) return;
		const answer = dialog.returnValue;
		dialog.returnValue = '';
		const target = opener;
		opener = null;
		if (target?.isConnected) target.focus();
		settle?.(answer);
		settle = undefined;
	}
</script>

<dialog bind:this={dialog} onclose={closed} closedby="any" aria-labelledby="lf-ask-title">
	{#if question}
		<h2 id="lf-ask-title">{question.title}</h2>
		{#if question.text}<p>{question.text}</p>{/if}
		<form method="dialog">
			<!-- svelte-ignore a11y_autofocus: the safe answer gets the focus -->
			<button value="" autofocus>{question.stay}</button>
			{#each question.answers as { value, label, tone } (value)}
				<button {value} class={[tone && `is-${tone}`]}>{label}</button>
			{/each}
		</form>
	{/if}
</dialog>

<style>
	dialog {
		width: min(28rem, calc(100vw - 2rem));
		max-height: calc(100dvh - 2rem);
		margin: auto;
		overflow-y: auto;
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
	h2 {
		/* It repeats the title of an advert: the display font has only Latin capitals. */
		font-family: var(--font-sans);
		font-size: 1.2rem;
		line-height: 1.3;
		font-weight: 800;
		letter-spacing: normal;
		color: var(--strong);
		overflow-wrap: anywhere;
	}
	p {
		margin-top: 0.6rem;
		font-size: 0.925rem;
		line-height: 1.5;
		color: var(--muted);
	}
	form {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 0.5rem;
		margin-top: 1.25rem;
	}
	button {
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0 1.1rem;
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	button:hover {
		border-color: var(--accent);
	}
	.is-main {
		border-color: transparent;
		background: var(--accent);
		color: var(--accent-ink);
	}
	.is-bad {
		border-color: transparent;
		background: color-mix(in oklab, var(--color-error) 82%, black);
		color: white;
	}
	@media (max-width: 26rem) {
		form {
			flex-direction: column-reverse;
		}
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
	@media (prefers-reduced-motion: reduce) {
		button {
			transition: none;
		}
	}
</style>
