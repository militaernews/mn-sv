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
	<label class="field">
		<span
			>{label}{#if optional}<small>{m.chOptional()}</small>{/if}</span
		>
		<input
			type="text"
			id="chart-{name}"
			value={doc[name]}
			{placeholder}
			maxlength={size}
			autocomplete="off"
			oninput={(event) => change({ [name]: event.currentTarget.value }, name)}
		/>
	</label>
{/snippet}

<div class="fields">
	{@render field('title', m.chFieldTitle(), m.chFieldTitlePlaceholder())}
	{@render field('subtitle', m.chFieldSubtitle(), m.chFieldSubtitlePlaceholder())}
	{#if suggestions.length}
		<div class="ideas">
			<p>{m.chSuggest()}</p>
			<ul>
				{#each suggestions as text (text)}
					<li>
						<button type="button" onclick={() => change({ subtitle: text })}>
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

<style>
	.fields {
		display: grid;
		gap: 1rem;
	}
	.field {
		display: grid;
		gap: 0.35rem;
		font-size: 0.8125rem;
		font-weight: 700;
		color: var(--muted);
	}
	small {
		margin-left: 0.5rem;
		font-size: 0.75rem;
		font-weight: 400;
	}
	input {
		width: 100%;
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background: var(--card);
		padding: 0 0.85rem;
		font-size: 1rem;
		font-weight: 400;
		color: var(--ink);
		transition: border-color 150ms ease;
	}
	input::placeholder {
		color: color-mix(in srgb, var(--muted) 75%, transparent);
	}
	input:focus {
		border-color: var(--accent);
		outline: 2px solid var(--accent);
		outline-offset: -1px;
	}
	.ideas p {
		margin-bottom: 0.5rem;
		font-size: 0.8125rem;
		color: var(--muted);
	}
	.ideas ul {
		display: grid;
		gap: 0.4rem;
	}
	.ideas button {
		display: flex;
		width: 100%;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		border: 1px dashed var(--line);
		border-radius: 0.75rem;
		padding: 0.4rem 0.75rem;
		text-align: left;
		font-size: 0.875rem;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			background-color 150ms ease;
	}
	.ideas button:hover {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
</style>
