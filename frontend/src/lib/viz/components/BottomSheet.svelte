<script lang="ts">
	/** A sheet from the bottom of a phone, a drawer at the right of a wide screen. */
	import type { Snippet } from 'svelte';
	import IconX from '~icons/lucide/x';
	import { m } from '#lib/paraglide/messages.js';

	interface Props {
		open: boolean;
		title: string;
		/** Buttons beside the title. */
		controls?: Snippet;
		children: Snippet;
		onkeydown?: (event: KeyboardEvent) => void;
	}
	let { open = $bindable(false), title, controls, children, onkeydown }: Props = $props();

	const titleId = $props.id();
	let dialog = $state<HTMLDialogElement>();
	/** How far the sheet has been pulled down, in pixels. */
	let pull = $state(0);
	const PULLED = 110;

	// The dialog element is the source of truth: showModal() gives the focus trap, Escape and
	// the page behind that cannot be used.
	$effect.pre(() => {
		if (!dialog) return;
		if (open && !dialog.open) dialog.showModal();
		else if (!open && dialog.open) dialog.close();
	});

	// Escape and, in newer browsers, a press outside both ask to close.
	function cancel(event: Event) {
		event.preventDefault();
		open = false;
	}

	/** For browsers without `closedby`. A drag that starts inside and ends outside must not
	 *  close, which is why the start counts as well. */
	let startedOutside = false;

	/** A finger pulls the sheet down by its handle; let go early and it moves back. */
	function handle(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (event.pointerType === 'mouse') return;
		const bar = event.currentTarget;
		const start = event.clientY;
		bar.setPointerCapture(event.pointerId);
		const moves = new AbortController();
		const { signal } = moves;
		const follow = (at: PointerEvent) => (pull = Math.max(0, at.clientY - start));
		bar.addEventListener('pointermove', follow, { signal });
		const done = () => {
			moves.abort();
			if (pull > PULLED) open = false;
			pull = 0;
		};
		bar.addEventListener('pointerup', done, { signal });
		bar.addEventListener('pointercancel', done, { signal });
	}
</script>

<dialog
	bind:this={dialog}
	class="sheet"
	closedby="any"
	aria-labelledby={titleId}
	oncancel={cancel}
	onclose={() => (open = false)}
	onpointerdown={(event) => (startedOutside = event.target === dialog)}
	onclick={(event) => {
		if (startedOutside && event.target === dialog) open = false;
	}}
	{onkeydown}
>
	<div class={['panel', pull > 0 && 'pulled']} style:--pull="{pull}px">
		<div class="handle" onpointerdown={handle} aria-hidden="true"><span></span></div>
		<header>
			<h2 id={titleId}>{title}</h2>
			{@render controls?.()}
			<button type="button" class="shut" aria-label={m.uiClose()} onclick={() => (open = false)}>
				<IconX class="size-5" aria-hidden="true" />
			</button>
		</header>
		<div class="inside">{@render children()}</div>
	</div>
</dialog>

<style>
	.sheet {
		position: fixed;
		inset: 0;
		width: 100%;
		height: 100%;
		max-width: 100%;
		max-height: 100%;
		margin: 0;
		border: 0;
		background: transparent;
		padding: 0;
		color: inherit;
		/* Scrolling inside must not move the page behind it. */
		overscroll-behavior: contain;
		transition:
			display 250ms allow-discrete,
			overlay 250ms allow-discrete;
	}
	/* Only while open: a closed dialog has to keep the browser's "display: none". */
	.sheet[open] {
		display: flex;
		align-items: flex-end;
		justify-content: center;
	}
	.sheet::backdrop {
		background: rgb(4 10 20 / 0.6);
		opacity: 0;
		transition:
			opacity 200ms ease,
			display 250ms allow-discrete,
			overlay 250ms allow-discrete;
	}
	.sheet[open]::backdrop {
		opacity: 1;
	}
	.panel {
		display: flex;
		width: 100%;
		max-width: 48rem;
		max-height: 90dvh;
		flex-direction: column;
		border-top: 1px solid var(--line);
		border-radius: 1.4rem 1.4rem 0 0;
		background: var(--card);
		translate: 0 100%;
		transition: translate 250ms cubic-bezier(0.2, 0.9, 0.3, 1);
	}
	.sheet[open] .panel {
		translate: 0 var(--pull, 0);
	}
	.pulled {
		transition: none;
	}
	@starting-style {
		.sheet[open]::backdrop {
			opacity: 0;
		}
		.sheet[open] .panel {
			translate: 0 100%;
		}
	}
	.handle {
		display: grid;
		height: 1.4rem;
		place-items: center;
		cursor: grab;
		touch-action: none;
	}
	.handle span {
		width: 2.5rem;
		height: 0.25rem;
		border-radius: 999px;
		background: color-mix(in srgb, var(--muted) 45%, transparent);
	}
	header {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		padding: 0 0.6rem 0.4rem 1.25rem;
	}
	h2 {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		font-size: 1.1rem;
		font-weight: 800;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--strong);
	}
	.shut {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		flex: none;
		place-items: center;
		border-radius: 999px;
		color: var(--muted);
		transition: background-color 150ms;
	}
	.shut:hover {
		background: var(--bg-2);
		color: var(--strong);
	}
	.inside {
		min-height: 0;
		flex: 1;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0.2rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom));
	}
	@media (width >= 48rem) {
		.sheet[open] {
			align-items: stretch;
			justify-content: flex-end;
		}
		.panel {
			max-width: 34rem;
			max-height: none;
			border-top: 0;
			border-left: 1px solid var(--line);
			border-radius: 1.4rem 0 0 1.4rem;
			translate: 100% 0;
		}
		.sheet[open] .panel {
			translate: 0 0;
		}
		@starting-style {
			.sheet[open] .panel {
				translate: 100% 0;
			}
		}
		.handle {
			display: none;
		}
		header {
			padding-top: 0.75rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.sheet,
		.sheet::backdrop,
		.panel {
			transition: none;
		}
	}
</style>
