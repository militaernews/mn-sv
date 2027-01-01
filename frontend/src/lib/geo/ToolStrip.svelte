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
		class={[
			'strip flex w-max items-center gap-[2px] rounded-2xl border border-line bg-card p-1 shadow-[0_8px_24px_rgb(3_12_26/0.28)]',
			vertical && 'vertical flex-col'
		]}
		role="toolbar"
		aria-label={m.geoTools()}
		aria-orientation={vertical ? 'vertical' : 'horizontal'}
		{@attach roving(vertical)}
	>
		{#each TOOLS as { id, icon: Icon, label, key } (id)}
			<button
				type="button"
				class="grid size-[2.625rem] place-items-center rounded-xl text-[1.15rem] text-ink transition-[background-color,color,scale] duration-150 ease-[ease] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1 active:scale-[0.93] aria-pressed:bg-accent aria-pressed:text-accent-ink aria-disabled:cursor-default aria-disabled:opacity-35 [@media(hover:hover)]:[&:not([aria-pressed=true]):not([aria-disabled=true]):hover]:bg-accent-soft [@media(max-width:23rem)]:w-[2.375rem] [@media(max-width:21.5rem)]:w-[2.125rem]!"
				aria-label={label()}
				title="{label()} ({key})"
				aria-pressed={stage.tool === id}
				onclick={() => stage.take(id)}
			>
				<Icon aria-hidden="true" />
			</button>
		{/each}
		<span
			role="separator"
			aria-orientation={vertical ? 'horizontal' : 'vertical'}
			class={[
				'border-solid border-line self-stretch',
				vertical
					? 'mx-[6px] my-[3px] border-x-0 border-t border-b-0'
					: 'mx-[3px] my-[6px] border-l border-y-0 border-r-0'
			]}
		></span>
		{#each steps as { icon: Icon, label, run, can } (label)}
			<button
				type="button"
				class="grid size-[2.625rem] place-items-center rounded-xl text-[1.15rem] text-ink transition-[background-color,color,scale] duration-150 ease-[ease] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1 active:scale-[0.93] aria-pressed:bg-accent aria-pressed:text-accent-ink aria-disabled:cursor-default aria-disabled:opacity-35 [@media(hover:hover)]:[&:not([aria-pressed=true]):not([aria-disabled=true]):hover]:bg-accent-soft [@media(max-width:23rem)]:w-[2.375rem] [@media(max-width:21.5rem)]:w-[2.125rem]!"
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
