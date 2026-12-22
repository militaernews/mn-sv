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

<section aria-labelledby="credit-title">
	<h2 id="credit-title">{m.licensesCredit()}</h2>
	<p class="help">{m.licensesCreditHelp()}</p>
	<FilterChips options={BASES} bind:value={base} label={m.geoBase()} />
	<fieldset>
		<legend>{m.licensesAlsoOn()}</legend>
		{#each EXTRAS as extra (extra.id)}
			<label><input type="checkbox" value={extra.id} bind:group={on} />{extra.label}</label>
		{/each}
	</fieldset>
	<div class="result">
		<output>{line}</output>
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

<style>
	section {
		container-type: inline-size;
		margin-top: 1.5rem;
		padding: 1.125rem;
		border: 1px solid var(--line);
		border-radius: 1.375rem;
		background: var(--card);
	}
	h2 {
		font-size: 1.125rem;
		font-weight: 800;
		color: var(--strong);
	}
	.help {
		margin: 0.25rem 0 1rem;
		line-height: 1.5;
		color: var(--muted);
	}
	fieldset {
		display: flex;
		flex-wrap: wrap;
		margin-top: 0.75rem;
	}
	legend {
		font-size: 0.875rem;
		color: var(--muted);
	}
	label {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.75rem;
		margin-right: 1.25rem;
		font-size: 0.9375rem;
		font-weight: 600;
		color: var(--strong);
		cursor: pointer;
	}
	input {
		width: 1.25rem;
		height: 1.25rem;
		flex: none;
		accent-color: var(--accent);
	}
	.result {
		display: grid;
		gap: 0.75rem;
		align-items: center;
		margin-top: 0.75rem;
		padding: 0.75rem;
		border-radius: 1rem;
		background: var(--code);
	}
	output {
		padding-inline: 0.25rem;
		line-height: 1.5;
		color: var(--ink);
		overflow-wrap: anywhere;
	}
	@container (min-width: 36rem) {
		.result {
			grid-template-columns: minmax(0, 1fr) auto;
		}
	}
</style>
