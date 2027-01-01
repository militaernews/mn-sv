<script lang="ts">
	/** The searched picture on top of the found one, with an edge between them to slide. */
	import IconMove from '~icons/lucide/move-horizontal';
	import { m } from '#lib/paraglide/messages.js';

	interface Props {
		mine: string;
		theirs: string;
		/** Describes the found picture. */
		alt: string;
	}
	let { mine, theirs, alt }: Props = $props();
	let cut = $state(50);
</script>

<div
	class="pair relative grid overflow-clip rounded-[0.9rem] bg-[#0b1220] select-none has-[input:focus-visible]:outline-[3px] has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-accent"
	style:--cut="{cut}%"
>
	<img
		class="col-start-1 row-start-1 h-[min(24rem,52dvh)] w-full object-contain"
		src={theirs}
		{alt}
		draggable="false"
	/>
	<img
		class="mine col-start-1 row-start-1 h-[min(24rem,52dvh)] w-full object-contain [clip-path:inset(0_calc(100%_-_var(--cut))_0_0)]"
		src={mine}
		alt={m.vizPicture()}
		draggable="false"
	/>
	<span
		class="edge pointer-events-none absolute top-0 bottom-0 left-[var(--cut)] grid w-0.5 place-items-center bg-white [translate:-50%_0]"
		aria-hidden="true"
		><IconMove
			class="size-[2.1rem] rounded-full bg-white p-[0.45rem] text-[#0b1220] shadow-[0_2px_10px_rgb(0_0_0/0.35)]"
		/></span
	>
	<span
		class="tag pointer-events-none absolute bottom-[0.6rem] left-[0.6rem] rounded-full bg-[rgb(11_18_32/0.75)] px-[0.6rem] py-[0.2rem] text-xs font-bold text-white"
		aria-hidden="true">{m.vizYours()}</span
	>
	<span
		class="tag right pointer-events-none absolute right-[0.6rem] bottom-[0.6rem] rounded-full bg-[rgb(11_18_32/0.75)] px-[0.6rem] py-[0.2rem] text-xs font-bold text-white"
		aria-hidden="true">{m.vizTheirs()}</span
	>
	<input
		type="range"
		class="absolute inset-0 m-0 h-full w-full cursor-ew-resize touch-pan-y appearance-none bg-transparent p-0 opacity-0"
		min="0"
		max="100"
		bind:value={cut}
		aria-label={m.vizCompareSlide()}
	/>
</div>
