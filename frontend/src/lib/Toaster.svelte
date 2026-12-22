<script lang="ts">
	/** Shows the notices from toast.svelte.ts: one region for the whole site, above everything. */
	import { flip } from 'svelte/animate';
	import { fly } from 'svelte/transition';
	import IconCheck from '~icons/lucide/circle-check';
	import IconInfo from '~icons/lucide/info';
	import IconAlert from '~icons/lucide/triangle-alert';
	import IconX from '~icons/lucide/x';
	import { m } from './paraglide/messages.js';
	import { toasts, type Toast } from './toast.svelte.js';

	let region = $state<HTMLElement>();
	/** Read out by browsers without `ariaNotify`. */
	let spoken = $state('');
	let lastSpoken = 0;

	const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	$effect(() => {
		const latest = toasts.items.at(-1);
		if (!region || !latest) return;
		// The popover puts notices above open dialogs; without support they are a fixed block.
		if ('showPopover' in region) {
			if (region.matches(':popover-open')) region.hidePopover();
			region.showPopover();
		}
		if (latest.id === lastSpoken) return;
		lastSpoken = latest.id;
		const page = document as Document & { ariaNotify?: (text: string) => void };
		if (page.ariaNotify) page.ariaNotify(latest.message);
		else spoken = latest.message;
	});

	function closeWhenEmpty() {
		if (toasts.items.length || !region || !('hidePopover' in region)) return;
		if (region.matches(':popover-open')) region.hidePopover();
	}

	function act(toast: Toast) {
		toasts.dismiss(toast.id);
		toast.action?.run();
	}
</script>

<div class="sr-only" role="status" aria-live="polite">{spoken}</div>

<div bind:this={region} popover="manual" class="toasts" role="region" aria-label={m.toastRegion()}>
	{#each toasts.items as toast (toast.id)}
		<div
			class="toast-item is-{toast.tone}"
			style:--life="{toast.duration}ms"
			animate:flip={{ duration: reduced() ? 0 : 200 }}
			in:fly={{ y: reduced() ? 0 : 24, duration: reduced() ? 0 : 260 }}
			out:fly={{ y: reduced() ? 0 : 12, duration: reduced() ? 0 : 160 }}
			onoutroend={closeWhenEmpty}
		>
			{#if toast.tone === 'ok'}
				<IconCheck class="toast-icon" aria-hidden="true" />
			{:else if toast.tone === 'error'}
				<IconAlert class="toast-icon" aria-hidden="true" />
			{:else}
				<IconInfo class="toast-icon" aria-hidden="true" />
			{/if}
			<span class="toast-text">{toast.message}</span>
			{#if toast.action}
				<button type="button" class="toast-action" onclick={() => act(toast)}>
					{toast.action.label}
				</button>
			{/if}
			<button
				type="button"
				class="toast-close"
				aria-label={m.toastDismiss()}
				onclick={() => toasts.dismiss(toast.id)}
			>
				<IconX class="size-4" aria-hidden="true" />
			</button>
			<!-- The bar is the clock: it pauses with the pointer or the focus on the notice. -->
			<span class="toast-life" aria-hidden="true" onanimationend={() => toasts.dismiss(toast.id)}
			></span>
		</div>
	{/each}
</div>

<style>
	.toasts {
		position: fixed;
		inset: auto 0 calc(max(1rem, env(safe-area-inset-bottom)) + var(--dock-height, 0px)) 0;
		z-index: 95;
		display: none;
		width: fit-content;
		max-width: min(28rem, calc(100vw - 2rem));
		margin: 0 auto;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
		overflow: visible;
		border: 0;
		background: transparent;
		padding: 0;
		color: var(--ink);
	}
	.toasts:popover-open {
		display: flex;
	}
	@supports not selector(:popover-open) {
		.toasts {
			display: flex;
		}
	}
	.toast-item {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.6rem;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		background: var(--card);
		padding: 0.35rem 0.35rem 0.35rem 0.85rem;
		box-shadow: 0 12px 40px rgb(0 0 0 / 0.22);
		--tone: var(--color-success);
	}
	.toast-item.is-info {
		--tone: var(--accent);
	}
	.toast-item.is-error {
		--tone: var(--color-error);
	}
	.toast-item :global(.toast-icon) {
		width: 1.15rem;
		height: 1.15rem;
		flex-shrink: 0;
		color: var(--tone);
	}
	.toast-text {
		min-width: 0;
		padding-block: 0.4rem;
		font-size: 0.9rem;
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.toast-action {
		flex-shrink: 0;
		min-height: 2.5rem;
		border-radius: 0.6rem;
		padding: 0 0.7rem;
		font-size: 0.88rem;
		font-weight: 800;
		color: var(--accent);
	}
	.toast-action:hover {
		background: var(--accent-soft);
	}
	.toast-close {
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		flex-shrink: 0;
		border-radius: 0.6rem;
		color: var(--muted);
	}
	.toast-close:hover {
		background: var(--bg-2);
		color: var(--strong);
	}
	.toast-life {
		position: absolute;
		inset: auto 0 0;
		height: 2px;
		transform-origin: left;
		background: var(--tone);
		animation: toast-life var(--life) linear forwards;
	}
	.toast-item:hover .toast-life,
	.toast-item:focus-within .toast-life {
		animation-play-state: paused;
	}
	@keyframes toast-life {
		to {
			transform: scaleX(0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		/* Still the clock, just not visible. */
		.toast-life {
			opacity: 0;
		}
	}
</style>
