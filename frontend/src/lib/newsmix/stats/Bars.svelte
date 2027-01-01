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

<ol class="mt-[0.6rem] -mx-2">
	{#each shown as row, index (row.id)}
		<li
			animate:flip={{ duration: prefersReducedMotion.current ? 0 : 260 }}
			class="flex items-center gap-1"
		>
			<svelte:element
				this={row.href ? 'a' : 'div'}
				class={[
					'relative flex min-h-[2.9rem] min-w-0 flex-1 items-center gap-[0.6rem] rounded-[0.7rem] px-2 pt-[0.35rem] pb-3 text-[0.925rem] text-ink transition-[background-color] duration-150 ease-[ease] motion-reduce:transition-none',
					row.href &&
						'hover:bg-[color-mix(in_srgb,var(--accent)_8%,transparent)] active:bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent'
				]}
				href={row.href}
				title={row.title}
			>
				{#if places}<span
						class="w-[1.4rem] flex-none text-[0.8rem] font-bold tabular-nums text-muted"
						aria-hidden="true">{index + 1}</span
					>{/if}
				{#if row.icon}
					{const Icon = $derived(row.icon)}
					<Icon class="size-4 shrink-0 text-muted" aria-hidden="true" />
				{:else if row.flag}<span aria-hidden="true">{row.flag}</span>{/if}
				<span
					class="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-[0.6rem] leading-[1.3] text-strong [font-weight:650]"
				>
					<span class="truncate">{row.label}</span>
					{#if row.note}<span class="truncate text-[0.8rem] font-normal text-muted">{row.note}</span
						>{/if}
				</span>
				{#if row.weeks?.length}
					<span
						class="inline-flex h-[1.3rem] w-[2.4rem] flex-none items-end gap-[2px]"
						title={m.intelPerWeek()}
						aria-hidden="true"
					>
						{#each row.weeks as week, i (i)}
							<i
								class="flex-1 rounded-t-[2px] bg-[color-mix(in_oklab,var(--nm-c1)_38%,var(--card))] last:bg-[var(--nm-c1)]"
								style:height="{Math.max(8, (week / mostWeek(row.weeks)) * 100)}%"
							></i>
						{/each}
					</span>
				{/if}
				<span class="flex-none font-bold tabular-nums text-strong"
					>{row.text ?? (row.value === null ? '–' : full(row.value, locale))}</span
				>
				<span
					class={[
						"absolute inset-x-2 bottom-[0.35rem] h-1 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--muted)_14%,transparent)] after:absolute after:inset-0 after:rounded-[inherit] after:bg-[var(--nm-c1)] after:content-[''] after:[transform:scaleX(var(--share))] after:origin-left after:transition-transform after:duration-300 after:ease-[cubic-bezier(0.2,0.8,0.3,1)] motion-reduce:after:transition-none motion-safe:after:animate-[nm-bars-grow_480ms_cubic-bezier(0.2,0.8,0.3,1)_backwards] motion-safe:after:[animation-delay:var(--turn)]",
						signed && (row.value ?? 0) < 0
							? 'after:left-0 after:right-1/2 after:bg-[var(--nm-c2)] after:origin-right'
							: signed && 'after:left-1/2'
					]}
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
		class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5 mt-3"
		aria-expanded={all}
		onclick={() => (all = !all)}
	>
		{all ? m.statsShowFewer() : m.statsShowAll({ count: full(rows.length, locale) })}
	</button>
{/if}

<style>
	@keyframes -global-nm-bars-grow {
		from {
			transform: scaleX(0);
		}
	}
</style>
