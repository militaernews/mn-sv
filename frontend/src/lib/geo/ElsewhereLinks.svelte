<script lang="ts">
	/** "Open this place in …": the usual maps at the same spot, sorted by what they show. */
	import { m } from '#lib/paraglide/messages.js';
	import type { View } from './board.js';
	import { elsewhere, type ElsewhereKind } from './elsewhere.js';

	let { view }: { view: View } = $props();
	const KINDS: [ElsewhereKind, () => string][] = [
		['look', m.geoElseLook],
		['satellite', m.geoElseSatellite],
		['live', m.geoElseLive],
		['facts', m.geoElseFacts]
	];
	const links = $derived(elsewhere(view));
</script>

<dl class="grid gap-1">
	{#each KINDS as [kind, name] (kind)}
		<dt class="mt-[0.35rem] text-[0.76rem] text-muted">{name()}</dt>
		<dd class="flex flex-wrap gap-[0.35rem]">
			{#each links.filter((link) => link.kind === kind) as link (link.id)}
				<a
					class="inline-flex min-h-9 items-center rounded-[0.65rem] border border-line px-[0.7rem] text-[0.8rem] text-ink transition-[background-color,border-color] duration-150 hover:border-accent hover:bg-accent-soft [@media(pointer:coarse)]:min-h-11"
					href={link.href}
					target="_blank"
					rel="noopener noreferrer">{link.name}</a
				>
			{/each}
		</dd>
	{/each}
</dl>
