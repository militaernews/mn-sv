<script lang="ts">
	/** Shows a list of shapes from `scene.ts` or `picture.ts` as SVG. */
	import { fontOf } from '#lib/pictureText.js';
	import type { Mark } from './scene.js';

	let { marks }: { marks: Mark[] } = $props();
</script>

{#each marks as mark, i (i)}
	{#if mark.kind === 'path'}
		<path
			d={mark.d}
			fill={mark.fill ?? 'none'}
			fill-opacity={mark.fillOpacity}
			stroke={mark.stroke}
			stroke-width={mark.width}
			stroke-dasharray={mark.dash?.join(' ')}
			stroke-linecap="round"
			stroke-linejoin="round"
			opacity={mark.opacity}
			transform={mark.at
				? `translate(${mark.at.x} ${mark.at.y}) scale(${mark.at.scale})`
				: undefined}
		/>
	{:else}
		<text
			x={mark.x}
			y={mark.y}
			fill={mark.fill}
			text-anchor={mark.anchor}
			style:font={fontOf(mark.size, mark.weight, mark.family)}>{mark.text}</text
		>
	{/if}
{/each}
