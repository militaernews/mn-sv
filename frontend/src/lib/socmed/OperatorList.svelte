<script lang="ts">
	/** What search words such as `site:` do, one line each. */
	import type { OperatorId } from './operators.js';
	import { OPERATOR } from './wording.js';

	let { ids }: { ids: readonly OperatorId[] } = $props();
</script>

<dl class="grid gap-[0.4rem] text-[0.85rem] leading-[1.45]">
	{#each ids as id (id)}
		<div class="grid grid-cols-[5.6rem_minmax(0,1fr)] items-baseline gap-[0.6rem]">
			<dt>
				<code
					class="rounded-[0.35rem] bg-accent-soft px-[0.4rem] py-[0.1rem] text-[0.78rem] font-bold whitespace-nowrap text-accent"
					translate="no">{OPERATOR[id].form}</code
				>
			</dt>
			<dd class="text-ink">{OPERATOR[id].says()}</dd>
		</div>
	{/each}
</dl>
