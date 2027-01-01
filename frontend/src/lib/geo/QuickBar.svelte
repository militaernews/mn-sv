<script lang="ts">
	/** The chosen item while its panel is out of sight: name, edit, delete. */
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import IconEdit from '~icons/lucide/pencil';
	import IconTrash from '~icons/lucide/trash-2';
	import IconX from '~icons/lucide/x';
	import { discard } from './actions.js';
	import { formatPoint } from './coords.js';
	import MarkShapes from './MarkShapes.svelte';
	import { legendSample } from './picture.js';
	import { sizeText } from './scene.js';
	import { stage } from './stage.svelte.js';
	import { ICONS } from './symbols.js';

	const item = $derived(stage.item);
	const about = $derived(
		item &&
			(item.kind === 'point'
				? formatPoint(item.points[0][1], item.points[0][0], stage.format, 4)
				: sizeText(item, localeState.value))
	);
</script>

{#if item}
	<div
		class="quick pointer-events-auto flex max-w-full items-center rounded-2xl border border-line bg-card py-1 pr-1 pl-[0.6rem] shadow-[0_10px_28px_rgb(3_12_26/0.35)] motion-safe:animate-[rise_180ms_ease-out]"
		role="group"
		aria-label={item.name || about}
	>
		<svg class="flex-none rounded-[0.6rem] bg-[#1b2f4d]" width="32" height="32" aria-hidden="true">
			<MarkShapes marks={legendSample(item, [16, 16], 1.4, ICONS, localeState.value)} />
		</svg>
		<button
			type="button"
			class="what grid min-h-11 min-w-0 flex-[1_1_auto] grid-cols-[minmax(0,1fr)_auto] items-center justify-items-start gap-x-[0.8rem] rounded-xl px-[0.6rem] text-left leading-[1.25] transition-[background-color] duration-150 ease-[ease] hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-2px]"
			onclick={() => {
				stage.tab = 'points';
				stage.panel = true;
			}}
		>
			<strong class="max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[0.88rem]"
				>{item.name || m.geoNameIt()}</strong
			><small class="text-[0.74rem] text-muted tabular-nums">{about}</small>
			<span class="sr-only">{m.geoEdit()}</span>
			<IconEdit class="[grid-area:1_/_2_/_3_/_3] text-muted" aria-hidden="true" />
		</button>
		<button
			type="button"
			class="grid min-h-11 min-w-11 flex-none place-items-center rounded-xl transition-[background-color] duration-150 ease-[ease] hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-2px]"
			aria-label={m.geoDelete()}
			title={m.geoDelete()}
			onclick={() => discard(item.id)}
		>
			<IconTrash aria-hidden="true" />
		</button>
		<button
			type="button"
			class="grid min-h-11 min-w-11 flex-none place-items-center rounded-xl transition-[background-color] duration-150 ease-[ease] hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-2px]"
			aria-label={m.uiClose()}
			title={m.uiClose()}
			onclick={() => (stage.selected = '')}
		>
			<IconX aria-hidden="true" />
		</button>
	</div>
{/if}

<style>
	@keyframes -global-rise {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
	}
</style>
