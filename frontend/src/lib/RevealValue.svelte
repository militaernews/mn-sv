<script lang="ts">
	import IconEye from '~icons/lucide/eye';
	import IconEyeOff from '~icons/lucide/eye-off';

	let {
		value,
		label,
		showLabel,
		hideLabel,
		hiddenLabel
	}: {
		value: string;
		/** What the value is, e.g. "Email". */
		label: string;
		showLabel: string;
		hideLabel: string;
		/** Read to screen readers while the value is hidden. */
		hiddenLabel: string;
	} = $props();

	let shown = $state(false);
</script>

<!-- Blurred until tapped, so the address is not exposed on a shared or recorded screen. -->
<button
	type="button"
	class="reveal"
	aria-pressed={shown}
	aria-label="{shown ? hideLabel : showLabel}: {label}"
	onclick={() => (shown = !shown)}
>
	<span class="value" class:hidden-value={!shown} aria-hidden={!shown}>{value}</span>
	{#if !shown}<span class="sr-only">{hiddenLabel}</span>{/if}
	{#if shown}
		<IconEyeOff class="size-4 shrink-0" aria-hidden="true" />
	{:else}
		<IconEye class="size-4 shrink-0" aria-hidden="true" />
	{/if}
</button>

<style>
	.reveal {
		display: inline-flex;
		max-width: 100%;
		min-height: 2.25rem;
		align-items: center;
		gap: 0.5rem;
		border-radius: 0.6rem;
		padding: 0.25rem 0.6rem;
		color: var(--strong);
		font-weight: 700;
		text-align: left;
		cursor: pointer;
		transition: background-color 120ms ease;
	}
	.reveal:hover {
		background: var(--accent-soft);
	}
	.reveal:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.value {
		min-width: 0;
		overflow-wrap: anywhere;
		transition: filter 160ms ease;
	}
	.hidden-value {
		filter: blur(6px);
		user-select: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.value {
			transition: none;
		}
	}
</style>
