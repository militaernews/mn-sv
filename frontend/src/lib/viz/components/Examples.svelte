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

<ul aria-label={m.vizExamples()}>
	{#each EXAMPLES as example (example)}
		<li>
			<button type="button" lang="en" onclick={() => void desk.say(example)}>{example}</button>
		</li>
	{/each}
</ul>

<style>
	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1.1rem;
	}
	button {
		min-height: 2.25rem;
		font-size: 0.875rem;
		font-weight: 600;
		text-decoration: underline;
		text-decoration-color: color-mix(in srgb, var(--accent) 40%, transparent);
		text-underline-offset: 0.25em;
		color: var(--accent);
	}
	button:hover {
		text-decoration-color: currentColor;
	}
	@media (hover: none) {
		button {
			min-height: 2.75rem;
		}
	}
</style>
