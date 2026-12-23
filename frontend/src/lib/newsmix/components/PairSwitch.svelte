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

<button type="button" class="nm-pill is-small" aria-pressed={pair.on} onclick={flick}>
	<IconScale class="size-4" aria-hidden="true" />{m.nmCompareOpen()}
</button>
