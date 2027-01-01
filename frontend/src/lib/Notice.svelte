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
</script>

<div class={['notice', tone]} role={tone === 'problem' ? 'alert' : undefined}>
	{#if tone === 'problem'}<IconWarning aria-hidden="true" />{:else}<IconInfo
			aria-hidden="true"
		/>{/if}
	<div class="min-w-0">
		{#if title}<p class="font-bold text-[var(--strong)]">{title}</p>{/if}
		{#if text}<p>{text}</p>{/if}
		{@render children?.()}
	</div>
</div>

<style>
	.notice {
		--tone: var(--accent);
		display: grid;
		grid-template-columns: 1.25rem 1fr;
		gap: 0.75rem;
		padding: 0.875rem 1rem;
		border: 1px solid color-mix(in oklab, var(--tone) 45%, var(--line));
		border-radius: 1rem;
		background: color-mix(in oklab, var(--tone) 9%, var(--card));
		font-size: 0.875rem;
		line-height: 1.5;
		text-align: left;
	}
	.problem {
		--tone: var(--color-error);
	}
	.notice > :global(svg) {
		width: 1.25rem;
		height: 1.25rem;
		color: light-dark(
			color-mix(in oklab, var(--tone) 82%, black),
			color-mix(in oklab, var(--tone) 60%, white)
		);
	}
</style>
