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

<fieldset>
	<legend>{m.chTypeText()}</legend>
	<div class="types">
		{#each CHART_TYPES as type (type)}
			{const kind = $derived(TYPES[type])}
			<label class={['type', doc.type === type && 'is-on']}>
				<input
					type="radio"
					name="chart-type"
					value={type}
					checked={doc.type === type}
					onchange={() => onpick(type)}
				/>
				<span class="preview">
					{#if filled}
						<ChartMini doc={{ ...doc, type }} width={150} height={78} />
					{:else}
						<kind.icon class="size-7" aria-hidden="true" />
					{/if}
				</span>
				<span class="type-name">{kind.name()}</span>
				<span class="type-use">{kind.use()}</span>
				{#if type === best}
					<span class="best"><IconSparkles class="size-3" aria-hidden="true" />{m.chFits()}</span>
				{/if}
			</label>
		{/each}
	</div>
</fieldset>

<style>
	fieldset {
		min-width: 0;
	}
	legend {
		margin-bottom: 0.85rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.types {
		display: grid;
		/* Two beside each other even on the smallest phone. */
		grid-template-columns: repeat(auto-fill, minmax(clamp(7rem, 40%, 9.5rem), 1fr));
		gap: 0.75rem;
	}
	.type {
		position: relative;
		display: grid;
		align-content: start;
		cursor: pointer;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		background: var(--card);
		padding: 0.4rem 0.4rem 0.6rem;
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease,
			transform 150ms ease;
	}
	.type:hover {
		border-color: var(--accent);
	}
	.type:active {
		transform: scale(0.98);
	}
	.type:has(input:focus-visible) {
		outline: 3px solid var(--accent);
		outline-offset: 2px;
	}
	.is-on {
		border-color: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}
	.preview {
		display: grid;
		place-items: center;
		min-height: 4.6rem;
		overflow: hidden;
		border-radius: 0.6rem;
		background: #06142a;
		color: #9fb6c9;
	}
	.type-name {
		margin: 0.5rem 0.3rem 0;
		font-size: 0.875rem;
		font-weight: 700;
	}
	.is-on .type-name {
		color: var(--accent);
	}
	.type-use {
		margin: 0.1rem 0.3rem 0;
		font-size: 0.75rem;
		line-height: 1.35;
		color: var(--muted);
	}
	.best {
		position: absolute;
		top: 0.65rem;
		right: 0.65rem;
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		border-radius: 999px;
		background: var(--accent);
		padding: 0.1rem 0.5rem;
		font-size: 0.6875rem;
		font-weight: 700;
		color: var(--accent-ink);
	}
	@media (prefers-reduced-motion: reduce) {
		.type {
			transition: none;
		}
		.type:active {
			transform: none;
		}
	}
</style>
