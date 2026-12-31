<script lang="ts">
	/** One modal dialog on the native element: focus trap, Escape and light dismiss come from the
	 *  browser, and this adds the heading wiring, focus return and busy guard. */
	import type { Snippet } from 'svelte';

	interface Props {
		/** Heading at the top; its generated id is what aria-labelledby points at. */
		title: Snippet;
		/** Fields and text between the heading and the actions. */
		children: Snippet;
		/** Buttons along the bottom. */
		actions?: Snippet;
		/** Keeps Escape, the backdrop and light dismiss from closing while work is running. */
		busy?: boolean;
		/** CSS width of the box. */
		width?: string;
		/** Handles the form submit when the dialog has a form. */
		onsubmit?: (event: SubmitEvent) => void;
		/** Runs after any close, once focus is back on what opened the dialog. */
		onclose?: () => void;
	}
	let {
		title,
		children,
		actions,
		busy = false,
		width = 'min(32rem, calc(100vw - 2rem))',
		onsubmit,
		onclose
	}: Props = $props();

	const titleId = $props.id();
	let dialog = $state<HTMLDialogElement>();
	/** Where focus goes back to when the dialog closes. */
	let opener: HTMLElement | null = null;

	/** Shows the dialog modally, remembering the control that opened it. */
	export function open(from?: HTMLElement | null) {
		if (!dialog || dialog.open) return;
		const focused = document.activeElement;
		opener = from ?? (focused instanceof HTMLElement ? focused : null);
		dialog.showModal();
	}

	/** Closes the dialog when it is open. */
	export function close() {
		if (dialog?.open) dialog.close();
	}

	function cancel(event: Event) {
		if (busy) event.preventDefault();
	}

	function closed() {
		const target = opener;
		opener = null;
		if (target?.isConnected) target.focus();
		onclose?.();
	}
</script>

{#snippet content()}
	<h2 id={titleId}>{@render title()}</h2>
	{@render children()}
	{#if actions}<div class="ends">{@render actions()}</div>{/if}
{/snippet}

<dialog
	bind:this={dialog}
	aria-labelledby={titleId}
	closedby={busy ? 'none' : 'any'}
	oncancel={cancel}
	onclose={closed}
	style:width
>
	{#if onsubmit}
		<form onsubmit={(event) => onsubmit?.(event)}>{@render content()}</form>
	{:else}
		{@render content()}
	{/if}
</dialog>

<style>
	dialog {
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
	.ends {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 0.6rem;
		margin-top: 1.1rem;
	}
	@media (width < 28rem) {
		.ends > :global(button) {
			flex: 1 1 100%;
		}
	}
</style>
