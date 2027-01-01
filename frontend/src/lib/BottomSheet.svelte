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

	const panelBase =
		'flex w-full max-w-3xl max-h-[90dvh] flex-col rounded-t-[1.4rem] border-t border-line bg-card [translate:0_100%] md:max-h-none md:max-w-[34rem] md:rounded-[1.4rem_0_0_1.4rem] md:border-t-0 md:border-l md:border-line md:[translate:100%_0]';
</script>

<dialog
	bind:this={dialog}
	class="group fixed inset-0 m-0 size-full max-h-full max-w-full border-0 bg-transparent p-0 text-inherit overscroll-contain [transition:display_250ms_allow-discrete,overlay_250ms_allow-discrete] motion-reduce:[transition:none] [&[open]]:flex [&[open]]:items-end [&[open]]:justify-center md:[&[open]]:items-stretch md:[&[open]]:justify-end [&::backdrop]:bg-[rgb(4_10_20/0.6)] [&::backdrop]:opacity-0 [&::backdrop]:[transition:opacity_200ms_ease,display_250ms_allow-discrete,overlay_250ms_allow-discrete] [&[open]::backdrop]:opacity-100 motion-reduce:[&::backdrop]:[transition:none] starting:[&[open]::backdrop]:opacity-0"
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
	<div
		class={[
			panelBase,
			'group-open:[translate:0_var(--pull,0)] md:group-open:[translate:0_0] starting:group-open:[translate:0_100%] md:starting:group-open:[translate:100%_0]',
			pull > 0
				? '[transition:none]'
				: '[transition:translate_250ms_cubic-bezier(0.2,0.9,0.3,1)] motion-reduce:[transition:none]'
		]}
		style:--pull="{pull}px"
	>
		<div
			class="grid h-[1.4rem] cursor-grab touch-none place-items-center md:hidden"
			onpointerdown={handle}
			aria-hidden="true"
		>
			<span class="h-1 w-10 rounded-full bg-[color-mix(in_srgb,var(--muted)_45%,transparent)]"
			></span>
		</div>
		<header class="flex items-center gap-1 pr-[0.6rem] pb-[0.4rem] pl-5 md:pt-3">
			<h2 id={titleId} class="min-w-0 flex-1 truncate text-[1.1rem] font-extrabold text-strong">
				{title}
			</h2>
			{@render controls?.()}
			<button
				type="button"
				class="grid size-11 flex-none place-items-center rounded-full text-muted transition-[background-color] duration-150 hover:bg-page-2 hover:text-strong motion-reduce:transition-none"
				aria-label={m.uiClose()}
				onclick={() => (open = false)}
			>
				<IconX class="size-5" aria-hidden="true" />
			</button>
		</header>
		<div
			class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-[0.2rem] pb-[calc(1.25rem_+_env(safe-area-inset-bottom))]"
		>
			{@render children()}
		</div>
	</div>
</dialog>
