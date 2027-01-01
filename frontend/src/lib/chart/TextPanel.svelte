<script lang="ts">
	/** Title, source and axis names, with ready-made sentences taken from the figures. */
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import IconPlus from '~icons/lucide/plus';
	import { findingsOf } from './findings.js';
	import type { ChartDoc } from './model.js';
	import { findingText, naming } from './wording.js';

	let { doc, change }: { doc: ChartDoc; change: (patch: Partial<ChartDoc>, key?: string) => void } =
		$props();

	type TextField = 'title' | 'subtitle' | 'source' | 'unit' | 'xLabel' | 'yLabel';
	const axes = $derived(doc.type !== 'pie');
	const suggestions = $derived(
		findingsOf(doc, naming())
			.map((finding) => findingText(finding, doc, localeState.value))
			.filter((text) => text !== doc.subtitle)
	);
</script>

{#snippet field(name: TextField, label: string, placeholder: string, optional = false, size = 200)}
	<label class="field grid gap-[0.35rem] text-[0.8125rem] font-bold text-muted">
		<span
			>{label}{#if optional}<small class="ml-2 text-xs font-normal">{m.chOptional()}</small
				>{/if}</span
		>
		<input
			type="text"
			class="min-h-11 w-full rounded-xl border border-line bg-card px-[0.85rem] text-base font-normal text-ink transition-colors duration-150 placeholder:text-[color-mix(in_srgb,var(--muted)_75%,transparent)] focus:border-accent focus:outline-2 focus:outline-offset-[-1px] focus:outline-accent"
			id="chart-{name}"
			value={doc[name]}
			{placeholder}
			maxlength={size}
			autocomplete="off"
			oninput={(event) => change({ [name]: event.currentTarget.value }, name)}
		/>
	</label>
{/snippet}

<div class="fields grid gap-4">
	{@render field('title', m.chFieldTitle(), m.chFieldTitlePlaceholder())}
	{@render field('subtitle', m.chFieldSubtitle(), m.chFieldSubtitlePlaceholder())}
	{#if suggestions.length}
		<div class="ideas">
			<p class="mb-2 text-[0.8125rem] text-muted">{m.chSuggest()}</p>
			<ul class="grid gap-[0.4rem]">
				{#each suggestions as text (text)}
					<li>
						<button
							type="button"
							class="flex min-h-11 w-full items-center gap-2 rounded-xl border border-dashed border-line px-3 py-[0.4rem] text-left text-sm text-strong transition-[border-color,background-color] duration-150 hover:border-accent hover:bg-accent-soft"
							onclick={() => change({ subtitle: text })}
						>
							<IconPlus class="size-3.5 shrink-0" aria-hidden="true" />{text}
						</button>
					</li>
				{/each}
			</ul>
		</div>
	{/if}
	{@render field('source', m.chFieldSource(), m.chFieldSourcePlaceholder(), false, 120)}
	{@render field('unit', m.chFieldUnit(), m.chFieldUnitPlaceholder(), true, 12)}
	{#if axes}
		{@render field('xLabel', m.chFieldX(), '', true, 80)}
		{@render field('yLabel', m.chFieldY(), '', true, 80)}
	{/if}
</div>
