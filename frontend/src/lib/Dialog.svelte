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
	<h2 id={titleId} class="flex items-center gap-[0.7rem] text-[1.2rem] font-extrabold text-strong">
		{@render title()}
	</h2>
	{@render children()}
	{#if actions}
		<div
			class="mt-[1.1rem] flex flex-wrap justify-end gap-[0.6rem] max-[28rem]:[&>button]:flex-[1_1_100%]"
		>
			{@render actions()}
		</div>
	{/if}
{/snippet}

<dialog
	bind:this={dialog}
	class="m-auto max-h-[calc(100dvh_-_2rem)] overflow-y-auto overscroll-contain rounded-[1.375rem] border border-line bg-card p-[1.4rem] text-ink [&::backdrop]:overflow-hidden [&::backdrop]:overscroll-contain [&::backdrop]:bg-[rgb(2_10_24/0.6)] motion-safe:[&[open]]:animate-[arrive_200ms_ease]"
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
	@keyframes -global-arrive {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
	}
</style>
