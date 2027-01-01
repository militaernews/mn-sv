<script lang="ts">
	/** Words to try with one tap. In English, because the service compares pictures with English
	 *  descriptions. */
	import { m } from '#lib/paraglide/messages.js';
	import { desk } from '../desk.svelte.js';

	const EXAMPLES = [
		'tank crossing a river',
		'drone over a field',
		'burning building at night',
		'soldiers in snow'
	];
</script>

<ul class="flex flex-wrap gap-x-[1.1rem] gap-y-1" aria-label={m.vizExamples()}>
	{#each EXAMPLES as example (example)}
		<li>
			<button
				type="button"
				class="min-h-9 text-sm font-semibold text-accent underline decoration-[color-mix(in_srgb,var(--accent)_40%,transparent)] underline-offset-[0.25em] hover:decoration-current [@media(hover:none)]:min-h-11"
				lang="en"
				onclick={() => void desk.say(example)}>{example}</button
			>
		</li>
	{/each}
</ul>
