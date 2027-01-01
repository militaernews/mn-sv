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

<ul class="grid gap-[0.7rem]">
	{#each shown as item (item.key)}
		<li class="group relative">
			<div class="flex items-baseline gap-2">
				{#if item.href}
					<a
						class={[
							"relative min-w-0 font-semibold text-accent [overflow-wrap:anywhere] after:absolute after:inset-x-[-0.25rem] after:inset-y-[-0.35rem] after:rounded-lg after:content-[''] hover:underline hover:underline-offset-[3px] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-accent",
							mono ? 'font-mono text-xs' : 'text-sm'
						]}
						href={item.href}>{item.label}</a
					>
				{:else}
					<span
						class={[
							'min-w-0 font-semibold text-ink [overflow-wrap:anywhere]',
							mono ? 'font-mono text-xs' : 'text-sm'
						]}>{item.label}</span
					>
				{/if}
				{#if item.hint}
					<span class="shrink-0 text-xs text-muted">{item.hint}</span>
				{/if}
				{#if item.code && item.code !== item.label}
					<code class="truncate text-[0.7rem] text-muted">{item.code}</code>
				{/if}
				<span class="ml-auto shrink-0 text-right text-sm font-bold text-strong tabular-nums">
					{item.text ?? full(item.value, localeState.value)}
				</span>
				{#if item.note}
					<span
						class="min-w-10 shrink-0 text-right text-xs whitespace-nowrap text-muted tabular-nums"
					>
						{item.note}
					</span>
				{/if}
			</div>
			<div class="mt-[0.3rem] h-2">
				<!-- Nothing has no bar; the least that is there still shows. -->
				{#if item.value > 0}<span
						class="block h-full min-w-[2px] rounded-r-[4px] bg-accent transition-[width] duration-[220ms] ease-[ease] motion-reduce:transition-none group-has-[a:hover]:brightness-[1.12]"
						style:width="{(item.value / most) * 100}%"
					></span>{/if}
			</div>
		</li>
	{/each}
</ul>
{#if items.length > show}
	<button
		type="button"
		class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 mt-3"
		onclick={() => (all = !all)}
	>
		{all ? m.showLess() : m.intelShowAll({ count: items.length })}
	</button>
{/if}
