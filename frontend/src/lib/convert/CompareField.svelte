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

<div class="compare">
	<label for={id}>{label}</label>
	<div class="line">
		<span class="box">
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
			/>
			{#if filled}
				<button
					type="button"
					class="clear"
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
			<button type="button" class="exchange" onclick={onswap}>
				<IconSwap class="size-4" aria-hidden="true" />
				{m.convSwap()}
			</button>
		{/if}
	</div>
	{#if wrong}
		<p class="wrong" id="{id}-note">{m.convCompareBad()}</p>
	{:else if filled && readable}
		<div class="result" role="status">{@render children?.()}</div>
	{/if}
</div>

<style>
	.compare {
		border-top: 1px solid var(--line);
		padding-top: 1.25rem;
	}
	label {
		font-size: 0.95rem;
		font-weight: 700;
		color: var(--strong);
	}
	.line {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.5rem;
	}
	.box {
		position: relative;
		min-width: 0;
		flex: 1 1 14rem;
	}
	input {
		width: 100%;
		min-height: 2.875rem;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		background: var(--bg-2);
		padding-inline: 0.9rem 2.9rem;
		font-size: 1rem;
		color: var(--strong);
		outline: none;
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease;
	}
	input:focus {
		border-color: var(--accent);
		box-shadow: 0 0 0 4px var(--ring);
	}
	input[aria-invalid] {
		border-color: var(--color-error);
	}
	.clear {
		position: absolute;
		inset-block: 0;
		right: 0;
		display: grid;
		width: 2.75rem;
		place-items: center;
		color: var(--muted);
	}
	.clear:hover {
		color: var(--strong);
	}
	.exchange {
		display: inline-flex;
		min-height: 2.875rem;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding-inline: 1rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	.exchange:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.exchange :global(svg) {
		transition: transform 260ms cubic-bezier(0.2, 1.4, 0.3, 1);
	}
	.exchange:active :global(svg) {
		transform: rotate(180deg);
	}
	.wrong {
		margin-top: 0.5rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--strong);
	}
	.result {
		margin-top: 1rem;
	}
	@media (prefers-reduced-motion: no-preference) {
		.result,
		.wrong {
			animation: in 200ms ease-out;
		}
	}
	@keyframes in {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		input,
		.exchange :global(svg) {
			transition: none;
		}
	}
</style>
