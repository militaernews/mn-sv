<script lang="ts">
	/** Fields for what somebody knows. A value typed here fills every search that asks for it. */
	import { m } from '#lib/paraglide/messages.js';
	import { factValue, type FactKind } from './facts.js';
	import { known } from './memory.svelte.js';
	import { FACT_HINT, FACT_LABEL } from './wording.js';

	let {
		kinds,
		hints = false
	}: {
		/** What to ask for, optionally with the number of searches each one serves. */
		kinds: readonly { kind: FactKind; count?: number }[];
		hints?: boolean;
	} = $props();

	const uid = $props.id();

	const MODE: Partial<Record<FactKind, 'decimal' | 'numeric' | 'email' | 'url'>> = {
		lat: 'decimal',
		lon: 'decimal',
		distance: 'numeric',
		year: 'numeric',
		id: 'numeric',
		id2: 'numeric',
		page: 'numeric',
		post: 'numeric',
		email: 'email',
		website: 'url'
	};
	/** Short values share a row. */
	const HALF: FactKind[] = ['lat', 'lon', 'from', 'to', 'first', 'last'];
</script>

<div class="grid grid-cols-2 gap-x-[0.6rem] gap-y-3">
	{#each kinds as { kind, count } (kind)}
		{const hint = $derived(hints ? FACT_HINT[kind]?.() : undefined)}
		{const own = $derived(known.facts[kind] ?? '')}
		<label
			class={[
				'grid min-w-0 content-start gap-[0.3rem]',
				HALF.includes(kind) ? 'col-auto' : 'col-span-full'
			]}
		>
			<span class="flex items-center justify-between gap-2 text-[0.8rem] font-bold text-strong">
				{FACT_LABEL[kind]()}
				{#if count && count > 1}
					<span class="flex-none text-[0.72rem] font-medium tabular-nums text-muted"
						>{m.socmedUses({ count })}</span
					>
				{/if}
			</span>
			<input
				class="h-11 w-full min-w-0 rounded-xl border border-line bg-page-2 px-[0.8rem] text-[1rem] text-strong transition-[border-color,box-shadow] duration-150 ease-[ease] placeholder:text-muted placeholder:opacity-100 hover:[border-color:color-mix(in_srgb,var(--accent)_45%,var(--line))] focus-visible:border-accent focus-visible:shadow-[0_0_0_4px_var(--ring)] focus-visible:outline-none motion-reduce:transition-none"
				value={own}
				oninput={(event) => known.set(kind, event.currentTarget.value)}
				type={kind === 'from' || kind === 'to' ? 'date' : 'text'}
				inputmode={MODE[kind]}
				data-fact={kind}
				placeholder={own ? '' : factValue(known.facts, kind)}
				aria-describedby={hint ? `${uid}-${kind}` : undefined}
				autocomplete="off"
				autocapitalize="off"
				spellcheck="false"
				enterkeyhint="done"
			/>
			{#if hint}<span class="text-[0.75rem] text-muted" id="{uid}-{kind}">{hint}</span>{/if}
		</label>
	{/each}
</div>
