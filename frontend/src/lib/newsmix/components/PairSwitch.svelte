<script lang="ts">
	/** Turns the rows of a list into switches: the next two picks are put side by side. */
	import IconScale from '~icons/lucide/scale';
	import { m } from '#lib/paraglide/messages.js';
	import { pageKey, shortcuts } from '#lib/shortcuts.svelte.js';
	import { pair } from '#lib/newsmix/stores/pair.svelte.js';

	function flick() {
		if (pair.on) pair.stop();
		else pair.start();
	}
	$effect(() => shortcuts.register([{ keys: ['C'], label: m.nmKeyCompare }]));
</script>

<svelte:window
	onkeydown={(event) => {
		if (pageKey(event) !== 'c') return;
		event.preventDefault();
		flick();
	}}
/>

<button
	type="button"
	class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5"
	aria-pressed={pair.on}
	onclick={flick}
>
	<IconScale class="size-4" aria-hidden="true" />{m.nmCompareOpen()}
</button>
