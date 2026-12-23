<script lang="ts">
	/** Copies one value and says so, for screen readers as well. */
	import IconCheck from '~icons/lucide/check';
	import IconCopy from '~icons/lucide/copy';
	import { m } from '#lib/paraglide/messages.js';
	import { copyText } from '#lib/toast.svelte.js';

	let { text, label }: { text: string; /** What is copied. */ label: string } = $props();

	let copied = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;
	async function copy() {
		copied = await copyText(text, m.adminCopied(), m.toastCopyFailed());
		clearTimeout(timer);
		timer = setTimeout(() => (copied = false), 1600);
	}
</script>

<button type="button" onclick={copy} aria-label={m.adminCopyNamed({ label })}>
	{#if copied}
		<IconCheck class="size-4" aria-hidden="true" />
	{:else}
		<IconCopy class="size-4" aria-hidden="true" />
	{/if}
</button>

<style>
	button {
		position: relative;
		/* Above a link that covers the whole row. */
		z-index: 1;
		display: inline-grid;
		flex: none;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 0.6rem;
		color: var(--muted);
		transition:
			background-color 150ms ease,
			color 150ms ease,
			transform 150ms ease;
	}
	/* Fingers get 44 px, the line stays as low as its text. */
	button::after {
		content: '';
		position: absolute;
		inset: -0.375rem;
	}
	button:hover {
		background: var(--accent-soft);
		color: var(--accent);
	}
	button:active {
		transform: scale(0.9);
	}
	button:focus-visible {
		outline: 2px solid var(--accent);
	}
</style>
