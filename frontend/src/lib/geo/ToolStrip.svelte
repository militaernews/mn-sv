<script lang="ts">
	/** The tools beside the map; on phones a row above the tabs. */
	import { m } from '#lib/paraglide/messages.js';
	import { roving } from '#lib/roving.js';
	import IconArrow from '~icons/lucide/move-up-right';
	import IconArea from '~icons/lucide/pentagon';
	import IconCircle from '~icons/lucide/circle-dashed';
	import IconLine from '~icons/lucide/spline';
	import IconPoint from '~icons/lucide/map-pin';
	import IconRedo from '~icons/lucide/redo-2';
	import IconSelect from '~icons/lucide/mouse-pointer-2';
	import IconUndo from '~icons/lucide/undo-2';
	import { maps } from './maps.svelte.js';
	import { stage, type Tool } from './stage.svelte.js';

	let { vertical }: { vertical: boolean } = $props();

	const TOOLS: { id: Tool; icon: typeof IconPoint; label: () => string; key: string }[] = [
		{ id: 'select', icon: IconSelect, label: m.geoToolSelect, key: 'V' },
		{ id: 'point', icon: IconPoint, label: m.geoToolPoint, key: 'P' },
		{ id: 'line', icon: IconLine, label: m.geoToolLine, key: 'L' },
		{ id: 'arrow', icon: IconArrow, label: m.geoToolArrow, key: 'A' },
		{ id: 'area', icon: IconArea, label: m.geoToolArea, key: 'F' },
		{ id: 'circle', icon: IconCircle, label: m.geoToolCircle, key: 'C' }
	];
	const steps = [
		{ icon: IconUndo, label: m.toastUndo, run: () => maps.undo(), can: () => maps.canUndo },
		{ icon: IconRedo, label: m.chRedo, run: () => maps.redo(), can: () => maps.canRedo }
	];
	const group = $derived({ focusgroup: vertical ? 'toolbar wrap block' : 'toolbar wrap' });
</script>

{#key vertical}
	<div
		{...group}
		class={['strip', vertical && 'vertical']}
		role="toolbar"
		aria-label={m.geoTools()}
		aria-orientation={vertical ? 'vertical' : 'horizontal'}
		{@attach roving(vertical)}
	>
		{#each TOOLS as { id, icon: Icon, label, key } (id)}
			<button
				type="button"
				aria-label={label()}
				title="{label()} ({key})"
				aria-pressed={stage.tool === id}
				onclick={() => stage.take(id)}
			>
				<Icon aria-hidden="true" />
			</button>
		{/each}
		<span role="separator" aria-orientation={vertical ? 'horizontal' : 'vertical'}></span>
		{#each steps as { icon: Icon, label, run, can } (label)}
			<button
				type="button"
				aria-label={label()}
				title={label()}
				aria-disabled={!can()}
				onclick={() => can() && run()}
			>
				<Icon aria-hidden="true" />
			</button>
		{/each}
	</div>
{/key}

<style>
	.strip {
		display: flex;
		width: max-content;
		align-items: center;
		gap: 2px;
		padding: 4px;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		box-shadow: 0 8px 24px rgb(3 12 26 / 0.28);
	}
	.strip.vertical {
		flex-direction: column;
	}
	button {
		display: grid;
		width: 2.625rem;
		height: 2.625rem;
		place-items: center;
		border-radius: 0.75rem;
		color: var(--ink);
		font-size: 1.15rem;
		transition:
			background-color 150ms,
			color 150ms,
			transform 150ms;
	}
	button:active {
		transform: scale(0.93);
	}
	button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	button[aria-pressed='true'] {
		background: var(--accent);
		color: var(--accent-ink);
	}
	button[aria-disabled='true'] {
		opacity: 0.35;
		cursor: default;
	}
	@media (hover: hover) {
		button:not([aria-pressed='true'], [aria-disabled='true']):hover {
			background: var(--accent-soft);
		}
	}
	span {
		border: 0 solid var(--line);
		border-left-width: 1px;
		align-self: stretch;
		margin: 6px 3px;
	}
	.vertical span {
		border-width: 1px 0 0;
		margin: 3px 6px;
	}
	@media (max-width: 23rem) {
		button {
			width: 2.375rem;
		}
	}
	/* All eight still fit beside each other on the narrowest phones. */
	@media (max-width: 21.5rem) {
		button {
			width: 2.125rem;
		}
	}
</style>
