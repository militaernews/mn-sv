<script lang="ts">
	let {
		label,
		value,
		hint,
		tone
	}: {
		label: string;
		value: string | number | null;
		hint?: string;
		tone?: 'ok' | 'warn' | 'bad';
	} = $props();
</script>

<div class="admin-stat" data-tone={tone}>
	<span class="text-xs font-semibold text-[var(--muted)]">{label}</span>
	<strong class="mt-1 block font-mono text-2xl font-bold text-[var(--strong)]">
		{value ?? '—'}
	</strong>
	{#if hint}<span class="mt-0.5 block text-xs text-[var(--muted)]">{hint}</span>{/if}
</div>
