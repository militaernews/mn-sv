<script lang="ts">
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconCircleCheck from '~icons/lucide/circle-check';
	import IconDatabase from '~icons/lucide/database';
	import IconImages from '~icons/lucide/images';
	import IconScanSearch from '~icons/lucide/scan-search';
	import IconTriangleAlert from '~icons/lucide/triangle-alert';
	import SeoHead from '#lib/SeoHead.svelte';
	import AdminCard from '#lib/admin/AdminCard.svelte';
	import MeterList from '#lib/admin/MeterList.svelte';
	import PageHead from '#lib/admin/PageHead.svelte';
	import SearchTest from '#lib/admin/SearchTest.svelte';
	import Stat from '#lib/admin/Stat.svelte';
	import { bySize, coverage } from '#lib/admin/viz.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import { collectionName } from '#lib/viz/names.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const stored = $derived(data.stored.ok ? bySize(data.stored.data, ({ count }) => count) : null);
	const cover = $derived(data.indexed.ok ? coverage(stored, data.indexed.data) : null);
	const largest = $derived(stored?.at(0));
</script>

<SeoHead title={m.adminVizTitle()} description={m.adminVizText()} path="/admin/viz" />

<PageHead title={m.adminVizTitle()} text={m.adminVizText()} at={data.checkedAt} />

{#if cover}
	{const fine = $derived(cover.state === 'complete')}
	{#if cover.state !== 'unknown'}
		<p class="admin-notice verdict" data-tone={fine ? 'ok' : 'warn'}>
			{#if fine}
				<IconCircleCheck class="mt-0.5 size-4 shrink-0 text-[var(--tone)]" aria-hidden="true" />
			{:else}
				<IconTriangleAlert class="mt-0.5 size-4 shrink-0 text-[var(--tone)]" aria-hidden="true" />
			{/if}
			<span class="min-w-0">
				{#if cover.state === 'gap'}
					{m.adminVizGap({ count: full(cover.missing, localeState.value) })}
				{:else if cover.state === 'silent'}
					{m.adminVizEmpty()}
				{:else}
					{m.adminVizComplete()}
				{/if}
				{#if !fine}
					<a class="admin-link service" href="/admin/health#services">
						{m.adminHealthServices()}
						<IconArrowRight class="size-3.5" aria-hidden="true" />
					</a>
				{/if}
			</span>
		</p>
	{/if}
	<div class="figures">
		<Stat
			label={m.adminVizFound()}
			value={cover.state === 'silent' ? null : cover.found}
			hint={m.adminVizFoundHint()}
		/>
		{#if largest}
			<Stat label={m.adminVizLargest()} value={largest.count} hint={collectionName(largest.name)} />
		{/if}
	</div>
{/if}

<div class="mt-4 grid items-start gap-4 md:grid-cols-2">
	<AdminCard
		title={m.adminVizStored()}
		description={m.adminVizStoredText()}
		icon={IconImages}
		section={data.stored}
	>
		{#snippet children()}
			{#if stored?.length}
				<MeterList
					items={stored.map(({ name, count }) => ({
						key: name,
						label: collectionName(name),
						value: count,
						href: `/viz?in=${encodeURIComponent(name)}`
					}))}
				/>
			{:else}
				<p class="admin-empty">{m.adminVizNothing()}</p>
			{/if}
		{/snippet}
	</AdminCard>
	<AdminCard
		title={m.adminVizIndex()}
		description={m.adminVizIndexText()}
		icon={IconDatabase}
		section={data.indexed}
	>
		{#snippet children(indexed)}
			{#if indexed.length}
				<MeterList
					items={bySize(indexed, ({ points }) => points).map(({ name, points }) => ({
						key: name,
						label: name,
						value: points
					}))}
					mono
				/>
			{:else}
				<p class="admin-empty">{m.adminVizNothing()}</p>
			{/if}
		{/snippet}
	</AdminCard>
</div>

<AdminCard
	title={m.adminVizTest()}
	description={m.adminVizTestText()}
	icon={IconScanSearch}
	class="mt-4"
>
	{#snippet children()}
		<SearchTest />
	{/snippet}
</AdminCard>

<style>
	.verdict {
		margin-block: 0 0.75rem;
	}
	.service {
		margin-left: 0.375rem;
	}
	.figures {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
		gap: 0.75rem;
	}
</style>
