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
	<h2 id="viz-means" class="text-[1.15rem] font-extrabold text-strong">{m.vizMeans()}</h2>
	<ul class="mt-[0.8rem] grid gap-x-8 gap-y-5 min-[56rem]:grid-cols-3">
		{#each answers as { agree, title, text } (agree)}
			<li class="grid grid-cols-[3.6rem_minmax(0,1fr)] content-start gap-x-4">
				<div class="row-span-2 [&_.points]:gap-[2px]"><Fingerprint {agree} /></div>
				<h3 class="font-extrabold text-strong">{title()}</h3>
				<p class="mt-[0.15rem] text-[0.9rem] leading-[1.5] text-muted">{text()}</p>
			</li>
		{/each}
	</ul>
</section>
