<script lang="ts">
	/** What search words such as `site:` do, one line each. */
	import type { OperatorId } from './operators.js';
	import { OPERATOR } from './wording.js';

	let { ids }: { ids: readonly OperatorId[] } = $props();
</script>

<dl>
	{#each ids as id (id)}
		<div>
			<dt><code translate="no">{OPERATOR[id].form}</code></dt>
			<dd>{OPERATOR[id].says()}</dd>
		</div>
	{/each}
</dl>

<style>
	dl {
		display: grid;
		gap: 0.4rem;
		font-size: 0.85rem;
		line-height: 1.45;
	}
	div {
		display: grid;
		grid-template-columns: 5.6rem minmax(0, 1fr);
		align-items: baseline;
		gap: 0.6rem;
	}
	code {
		border-radius: 0.35rem;
		background: var(--accent-soft);
		padding: 0.1rem 0.4rem;
		font-size: 0.78rem;
		font-weight: 700;
		white-space: nowrap;
		color: var(--accent);
	}
	dd {
		color: var(--ink);
	}
	@media (prefers-reduced-motion: no-preference) {
		div {
			animation: piece-in 200ms ease-out both;
		}
	}
	@keyframes piece-in {
		from {
			opacity: 0;
			transform: translateY(4px);
		}
	}
</style>
