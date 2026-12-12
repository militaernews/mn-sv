<script lang="ts">
	import IconDatabase from '~icons/lucide/database';
	import SeoHead from '#lib/SeoHead.svelte';
	import AdminCard from '#lib/admin/AdminCard.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const total = $derived(
		data.collections.ok ? data.collections.data.reduce((sum, row) => sum + row.points, 0) : 0
	);
	const format = (value: number) => new Intl.NumberFormat().format(value);
</script>

<SeoHead title={m.adminVizTitle()} description={m.adminVizText()} path="/admin/viz" />

<AdminCard
	title={m.adminVizTitle()}
	icon={IconDatabase}
	description={m.adminVizText()}
	section={data.collections}
>
	{#snippet children(collections)}
		{#if collections.length}
			<ul class="mt-3 divide-y divide-base-300/40">
				{#each collections as row (row.name)}
					<li class="flex items-center justify-between gap-3 py-2 text-sm">
						<span class="font-mono font-semibold">{row.name}</span>
						<span class="tabular-nums">{format(row.points)}</span>
					</li>
				{/each}
			</ul>
			<p class="mt-2 text-xs text-base-content/60">{m.adminVizTotal({ count: format(total) })}</p>
		{:else}
			<p class="mt-3 text-sm text-base-content/60">{m.adminVizEmpty()}</p>
		{/if}
	{/snippet}
</AdminCard>
