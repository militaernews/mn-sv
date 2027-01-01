<script lang="ts">
	/** The second value of a comparison. It only complains once typing has stopped. */
	import type { Snippet } from 'svelte';
	import IconSwap from '~icons/lucide/arrow-up-down';
	import IconX from '~icons/lucide/x';
	import { m } from '../paraglide/messages.js';

	let {
		value = $bindable(''),
		label,
		readable,
		onswap,
		children
	}: {
		value?: string;
		label: string;
		/** Whether the converter gets something out of the value. */
		readable: boolean;
		/** Exchanges both values. */
		onswap?: () => void;
		/** The result of the comparison. */
		children?: Snippet;
	} = $props();

	const id = $props.id();
	const filled = $derived(value.trim().length > 0);
	let paused = $state(true);
	$effect(() => {
		void value;
		paused = false;
		const timer = setTimeout(() => (paused = true), 900);
		return () => clearTimeout(timer);
	});
	const wrong = $derived(filled && !readable && paused);
</script>

<div class="border-t border-line pt-5">
	<label for={id} class="text-[0.95rem] font-bold text-strong">{label}</label>
	<div class="mt-2 flex flex-wrap gap-2">
		<span class="relative min-w-0 flex-[1_1_14rem]">
			<input
				{id}
				bind:value
				type="text"
				autocomplete="off"
				autocapitalize="off"
				spellcheck="false"
				aria-invalid={wrong || undefined}
				aria-describedby={wrong ? `${id}-note` : undefined}
				onblur={() => (paused = true)}
				class="min-h-[2.875rem] w-full rounded-[0.8rem] border border-line bg-page-2 py-0 pr-[2.9rem] pl-[0.9rem] text-base text-strong outline-none transition-[border-color,box-shadow] duration-150 focus:border-accent focus:shadow-[0_0_0_4px_var(--ring)] aria-[invalid=true]:border-error motion-reduce:transition-none"
			/>
			{#if filled}
				<button
					type="button"
					class="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted hover:text-strong"
					aria-label={m.convClear()}
					onclick={() => {
						value = '';
						document.getElementById(id)?.focus();
					}}
				>
					<IconX class="size-4" aria-hidden="true" />
				</button>
			{/if}
		</span>
		{#if onswap && filled && readable}
			<button
				type="button"
				class="group inline-flex min-h-[2.875rem] items-center gap-[0.45rem] rounded-full border border-line px-4 text-sm font-bold text-strong transition-[border-color] duration-150 hover:border-accent hover:text-accent"
				onclick={onswap}
			>
				<IconSwap
					class="size-4 transition-transform duration-[260ms] ease-[cubic-bezier(0.2,1.4,0.3,1)] group-active:rotate-180 motion-reduce:transition-none"
					aria-hidden="true"
				/>
				{m.convSwap()}
			</button>
		{/if}
	</div>
	{#if wrong}
		<p
			class="mt-2 text-sm font-semibold text-strong motion-safe:animate-[conv-in_200ms_ease-out]"
			id="{id}-note"
		>
			{m.convCompareBad()}
		</p>
	{:else if filled && readable}
		<div class="mt-4 motion-safe:animate-[conv-in_200ms_ease-out]" role="status">
			{@render children?.()}
		</div>
	{/if}
</div>

<style>
	@keyframes -global-conv-in {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
</style>
