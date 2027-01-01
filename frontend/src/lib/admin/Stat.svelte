<script lang="ts">
	/** One figure with its name. Where a figure of the period before is known, it says how
	 *  much changed; more is not better or worse here, so the change has no colour. */
	import IconArrowDown from '~icons/lucide/arrow-down-right';
	import IconArrowUp from '~icons/lucide/arrow-up-right';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';

	let {
		label,
		value,
		hint,
		change,
		href
	}: {
		label: string;
		value: string | number | null;
		hint?: string;
		/** Percent more or less than in the period before; null when that is not known. */
		change?: number | null;
		/** Where the figure comes from. */
		href?: string;
	} = $props();

	const locale = $derived(localeState.value);
	const shown = $derived(typeof value === 'number' ? full(value, locale) : (value ?? '—'));
</script>

<svelte:element
	this={href ? 'a' : 'div'}
	{href}
	class={[
		'relative block min-w-0 rounded-[0.875rem] bg-[color-mix(in_oklab,var(--bg-2)_65%,var(--card))] px-3.5 py-3',
		href &&
			'transition-[background-color,transform] duration-150 ease-[ease] hover:bg-accent-soft active:scale-[0.985]'
	]}
>
	<span class="block text-xs font-semibold text-pretty text-muted">{label}</span>
	<strong class="mt-1 block text-2xl leading-tight font-extrabold break-words text-strong">
		{shown}
	</strong>
	{#if change != null}
		<span class="mt-0.5 flex items-center gap-1 text-xs font-semibold text-ink">
			{#if change !== 0}
				{const Icon = $derived(change > 0 ? IconArrowUp : IconArrowDown)}
				<Icon class="size-3.5 shrink-0" aria-hidden="true" />
			{/if}
			<span>
				{change > 0 ? '+' : change < 0 ? '−' : '±'}{full(Math.abs(change), locale)} %
				<span class="sr-only">{m.adminComparedBefore()}</span>
			</span>
		</span>
	{/if}
	{#if hint}<span class="mt-0.5 block text-xs text-pretty text-muted">{hint}</span>{/if}
</svelte:element>
