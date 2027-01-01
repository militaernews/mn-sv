<script lang="ts">
	/** A number with its usual values as buttons; any other one goes into the field. */
	let {
		value = $bindable(),
		name,
		label,
		presets,
		min = 1,
		max,
		note,
		problem
	}: {
		value: number | null | undefined;
		name: string;
		label: string;
		presets: readonly { value: number; label: string }[];
		min?: number;
		max: number;
		/** What the number comes to, beside the buttons. */
		note?: string;
		/** What this number leads to that is hardly wanted. */
		problem?: string;
	} = $props();

	const own = $props.id();
</script>

<div>
	<label class="block text-[0.8125rem]">
		<span class="mb-1 block font-bold text-strong">{label}</span>
		<input
			{name}
			class="w-full min-h-11 rounded-xl border border-line bg-page-2 px-3 py-2 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
			type="number"
			inputmode="numeric"
			{min}
			{max}
			required
			bind:value
			aria-describedby="{own}-note"
		/>
	</label>
	<div
		class="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted"
		role="group"
		aria-label={label}
	>
		{#each presets as preset (preset.value)}
			<button
				type="button"
				class="relative min-h-8 rounded-full border border-line px-[0.7rem] py-[0.1rem] font-bold transition-[border-color,color,transform] duration-150 ease-[ease] after:absolute after:inset-x-[-0.1rem] after:inset-y-[-0.375rem] after:content-[''] hover:border-accent hover:text-accent active:scale-[0.96] aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
				aria-pressed={value === preset.value}
				onclick={() => (value = preset.value)}
			>
				{preset.label}
			</button>
		{/each}
		<span
			id="{own}-note"
			class={[
				'empty:hidden',
				problem && 'text-[color-mix(in_oklab,var(--color-error)_70%,var(--strong))]'
			]}>{problem ?? note}</span
		>
	</div>
</div>
