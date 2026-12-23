<script lang="ts" module>
	import type { NavIcon } from '#lib/sitePages.js';

	export interface Bar {
		id: string | number;
		label: string;
		/** Draws the bar; null for something without a figure. */
		value: number | null;
		/** The figure as it is read; the plain number without it. */
		text?: string;
		href?: string;
		/** What the link does, where the name alone does not say it. */
		title?: string;
		flag?: string | null;
		icon?: NavIcon;
		note?: string | null;
		/** Posts per week, oldest first. */
		weeks?: number[];
	}
</script>

<script lang="ts">
	/** A ranking as horizontal bars. Every row leads to what it names. A new order moves the
	 *  rows, so it can be followed with the eye. */
	import { flip } from 'svelte/animate';
	import { prefersReducedMotion } from 'svelte/motion';
	import type { Snippet } from 'svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { full } from '../format.js';

	interface Props {
		rows: Bar[];
		/** How many rows to show before "Show all". */
		first?: number;
		/** Numbers in front of the rows. */
		places?: boolean;
		/** The bars grow from the middle: to the right for more, to the left for less. */
		signed?: boolean;
		/** A button or link at the end of a row. */
		end?: Snippet<[Bar]>;
	}
	let { rows, first = 10, places = false, signed = false, end }: Props = $props();

	const locale = $derived(localeState.value);
	let all = $state(false);
	const shown = $derived(all ? rows : rows.slice(0, first));
	const most = $derived(Math.max(1e-9, ...rows.map((row) => Math.abs(row.value ?? 0))));
	const share = (value: number | null) =>
		value ? Math.max(0.006, Math.min(1, Math.abs(value) / most)) : 0;
	const mostWeek = (weeks: number[]) => Math.max(1, ...weeks);
</script>

<ol class={{ signed }}>
	{#each shown as row, index (row.id)}
		<li animate:flip={{ duration: prefersReducedMotion.current ? 0 : 260 }}>
			<svelte:element this={row.href ? 'a' : 'div'} class="row" href={row.href} title={row.title}>
				{#if places}<span class="place" aria-hidden="true">{index + 1}</span>{/if}
				{#if row.icon}
					{const Icon = $derived(row.icon)}
					<Icon class="size-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
				{:else if row.flag}<span aria-hidden="true">{row.flag}</span>{/if}
				<span class="name">
					<span class="truncate">{row.label}</span>
					{#if row.note}<span class="note truncate">{row.note}</span>{/if}
				</span>
				{#if row.weeks?.length}
					<span class="weeks" title={m.intelPerWeek()} aria-hidden="true">
						{#each row.weeks as week, i (i)}
							<i style:height="{Math.max(8, (week / mostWeek(row.weeks)) * 100)}%"></i>
						{/each}
					</span>
				{/if}
				<span class="value">{row.text ?? (row.value === null ? '–' : full(row.value, locale))}</span
				>
				<span
					class={['bar', signed && (row.value ?? 0) < 0 && 'less']}
					style:--share={share(row.value)}
					style:--turn="{Math.min(index, 12) * 25}ms"
					aria-hidden="true"
				></span>
			</svelte:element>
			{@render end?.(row)}
		</li>
	{/each}
</ol>
{#if rows.length > first}
	<button
		type="button"
		class="nm-pill is-small mt-3"
		aria-expanded={all}
		onclick={() => (all = !all)}
	>
		{all ? m.statsShowFewer() : m.statsShowAll({ count: full(rows.length, locale) })}
	</button>
{/if}

<style>
	ol {
		margin: 0.6rem -0.5rem 0;
	}
	li {
		display: flex;
		align-items: center;
		gap: 0.25rem;
	}
	.row {
		position: relative;
		display: flex;
		min-width: 0;
		min-height: 2.9rem;
		flex: 1;
		align-items: center;
		gap: 0.6rem;
		border-radius: 0.7rem;
		padding: 0.35rem 0.5rem 0.75rem;
		font-size: 0.925rem;
		color: var(--ink);
		transition: background-color 150ms ease;
	}
	a.row:hover {
		background: color-mix(in srgb, var(--accent) 8%, transparent);
	}
	a.row:active {
		background: color-mix(in srgb, var(--accent) 14%, transparent);
	}
	a.row:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	.place {
		width: 1.4rem;
		flex: none;
		font-size: 0.8rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.name {
		display: flex;
		min-width: 0;
		flex: 1;
		flex-wrap: wrap;
		align-items: baseline;
		column-gap: 0.6rem;
		font-weight: 650;
		line-height: 1.3;
		color: var(--strong);
	}
	.note {
		font-size: 0.8rem;
		font-weight: 400;
		color: var(--muted);
	}
	.value {
		flex: none;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.bar {
		position: absolute;
		inset: auto 0.5rem 0.35rem;
		height: 4px;
		overflow: hidden;
		border-radius: 999px;
		background: color-mix(in srgb, var(--muted) 14%, transparent);
	}
	.bar::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
		background: var(--nm-c1);
		transform: scaleX(var(--share));
		transform-origin: left;
		transition: transform 300ms cubic-bezier(0.2, 0.8, 0.3, 1);
	}
	/* More and less than usual start in the middle. */
	.signed .bar::after {
		left: 50%;
	}
	.signed .bar.less::after {
		right: 50%;
		left: 0;
		background: var(--nm-c2);
		transform-origin: right;
	}
	.weeks {
		display: inline-flex;
		width: 2.4rem;
		height: 1.3rem;
		flex: none;
		align-items: flex-end;
		gap: 2px;
	}
	.weeks i {
		flex: 1;
		border-radius: 2px 2px 0 0;
		background: color-mix(in oklab, var(--nm-c1) 38%, var(--card));
	}
	.weeks i:last-child {
		background: var(--nm-c1);
	}
	@media (prefers-reduced-motion: no-preference) {
		.bar::after {
			animation: grow 480ms cubic-bezier(0.2, 0.8, 0.3, 1) backwards;
			animation-delay: var(--turn);
		}
	}
	@keyframes grow {
		from {
			transform: scaleX(0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.row,
		.bar::after {
			transition: none;
		}
	}
</style>
