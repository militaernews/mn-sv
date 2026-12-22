<script lang="ts" generics="T extends string">
	/** A row of choices where one is on. It stays on one line and scrolls sideways where the
	 *  screen is narrow; the edge fades out as long as there is more. */
	import type { NavIcon } from './sitePages.js';

	interface Chip<Id extends string = string> {
		id: Id;
		label: string;
		count?: number;
		icon?: NavIcon;
	}

	let {
		options,
		value = $bindable(),
		label,
		small = false,
		onpick
	}: {
		options: readonly Chip<T>[];
		value: T;
		/** What is being chosen, for screen readers. */
		label: string;
		/** Quieter chips, for a second row below the main one. */
		small?: boolean;
		onpick?: (id: T) => void;
	} = $props();

	let row = $state<HTMLElement>();

	/** Centres a choice by moving the row only, never the page. */
	function centre(button: HTMLElement | null, behavior: ScrollBehavior = 'auto') {
		if (!row || !button) return;
		const left = button.offsetLeft - (row.clientWidth - button.offsetWidth) / 2;
		row.scrollTo({ left, behavior });
	}

	function pick(id: T, button: HTMLElement) {
		value = id;
		centre(button);
		onpick?.(id);
	}

	/** Which ends have more to scroll to. */
	let before = $state(false);
	let after = $state(false);
	function measure() {
		if (!row) return;
		before = row.scrollLeft > 4;
		after = row.scrollLeft + row.clientWidth < row.scrollWidth - 4;
	}
	$effect(() => {
		if (!row) return;
		void options;
		// A shared link can open with a choice that is out of sight.
		centre(row.querySelector<HTMLElement>('[aria-pressed="true"]'), 'instant');
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(row);
		return () => observer.disconnect();
	});
	$effect(() => {
		// A choice made elsewhere on the page has to come into view as well.
		void value;
		centre(row?.querySelector<HTMLElement>('[aria-pressed="true"]') ?? null);
	});
</script>

<div
	bind:this={row}
	class={['chips', small && 'is-small', before && 'has-before', after && 'has-after']}
	role="group"
	aria-label={label}
	onscroll={measure}
>
	{#each options as option (option.id)}
		{const Icon = $derived(option.icon)}
		<button
			type="button"
			aria-pressed={value === option.id}
			onclick={(event) => pick(option.id, event.currentTarget)}
		>
			{#if Icon}<Icon class="size-4" aria-hidden="true" />{/if}
			{option.label}
			{#if option.count !== undefined}
				{#key option.count}<span class="count">{option.count}</span>{/key}
			{/if}
		</button>
	{/each}
</div>

<style>
	.chips {
		--from: 0rem;
		--to: 0rem;
		position: relative;
		display: flex;
		min-width: 0;
		gap: 0.5rem;
		overflow-x: auto;
		/* Room for focus rings, which the scroll box would cut off. */
		margin: -0.35rem;
		padding: 0.35rem;
		scrollbar-width: none;
		mask-image: linear-gradient(
			to right,
			transparent,
			#000 var(--from),
			#000 calc(100% - var(--to)),
			transparent
		);
	}
	.has-before {
		--from: 2rem;
	}
	.has-after {
		--to: 2rem;
	}
	button {
		display: inline-flex;
		min-height: 2.75rem;
		flex: none;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0 1rem;
		font-size: 0.875rem;
		font-weight: 700;
		white-space: nowrap;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			background-color 150ms ease,
			color 150ms ease,
			transform 150ms ease;
	}
	button:hover {
		border-color: var(--accent);
	}
	button:active {
		transform: scale(0.96);
	}
	button[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
	.count {
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 14%, transparent);
		padding: 0 0.45rem;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
	}
	.is-small {
		gap: 0.35rem;
	}
	.is-small button {
		position: relative;
		min-height: 2.25rem;
		padding-inline: 0.8rem;
		font-size: 0.8rem;
	}
	.is-small button::after {
		content: '';
		position: absolute;
		inset: -0.25rem 0;
	}
	.is-small button[aria-pressed='true'] {
		background: var(--accent-soft);
		color: var(--accent);
	}
	@media (prefers-reduced-motion: no-preference) {
		.chips {
			scroll-behavior: smooth;
		}
		.count {
			animation: count-in 240ms ease-out;
		}
	}
	@keyframes count-in {
		from {
			opacity: 0;
			transform: translateY(-4px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		button {
			transition: none;
		}
		button:active {
			transform: none;
		}
	}
</style>
