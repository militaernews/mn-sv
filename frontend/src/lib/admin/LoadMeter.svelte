<script lang="ts">
	/** How full something is, with the points where it becomes a warning and a problem. */
	import { m } from '#lib/paraglide/messages.js';
	import { LOAD_BAD, LOAD_WARN } from './attention.js';

	let {
		label,
		percent,
		detail,
		warn = LOAD_WARN,
		bad = LOAD_BAD
	}: {
		label: string;
		/** 0 to 100; null when it was not measured. */
		percent: number | null;
		/** What the share means, e.g. how much is left. */
		detail?: string;
		/** From these shares on it is a warning, or a problem. */
		warn?: number;
		bad?: number;
	} = $props();

	const tone = $derived(
		percent === null ? undefined : percent >= bad ? 'bad' : percent >= warn ? 'warn' : 'ok'
	);
	const state = $derived(
		tone === 'bad' ? m.adminLoadBad() : tone === 'warn' ? m.adminLoadWarn() : ''
	);
</script>

<div data-tone={tone}>
	<div class="flex flex-wrap items-baseline gap-x-2 text-sm">
		<span class="font-semibold text-ink">{label}</span>
		{#if state}<span class="text-xs font-bold text-[var(--tone-ink)]">{state}</span>{/if}
		<strong class="ml-auto font-bold text-strong tabular-nums">
			{percent === null ? '—' : `${Math.round(percent)} %`}
		</strong>
	</div>
	<div
		class="relative mt-1.5 h-2 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--tone,var(--accent))_16%,var(--card))]"
		aria-hidden="true"
	>
		<span
			class="block h-full rounded-[inherit] bg-[var(--tone,var(--accent))] transition-[width] duration-200 ease-[ease] motion-reduce:transition-none"
			style:width="{Math.min(100, percent ?? 0)}%"
		></span>
		<i class="absolute top-0 h-full w-0.5 bg-card" style:left="{warn}%"></i>
		<i class="absolute top-0 h-full w-0.5 bg-card" style:left="{bad}%"></i>
	</div>
	{#if detail}<p class="mt-1 text-xs text-muted">{detail}</p>{/if}
</div>
