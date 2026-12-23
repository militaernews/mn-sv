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
		<span class="font-semibold text-[var(--ink)]">{label}</span>
		{#if state}<span class="text-xs font-bold text-[var(--tone-ink)]">{state}</span>{/if}
		<strong class="ml-auto font-bold text-[var(--strong)] tabular-nums">
			{percent === null ? '—' : `${Math.round(percent)} %`}
		</strong>
	</div>
	<div class="admin-meter mt-1.5" aria-hidden="true">
		<span style:width="{Math.min(100, percent ?? 0)}%"></span>
		<i style:left="{warn}%"></i>
		<i style:left="{bad}%"></i>
	</div>
	{#if detail}<p class="mt-1 text-xs text-[var(--muted)]">{detail}</p>{/if}
</div>

<style>
	i {
		position: absolute;
		top: 0;
		width: 2px;
		height: 100%;
		background: var(--card);
	}
</style>
