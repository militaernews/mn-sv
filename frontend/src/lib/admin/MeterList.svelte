<script lang="ts" module>
	export interface MeterItem {
		key: string;
		label: string;
		/** The code behind the name, for looking it up. */
		code?: string;
		value: number;
		/** The value in words, when a plain number is not enough. */
		text?: string;
		/** A quieter second value, e.g. the share. */
		note?: string;
		/** A few words beside the name. */
		hint?: string;
		href?: string;
	}
</script>

<script lang="ts">
	/** Parts of a whole, largest first, as bars that can be compared at a glance. */
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';

	let {
		items,
		show = 8,
		mono = false
	}: {
		items: MeterItem[];
		/** How many rows are there from the start; a button shows the rest. */
		show?: number;
		/** The labels are names from a system, not words. */
		mono?: boolean;
	} = $props();

	const most = $derived(Math.max(1, ...items.map(({ value }) => value)));
	let all = $state(false);
	const shown = $derived(all ? items : items.slice(0, show));
</script>

<ul class="meters">
	{#each shown as item (item.key)}
		<li>
			<div class="flex items-baseline gap-2">
				{#if item.href}
					<a class={['name', mono && 'font-mono text-xs']} href={item.href}>{item.label}</a>
				{:else}
					<span class={['name', mono && 'font-mono text-xs']}>{item.label}</span>
				{/if}
				{#if item.hint}
					<span class="shrink-0 text-xs text-[var(--muted)]">{item.hint}</span>
				{/if}
				{#if item.code && item.code !== item.label}
					<code class="truncate text-[0.7rem] text-[var(--muted)]">{item.code}</code>
				{/if}
				<span
					class="ml-auto shrink-0 text-right text-sm font-bold text-[var(--strong)] tabular-nums"
				>
					{item.text ?? full(item.value, localeState.value)}
				</span>
				{#if item.note}
					<span
						class="min-w-10 shrink-0 text-right text-xs whitespace-nowrap text-[var(--muted)] tabular-nums"
					>
						{item.note}
					</span>
				{/if}
			</div>
			<div class="track">
				<!-- Nothing has no bar; the least that is there still shows. -->
				{#if item.value > 0}<span style:width="{(item.value / most) * 100}%"></span>{/if}
			</div>
		</li>
	{/each}
</ul>
{#if items.length > show}
	<button type="button" class="admin-button-quiet mt-3" onclick={() => (all = !all)}>
		{all ? m.showLess() : m.intelShowAll({ count: items.length })}
	</button>
{/if}

<style>
	.meters {
		display: grid;
		gap: 0.7rem;
	}
	.name {
		min-width: 0;
		font-size: 0.875rem;
		font-weight: 600;
		overflow-wrap: anywhere;
		color: var(--ink);
	}
	li {
		position: relative;
	}
	a.name {
		color: var(--accent);
	}
	/* The whole row opens the link: 44 px for a finger. */
	a.name::after {
		content: '';
		position: absolute;
		inset: -0.35rem -0.25rem;
		border-radius: 0.5rem;
	}
	a.name:focus-visible {
		outline: none;
	}
	a.name:focus-visible::after {
		outline: 2px solid var(--accent);
	}
	li:has(a.name:hover) .track > span {
		filter: brightness(1.12);
	}
	a.name:hover {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.track {
		height: 0.5rem;
		margin-top: 0.3rem;
	}
	.track > span {
		display: block;
		min-width: 2px;
		height: 100%;
		/* The base is square, the end that carries the value is round. */
		border-radius: 0 4px 4px 0;
		background: var(--accent);
		transition: width 220ms ease;
	}
	@media (prefers-reduced-motion: reduce) {
		.track > span {
			transition: none;
		}
	}
</style>
