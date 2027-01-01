<script lang="ts">
	/** All chart types, each drawn with the reader's own figures. */
	import { m } from '#lib/paraglide/messages.js';
	import IconSparkles from '~icons/lucide/sparkles';
	import ChartMini from './ChartMini.svelte';
	import { CHART_TYPES, hasData, recommend, type ChartDoc, type ChartType } from './model.js';
	import { TYPES } from './wording.js';

	let { doc, onpick }: { doc: ChartDoc; onpick: (type: ChartType) => void } = $props();

	const filled = $derived(hasData(doc));
	const best = $derived(filled ? recommend(doc.table)[0] : null);
</script>

<fieldset class="min-w-0">
	<legend class="mb-[0.85rem] text-sm text-muted">{m.chTypeText()}</legend>
	<div class="types grid grid-cols-[repeat(auto-fill,minmax(clamp(7rem,40%,9.5rem),1fr))] gap-3">
		{#each CHART_TYPES as type (type)}
			{const kind = $derived(TYPES[type])}
			<label
				class={[
					'type relative grid cursor-pointer content-start rounded-[0.9rem] border bg-card px-[0.4rem] pt-[0.4rem] pb-[0.6rem] transition-[border-color,box-shadow,transform,translate,scale] duration-150 hover:border-accent active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 has-[input:focus-visible]:outline-[3px] has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-accent',
					doc.type === type ? 'is-on border-accent shadow-[0_0_0_1px_var(--accent)]' : 'border-line'
				]}
			>
				<input
					type="radio"
					class="pointer-events-none absolute opacity-0"
					name="chart-type"
					value={type}
					checked={doc.type === type}
					onchange={() => onpick(type)}
				/>
				<span
					class="preview grid min-h-[4.6rem] place-items-center overflow-hidden rounded-[0.6rem] bg-[#06142a] text-[#9fb6c9]"
				>
					{#if filled}
						<ChartMini doc={{ ...doc, type }} width={150} height={78} />
					{:else}
						<kind.icon class="size-7" aria-hidden="true" />
					{/if}
				</span>
				<span
					class={[
						'type-name mx-[0.3rem] mt-2 text-sm font-bold',
						doc.type === type && 'text-accent'
					]}>{kind.name()}</span
				>
				<span class="type-use mx-[0.3rem] mt-[0.1rem] text-xs leading-[1.35] text-muted"
					>{kind.use()}</span
				>
				{#if type === best}
					<span
						class="best absolute top-[0.65rem] right-[0.65rem] inline-flex items-center gap-1 rounded-full bg-accent px-2 py-[0.1rem] text-[0.6875rem] font-bold text-accent-ink"
						><IconSparkles class="size-3" aria-hidden="true" />{m.chFits()}</span
					>
				{/if}
			</label>
		{/each}
	</div>
</fieldset>
