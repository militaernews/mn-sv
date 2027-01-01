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

<div
	class={[
		'field grid min-w-0 content-start gap-[0.35rem]',
		'[&_input]:w-full [&_input]:min-h-11 [&_input]:rounded-xl [&_input]:border [&_input]:border-solid [&_input]:bg-page-2 [&_input]:px-[0.8rem] [&_input]:py-[0.55rem] [&_input]:text-base [&_input]:leading-[1.45] [&_input]:text-ink [&_input]:transition-[border-color] [&_input]:duration-150 [&_input]:ease-[ease] [&_input:hover]:[border-color:color-mix(in_srgb,var(--accent)_45%,var(--line))] [&_input:focus-visible]:[outline:2px_solid_var(--accent)] [&_input:focus-visible]:outline-offset-1',
		'[&_textarea]:w-full [&_textarea]:rounded-xl [&_textarea]:border [&_textarea]:border-solid [&_textarea]:bg-page-2 [&_textarea]:px-[0.8rem] [&_textarea]:py-[0.55rem] [&_textarea]:text-base [&_textarea]:leading-[1.45] [&_textarea]:text-ink [&_textarea]:transition-[border-color] [&_textarea]:duration-150 [&_textarea]:ease-[ease] [&_textarea:hover]:[border-color:color-mix(in_srgb,var(--accent)_45%,var(--line))] [&_textarea:focus-visible]:[outline:2px_solid_var(--accent)] [&_textarea:focus-visible]:outline-offset-1 [&_textarea]:block [&_textarea]:min-h-[5.2rem] [&_textarea]:max-h-[14rem] [&_textarea]:[field-sizing:content] [&_textarea]:resize-y',
		error
			? '[&_input]:[border-color:var(--color-error)] [&_textarea]:[border-color:var(--color-error)]'
			: '[&_input]:border-line [&_textarea]:border-line',
		error && 'is-wrong'
	]}
>
	<div class="top flex items-baseline justify-between gap-3">
		<label for={id} class="text-[0.85rem] font-bold text-strong">
			{label}
			{#if optional}<small class="font-medium text-muted">({m.fwdOptional()})</small>{/if}
		</label>
		{#if count}
			{const [written, limit] = $derived(count)}
			<span
				class={[
					'count flex-none text-xs [font-variant-numeric:tabular-nums]',
					written > limit ? 'is-over font-extrabold [color:var(--bad)]' : 'text-muted'
				]}
				aria-hidden="true"
			>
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
		<p
			id="{id}-error"
			class="error flex items-start gap-[0.35rem] text-[0.8rem] font-semibold [color:var(--bad)]"
		>
			<IconCircleAlert class="mt-[0.2rem] size-3.5 flex-none" aria-hidden="true" />{error}
		</p>
	{/if}
	{#if hint}<p id="{id}-hint" class="hint text-[0.78rem] text-muted">{hint}</p>{/if}
</div>
