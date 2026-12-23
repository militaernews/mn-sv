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
	<label class="admin-field">
		<span>{label}</span>
		<input
			{name}
			class="admin-input"
			type="number"
			inputmode="numeric"
			{min}
			{max}
			required
			bind:value
			aria-describedby="{own}-note"
		/>
	</label>
	<div class="admin-presets" role="group" aria-label={label}>
		{#each presets as preset (preset.value)}
			<button
				type="button"
				aria-pressed={value === preset.value}
				onclick={() => (value = preset.value)}
			>
				{preset.label}
			</button>
		{/each}
		<span id="{own}-note" class={[problem && 'is-problem']}>{problem ?? note}</span>
	</div>
</div>
