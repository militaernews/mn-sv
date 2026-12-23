<script lang="ts">
	/** What the three possible answers say, and what they do not say. */
	import { m } from '#lib/paraglide/messages.js';
	import Fingerprint from './Fingerprint.svelte';

	const answers = [
		{ agree: 61, title: m.vizSame, text: m.vizSameText },
		{ agree: 34, title: m.vizAlike, text: m.vizAlikeText },
		{ agree: 0, title: m.vizNothing, text: m.vizNothingText }
	];
</script>

<section aria-labelledby="viz-means">
	<h2 id="viz-means">{m.vizMeans()}</h2>
	<ul>
		{#each answers as { agree, title, text } (agree)}
			<li>
				<div><Fingerprint {agree} /></div>
				<h3>{title()}</h3>
				<p>{text()}</p>
			</li>
		{/each}
	</ul>
</section>

<style>
	h2 {
		font-size: 1.15rem;
		font-weight: 800;
		color: var(--strong);
	}
	ul {
		display: grid;
		gap: 1.25rem 2rem;
		margin-top: 0.8rem;
	}
	li {
		display: grid;
		grid-template-columns: 3.6rem minmax(0, 1fr);
		column-gap: 1rem;
		align-content: start;
	}
	li div {
		grid-row: 1 / 3;
	}
	li div :global(.points) {
		gap: 2px;
	}
	h3 {
		font-weight: 800;
		color: var(--strong);
	}
	p {
		margin-top: 0.15rem;
		font-size: 0.9rem;
		line-height: 1.5;
		color: var(--muted);
	}
	@media (width >= 56rem) {
		ul {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
</style>
