<script lang="ts">
	/** Something to know or something that went wrong, in one consistent banner. */
	import type { Snippet } from 'svelte';
	import IconInfo from '~icons/lucide/info';
	import IconWarning from '~icons/lucide/triangle-alert';

	interface Props {
		title?: string;
		text?: string;
		/** `hint` for something to know before, `problem` for what went wrong. */
		tone?: 'problem' | 'hint';
		children?: Snippet;
	}
	let { title, text, tone = 'problem', children }: Props = $props();

	const iconTone =
		'text-[color:light-dark(color-mix(in_oklab,var(--tone)_82%,black),color-mix(in_oklab,var(--tone)_60%,white))]';
</script>

<div
	class={[
		'grid grid-cols-[1.25rem_1fr] gap-3 rounded-2xl border px-4 py-3.5 text-left text-sm leading-[1.5] border-[color-mix(in_oklab,var(--tone)_45%,var(--line))] bg-[color-mix(in_oklab,var(--tone)_9%,var(--card))]',
		tone === 'problem' ? '[--tone:var(--color-error)]' : '[--tone:var(--accent)]'
	]}
	role={tone === 'problem' ? 'alert' : undefined}
>
	{#if tone === 'problem'}<IconWarning
			class="size-5 shrink-0 {iconTone}"
			aria-hidden="true"
		/>{:else}<IconInfo class="size-5 shrink-0 {iconTone}" aria-hidden="true" />{/if}
	<div class="min-w-0">
		{#if title}<p class="font-bold text-strong">{title}</p>{/if}
		{#if text}<p>{text}</p>{/if}
		{@render children?.()}
	</div>
</div>
