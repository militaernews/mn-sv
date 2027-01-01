<script lang="ts">
	/** The sources of a map from Geo in one line, worded as Geo writes them on its pictures. */
	import IconCheck from '~icons/lucide/check';
	import IconCopy from '~icons/lucide/copy';
	import FilterChips from '#lib/FilterChips.svelte';
	import { creditFor, type BaseId } from '#lib/geo/bases.js';
	import type { PointData } from '#lib/geo/measure.js';
	import { m } from '#lib/paraglide/messages.js';
	import { PRIMARY } from '#lib/profile/buttons.js';
	import { copyText } from '#lib/toast.svelte.js';

	const BASES: { id: BaseId; label: string }[] = [
		{ id: 'dark', label: m.geoBaseDark() },
		{ id: 'streets', label: m.geoBaseStreets() },
		{ id: 'satellite', label: m.geoBaseSatellite() },
		{ id: 'topo', label: m.geoBaseTopo() }
	];
	const EXTRAS = [
		{ id: 'three', label: m.geoRelief() },
		{ id: 'day', label: m.geoDay() },
		{ id: 'heat', label: m.geoHeat() },
		{ id: 'aircraft', label: m.geoAircraft() },
		{ id: 'sea', label: m.geoSea() }
	] as const;

	let base = $state<BaseId>('dark');
	let on = $state<(typeof EXTRAS)[number]['id'][]>([]);
	/** The line only asks whether a layer is there, not what is in it. */
	const some: PointData = { type: 'FeatureCollection', features: [] };
	const line = $derived(
		creditFor(base, {
			three: on.includes('three'),
			day: on.includes('day') ? 'any' : null,
			heat: on.includes('heat') ? some : null,
			aircraft: on.includes('aircraft') ? some : null,
			sea: on.includes('sea')
		})
	);
	/** The line that is in the clipboard, until another one is chosen. */
	let copied = $state('');
</script>

<section
	aria-labelledby="credit-title"
	class="@container mt-6 rounded-[1.375rem] border border-line bg-card p-[1.125rem]"
>
	<h2 id="credit-title" class="text-[1.125rem] font-extrabold text-strong">{m.licensesCredit()}</h2>
	<p class="mt-1 mb-4 leading-[1.5] text-muted">{m.licensesCreditHelp()}</p>
	<FilterChips options={BASES} bind:value={base} label={m.geoBase()} />
	<fieldset class="mt-3 flex flex-wrap">
		<legend class="text-sm text-muted">{m.licensesAlsoOn()}</legend>
		{#each EXTRAS as extra (extra.id)}
			<label
				class="mr-5 inline-flex min-h-11 cursor-pointer items-center gap-2 text-[0.9375rem] font-semibold text-strong"
				><input
					class="size-5 flex-none [accent-color:var(--accent)]"
					type="checkbox"
					value={extra.id}
					bind:group={on}
				/>{extra.label}</label
			>
		{/each}
	</fieldset>
	<div
		class="mt-3 grid items-center gap-3 rounded-2xl bg-code p-3 @min-[36rem]:grid-cols-[minmax(0,1fr)_auto]"
	>
		<output class="px-1 leading-[1.5] text-ink [overflow-wrap:anywhere]">{line}</output>
		<button
			type="button"
			class={PRIMARY}
			onclick={async () => {
				const text = line;
				if (await copyText(text, m.licensesLineCopied(), m.toastCopyFailed())) copied = text;
			}}
		>
			{#if copied === line}
				<IconCheck class="size-4" aria-hidden="true" />
			{:else}
				<IconCopy class="size-4" aria-hidden="true" />
			{/if}
			{m.licensesCopyLine()}
		</button>
	</div>
</section>
