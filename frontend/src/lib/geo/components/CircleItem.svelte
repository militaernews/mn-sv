<script lang="ts">
	import type { Circle } from '#lib/geo/Circle';
	import { presetColors } from '#lib/geo/defaults';

	const {
		circle,
		onDragStart,
		onNudge,
		onEdit,
		onToggleChecked
	}: {
		circle: Circle;
		onDragStart: (e: PointerEvent) => void;
		/** Moves the marker by a step in percent of the map. */
		onNudge: (circle: Circle, dx: number, dy: number) => void;
		onEdit: (circle: Circle) => void;
		onToggleChecked: (circle: Circle) => void;
	} = $props();

	/** Arrow keys move the marker; Shift moves it further. */
	function handleKeydown(event: KeyboardEvent) {
		const step = event.shiftKey ? 5 : 1;
		const moves: Record<string, [number, number]> = {
			ArrowLeft: [-step, 0],
			ArrowRight: [step, 0],
			ArrowUp: [0, -step],
			ArrowDown: [0, step]
		};
		const move = moves[event.key];
		if (!move) return;
		event.preventDefault();
		onNudge(circle, move[0], move[1]);
	}

	const fontColor = $derived(presetColors[circle.colorIndex]?.useDarkFont ? '#000000' : '#ffffff');
	const backgroundColor = $derived(presetColors[circle.colorIndex]?.color);
</script>

{#if circle.isChecked}
	<div
		class="pointer-events-none absolute z-20"
		style="top: {circle.y}%; left: {circle.x}%; transform: translate(-50%, -50%);"
	>
		<div class="animate-bounce rounded-full bg-success p-1 text-success-content shadow-lg">
			<svg
				xmlns="http://www.w3.org/2000/svg"
				class="h-6 w-6"
				fill="none"
				viewBox="0 0 24 24"
				stroke="currentColor"
			>
				<path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7" />
			</svg>
		</div>
	</div>
{/if}

<div
	class="absolute z-10"
	style="top: {circle.y}%; left: {circle.x}%; transform: translate(-50%, -50%);"
>
	<div
		class="size-16 cursor-move touch-none rounded-full border-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
		style="border-color: {backgroundColor};"
		role="button"
		tabindex="0"
		aria-label="Move marker {circle.id}: drag, or use the arrow keys"
		title="Drag, or move with the arrow keys (Shift for bigger steps)"
		onpointerdown={onDragStart}
		onkeydown={handleKeydown}
		class:border-dotted={circle.useDottedBorder}
		class:border-solid={!circle.useDottedBorder}
	></div>
	<button
		type="button"
		class="btn absolute -top-2 -left-2 z-20 rounded-full btn-sm"
		class:btn-success={circle.isChecked}
		class:btn-ghost={!circle.isChecked}
		title="Toggle checked"
		onclick={() => onToggleChecked(circle)}
	>
		✓
	</button>
	<button
		type="button"
		class="text-md absolute cursor-pointer px-2 py-1"
		class:rounded-l={circle.rectExpandLeft}
		class:rounded-r={!circle.rectExpandLeft}
		class:rounded={circle.headline}
		style="
            top: 50%;
            {circle.rectExpandLeft
			? 'right: 93%; text-align: right;'
			: 'left: 93%; text-align: left;'}
            transform: translateY(-50%);
            background-color: {backgroundColor};
            color: {fontColor};
        "
		onclick={() => onEdit(circle)}
	>
		{#if circle.headline}
			<div class="truncate text-base font-bold whitespace-nowrap">{circle.headline}</div>
		{/if}
		<div class="truncate whitespace-nowrap">{circle.text}</div>
	</button>
</div>
