<script lang="ts">
	/** A native checkbox drawn as a switch. The label belongs to whoever uses it. */
	import type { HTMLInputAttributes } from 'svelte/elements';

	let {
		checked = $bindable(),
		class: className,
		...rest
	}: HTMLInputAttributes & { checked: boolean } = $props();
</script>

<input
	type="checkbox"
	role="switch"
	bind:checked
	{...rest}
	class={[
		"relative h-[1.7rem] w-[2.9rem] flex-none cursor-pointer appearance-none rounded-full border-0 [background-color:color-mix(in_srgb,var(--muted)_65%,var(--card))] transition-colors duration-[180ms] ease-[ease] checked:bg-accent disabled:cursor-not-allowed disabled:opacity-50 focus-visible:[outline:2px_solid_var(--accent)] focus-visible:outline-offset-2 forced-colors:[border:1px_solid] motion-reduce:transition-none before:absolute before:left-[0.2rem] before:top-[0.2rem] before:size-[1.3rem] before:rounded-full before:bg-card before:content-[''] before:transition-transform before:duration-[180ms] before:ease-[ease] checked:before:translate-x-[1.2rem] forced-colors:before:[background:ButtonText] motion-reduce:before:transition-none after:absolute after:inset-[-0.55rem_-0.3rem] after:content-['']",
		className
	]}
/>
