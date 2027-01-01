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
	class="inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-[0.6rem] px-[0.6rem] py-1 text-left font-bold text-strong transition-[background-color] duration-[120ms] hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2"
	aria-pressed={shown}
	aria-label="{shown ? hideLabel : showLabel}: {label}"
	onclick={() => (shown = !shown)}
>
	<span
		class={[
			'min-w-0 [overflow-wrap:anywhere] transition-[filter] duration-[160ms] motion-reduce:transition-none',
			!shown && 'blur-[6px] select-none'
		]}
		aria-hidden={!shown}>{value}</span
	>
	{#if !shown}<span class="sr-only">{hiddenLabel}</span>{/if}
	{#if shown}
		<IconEyeOff class="size-4 shrink-0" aria-hidden="true" />
	{:else}
		<IconEye class="size-4 shrink-0" aria-hidden="true" />
	{/if}
</button>
