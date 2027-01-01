<script lang="ts" generics="T extends string">
	/** Two to five choices that exclude each other, each with what it means. */
	let {
		name,
		label,
		options,
		value = $bindable(),
		row = false
	}: {
		/** Name of the form field. */
		name: string;
		label: string;
		options: readonly { value: T; label: string; text: string }[];
		value: T;
		/** Side by side where there is room. */
		row?: boolean;
	} = $props();
</script>

<div class="@container">
	<fieldset
		class={[
			'grid min-w-0 gap-2',
			row && '@min-[34rem]:grid-flow-col @min-[34rem]:auto-cols-[minmax(0,1fr)]'
		]}
	>
		<legend class="mb-1 text-[0.8125rem] font-bold text-strong">{label}</legend>
		{#each options as option (option.value)}
			<label
				class="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-card border border-line px-[0.9rem] py-[0.65rem] text-[0.8125rem] leading-[1.4] text-muted transition-[background-color,border-color,box-shadow] duration-150 ease-[ease] hover:border-accent has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:shadow-[0_0_0_1px_var(--accent)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-[3px] has-[:focus-visible]:outline-accent"
			>
				<input
					class="mt-[0.1rem] size-[1.1rem] flex-none accent-accent focus-visible:outline-none"
					type="radio"
					{name}
					value={option.value}
					bind:group={value}
				/>
				<span><strong class="block text-sm text-strong">{option.label}</strong> {option.text}</span>
			</label>
		{/each}
	</fieldset>
</div>
