<script lang="ts">
	/** A control of the advert form with its label, its hint, how much still fits and what is
	 *  wrong with it. The control itself gets the attributes that tie all this together. */
	import type { Snippet } from 'svelte';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import { m } from '#lib/paraglide/messages.js';

	interface Attributes {
		id: string;
		'aria-invalid'?: true;
		'aria-describedby'?: string;
	}
	let {
		id,
		label,
		optional = false,
		hint,
		error = '',
		count,
		children
	}: {
		id: string;
		label: string;
		optional?: boolean;
		hint?: string;
		error?: string;
		/** Characters written and the most there may be. */
		count?: [written: number, limit: number];
		children: Snippet<[Attributes]>;
	} = $props();

	const described = $derived(
		[error && `${id}-error`, count && `${id}-count`, hint && `${id}-hint`].filter(Boolean).join(' ')
	);
</script>

<div class={['field', error && 'is-wrong']}>
	<div class="top">
		<label for={id}>
			{label}
			{#if optional}<small>({m.fwdOptional()})</small>{/if}
		</label>
		{#if count}
			{const [written, limit] = $derived(count)}
			<span class={['count', written > limit && 'is-over']} aria-hidden="true">
				{written} / {limit}
			</span>
			<span id="{id}-count" class="sr-only">
				{m.litfassCount({ count: String(written), limit: String(limit) })}
			</span>
		{/if}
	</div>
	{@render children({
		id,
		'aria-invalid': error ? true : undefined,
		'aria-describedby': described || undefined
	})}
	{#if error}
		<p id="{id}-error" class="error">
			<IconCircleAlert class="size-3.5" aria-hidden="true" />{error}
		</p>
	{/if}
	{#if hint}<p id="{id}-hint" class="hint">{hint}</p>{/if}
</div>

<style>
	.field {
		display: grid;
		min-width: 0;
		align-content: start;
		gap: 0.35rem;
	}
	.top {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.75rem;
	}
	label {
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--strong);
	}
	small {
		font-weight: 500;
		color: var(--muted);
	}
	.count {
		flex: none;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.count.is-over {
		font-weight: 800;
		color: var(--bad);
	}
	.field :global(:is(input, textarea)) {
		width: 100%;
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background: var(--bg-2);
		padding: 0.55rem 0.8rem;
		font-size: 1rem;
		line-height: 1.45;
		color: var(--ink);
		transition: border-color 150ms ease;
	}
	.field :global(textarea) {
		display: block;
		min-block-size: 5.2rem;
		max-block-size: 14rem;
		field-sizing: content;
		resize: vertical;
	}
	.field :global(:is(input, textarea):hover) {
		border-color: color-mix(in srgb, var(--accent) 45%, var(--line));
	}
	.field :global(:is(input, textarea):focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.is-wrong :global(:is(input, textarea)) {
		border-color: var(--color-error);
	}
	.error {
		display: flex;
		align-items: flex-start;
		gap: 0.35rem;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--bad);
	}
	.error :global(svg) {
		flex: none;
		margin-top: 0.2rem;
	}
	.hint {
		font-size: 0.78rem;
		color: var(--muted);
	}
</style>
