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

<dl>
	{#each KINDS as [kind, name] (kind)}
		<dt>{name()}</dt>
		<dd>
			{#each links.filter((link) => link.kind === kind) as link (link.id)}
				<a href={link.href} target="_blank" rel="noopener noreferrer">{link.name}</a>
			{/each}
		</dd>
	{/each}
</dl>

<style>
	dl {
		display: grid;
		gap: 0.25rem;
	}
	dt {
		margin-top: 0.35rem;
		color: var(--muted);
		font-size: 0.76rem;
	}
	dd {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}
	a {
		display: inline-flex;
		min-height: 2.25rem;
		align-items: center;
		padding-inline: 0.7rem;
		border: 1px solid var(--line);
		border-radius: 0.65rem;
		color: var(--ink);
		font-size: 0.8rem;
		transition:
			background-color 150ms,
			border-color 150ms;
	}
	a:hover {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	@media (pointer: coarse) {
		a {
			min-height: 2.75rem;
		}
	}
</style>
