<script lang="ts">
	import type { Snippet } from 'svelte';
	import IconX from '~icons/lucide/x';
	import IconButton from '#lib/viz/components/ui/IconButton.svelte';

	let {
		open = $bindable(false),
		title = '',
		children
	}: {
		open: boolean;
		title?: string;
		children: Snippet;
	} = $props();

	const titleId = $props.id();
	let dialog = $state<HTMLDialogElement>();
	/** How far the sheet has been pulled down, in pixels. */
	let pull = $state(0);

	// The dialog element is the source of truth for modality: showModal gives
	// the focus trap, Escape and the inert background for free.
	$effect.pre(() => {
		if (!dialog) return;
		if (open && !dialog.open) dialog.showModal();
		else if (!open && dialog.open) dialog.close();
	});

	function close() {
		open = false;
	}

	// Escape and the close button both land here; the binding follows the dialog.
	function onCancel(event: Event) {
		event.preventDefault();
		close();
	}

	// A click on the backdrop (the dialog itself, outside the panel) closes.
	function onClick(event: MouseEvent) {
		if (event.target === dialog) close();
	}

	// Swipe the handle down to dismiss on touch screens; the sheet follows the
	// finger with resistance and snaps back below the threshold.
	const DISMISS_AT = 110;

	function onHandleDown(event: PointerEvent) {
		if (event.pointerType === 'mouse' || !dialog) return;
		const handle = event.currentTarget as HTMLElement;
		const startY = event.clientY;
		handle.setPointerCapture(event.pointerId);
		const move = (move: PointerEvent) => {
			pull = Math.max(0, move.clientY - startY);
		};
		const up = () => {
			handle.removeEventListener('pointermove', move);
			handle.removeEventListener('pointerup', up);
			handle.removeEventListener('pointercancel', up);
			if (pull > DISMISS_AT) close();
			pull = 0;
		};
		handle.addEventListener('pointermove', move);
		handle.addEventListener('pointerup', up);
		handle.addEventListener('pointercancel', up);
	}
</script>

<dialog
	bind:this={dialog}
	class="viz-sheet"
	aria-labelledby={titleId}
	oncancel={onCancel}
	onclick={onClick}
>
	<div class="viz-sheet-panel" style:--pull="{pull}px">
		<div class="viz-sheet-handle md:hidden" onpointerdown={onHandleDown} aria-hidden="true">
			<span></span>
		</div>
		<header class="flex shrink-0 items-center justify-between gap-3 px-5 pt-2 pb-2 md:pt-5">
			<h3 id={titleId} class="min-w-0 truncate text-lg font-bold text-base-content">
				{title}
			</h3>
			<IconButton icon={IconX} label="Close" variant="subtle" size="sm" onclick={close} />
		</header>
		<div class="viz-sheet-body">
			{@render children()}
		</div>
	</div>
</dialog>

<style>
	/* A full-screen transparent dialog that hosts the sheet: bottom sheet on
	   phones, right-hand drawer from md. The panel slides in with @starting-style
	   and slides out through the discrete display/overlay transition. */
	.viz-sheet {
		position: fixed;
		inset: 0;
		width: 100%;
		height: 100%;
		max-width: 100%;
		max-height: 100%;
		margin: 0;
		padding: 0;
		border: 0;
		background: transparent;
		color: inherit;
		/* Scroll gestures inside the sheet must not chain to the page behind it. */
		overscroll-behavior: contain;
		transition:
			display 0.25s allow-discrete,
			overlay 0.25s allow-discrete;
	}
	/* Only while open: a closed dialog must keep the browser's display: none,
	   or it stays an invisible full-screen layer over the page. */
	.viz-sheet[open] {
		display: flex;
		align-items: flex-end;
		justify-content: center;
	}
	.viz-sheet::backdrop {
		background: rgb(0 0 0 / 0.6);
		/* The backdrop is no scroll container by default, so it would ignore
		   overscroll-behavior without this. */
		overflow: hidden;
		overscroll-behavior: contain;
		opacity: 0;
		transition:
			opacity 0.2s ease,
			display 0.25s allow-discrete,
			overlay 0.25s allow-discrete;
	}
	.viz-sheet[open]::backdrop {
		opacity: 1;
	}
	@starting-style {
		.viz-sheet[open]::backdrop {
			opacity: 0;
		}
	}

	.viz-sheet-panel {
		display: flex;
		flex-direction: column;
		width: 100%;
		max-width: 48rem;
		max-height: 85dvh;
		translate: 0 calc(100% + var(--pull, 0px));
		transition: translate 0.25s cubic-bezier(0.2, 0.9, 0.3, 1);
		border-top: 1px solid color-mix(in oklab, var(--color-base-content) 20%, transparent);
		border-radius: var(--radius-box) var(--radius-box) 0 0;
		background: var(--color-base-100);
	}
	.viz-sheet[open] .viz-sheet-panel {
		translate: 0 var(--pull, 0px);
	}
	@starting-style {
		.viz-sheet[open] .viz-sheet-panel {
			translate: 0 100%;
		}
	}
	/* While dragging the finger, follow it without the easing. */
	.viz-sheet-panel:has(.viz-sheet-handle:active) {
		transition: none;
	}

	@media (width >= 48rem) {
		.viz-sheet[open] {
			justify-content: flex-end;
			align-items: stretch;
		}
		.viz-sheet-panel {
			max-width: 28rem;
			max-height: none;
			border-top: 0;
			border-left: 1px solid color-mix(in oklab, var(--color-base-content) 20%, transparent);
			border-radius: var(--radius-box) 0 0 var(--radius-box);
		}
		.viz-sheet[open] .viz-sheet-panel {
			translate: 0 0;
		}
		@starting-style {
			.viz-sheet[open] .viz-sheet-panel {
				translate: 100% 0;
			}
		}
	}

	.viz-sheet-handle {
		display: flex;
		justify-content: center;
		padding: 0.5rem 0 0.125rem;
		cursor: grab;
		touch-action: none;
	}
	.viz-sheet-handle span {
		display: block;
		width: 2.5rem;
		height: 0.25rem;
		border-radius: 999px;
		background: color-mix(in oklab, var(--color-base-content) 25%, transparent);
	}

	.viz-sheet-body {
		min-height: 0;
		flex: 1;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding-inline: 1.25rem;
		padding-bottom: calc(1.25rem + env(safe-area-inset-bottom));
	}

	@media (prefers-reduced-motion: reduce) {
		.viz-sheet,
		.viz-sheet::backdrop,
		.viz-sheet-panel {
			transition: none;
		}
	}
</style>
