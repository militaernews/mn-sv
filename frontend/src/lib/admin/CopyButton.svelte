<script lang="ts">
	/** Copies one value and says so, for screen readers as well. */
	import IconCheck from '~icons/lucide/check';
	import IconCopy from '~icons/lucide/copy';
	import { m } from '#lib/paraglide/messages.js';
	import { copyText } from '#lib/toast.svelte.js';

	let { text, label }: { text: string; /** What is copied. */ label: string } = $props();

	let copied = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;
	async function copy() {
		copied = await copyText(text, m.adminCopied(), m.toastCopyFailed());
		clearTimeout(timer);
		timer = setTimeout(() => (copied = false), 1600);
	}
</script>

<button
	type="button"
	class="relative z-[1] inline-grid size-8 flex-none place-items-center rounded-[0.6rem] text-muted transition-[background-color,color,transform] duration-150 ease-[ease] after:absolute after:inset-[-0.375rem] after:content-[''] hover:bg-accent-soft hover:text-accent active:scale-90 focus-visible:outline-2 focus-visible:outline-accent"
	onclick={copy}
	aria-label={m.adminCopyNamed({ label })}
>
	{#if copied}
		<IconCheck class="size-4" aria-hidden="true" />
	{:else}
		<IconCopy class="size-4" aria-hidden="true" />
	{/if}
</button>
