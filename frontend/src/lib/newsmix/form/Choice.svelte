<script lang="ts">
	/** One choice out of a few, all in sight: native radio buttons that look like chips. */
	import type { NavIcon } from '#lib/sitePages.js';

	interface Props {
		/** The field of the form. */
		name: string;
		legend: string;
		options: { value: string; label: string; icon?: NavIcon }[];
		value: string;
		hint?: string;
	}
	let { name, legend, options, value = $bindable(''), hint }: Props = $props();
	const uid = $props.id();
</script>

<fieldset class="min-w-0" aria-describedby={hint ? `${uid}-hint` : undefined}>
	<legend class="mb-[0.35rem] text-sm font-semibold text-ink">{legend}</legend>
	<div class="flex flex-wrap gap-[0.4rem]">
		{#each options as option (option.value)}
			<label
				class="relative inline-flex min-h-11 cursor-pointer items-center gap-[0.4rem] rounded-full border border-line bg-card px-[0.9rem] text-sm font-semibold text-ink transition-colors hover:border-accent has-[:checked]:border-transparent has-[:checked]:bg-accent has-[:checked]:text-accent-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent forced-colors:has-[:checked]:[outline:2px_solid_Highlight]"
			>
				<input
					class="absolute inset-0 m-0 cursor-[inherit] appearance-none rounded-[inherit] focus-visible:outline-none"
					type="radio"
					{name}
					value={option.value}
					bind:group={value}
				/>
				{#if option.icon}<option.icon class="size-4" aria-hidden="true" />{/if}
				{option.label}
			</label>
		{/each}
	</div>
	{#if hint}<p id="{uid}-hint" class="mt-[0.4rem] text-[0.8rem] leading-[1.4] text-muted">
			{hint}
		</p>{/if}
</fieldset>
