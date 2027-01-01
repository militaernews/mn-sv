<script lang="ts">
	/** A link without trackers, and what was taken out of it. */
	import IconCopy from '~icons/lucide/copy';
	import IconOpen from '~icons/lucide/external-link';
	import IconWarn from '~icons/lucide/triangle-alert';
	import { scriptsIn } from '../homoglyphs.js';
	import { m } from '../paraglide/messages.js';
	import { copyText } from '../toast.svelte.js';
	import { cleanLink, readableHost } from './links.js';

	let { text }: { text: string } = $props();

	const link = $derived(cleanLink(text));
	const shown = $derived(link ? readableHost(link.host) : '');
	/** Cyrillic or Greek letters in an address can pass for Latin ones. */
	const foreign = $derived(
		shown !== link?.host &&
			scriptsIn(shown).some((script) => script === 'cyrillic' || script === 'greek')
	);
</script>

{#if link}
	{#if foreign}
		<p
			class="flex gap-[0.6rem] rounded-2xl border border-error px-4 py-[0.8rem] font-semibold text-strong [overflow-wrap:anywhere]"
		>
			<IconWarn class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
			{m.convLinkLetters({ shown, host: link.host })}
		</p>
	{/if}
	{#if link.wrapper}<p class="text-[0.95rem] text-muted [overflow-wrap:anywhere]">
			{m.convLinkWrapped({ host: link.wrapper })}
		</p>{/if}
	<p
		class="rounded-2xl border border-line bg-page-2 p-4 text-[1.05rem] leading-[1.6] text-strong [font-family:ui-monospace,monospace] [overflow-wrap:anywhere]"
	>
		{#each link.parts as part, index (index)}
			{#if part.cut}<del
					class="text-muted line-through decoration-2 [text-decoration-color:color-mix(in_srgb,var(--color-error)_75%,transparent)] motion-safe:animate-[link-strike_320ms_ease-out]"
					>{part.text}</del
				>{:else}<span>{part.text}</span>{/if}
		{/each}
	</p>
	<p class="text-[0.95rem] text-muted [overflow-wrap:anywhere]">
		{link.removed.length
			? m.convLinkRemoved({ names: link.removed.join(', ') })
			: m.convLinkClean()}
	</p>
	<div class="flex flex-wrap gap-[0.6rem]">
		<button
			type="button"
			class="inline-flex min-h-[2.875rem] items-center gap-2 rounded-full border border-accent bg-accent px-5 text-[0.95rem] font-bold text-accent-ink transition-[border-color,filter,transform] duration-150 hover:border-accent hover:brightness-[1.08] active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
			onclick={() => copyText(link.url, m.docsLinkCopied(), m.toastCopyFailed())}
		>
			<IconCopy class="size-4" aria-hidden="true" />
			{m.convLinkCopy()}
		</button>
		<a
			href={link.url}
			target="_blank"
			rel="noopener noreferrer"
			class="inline-flex min-h-[2.875rem] items-center gap-2 rounded-full border border-line px-5 text-[0.95rem] font-bold text-strong transition-[border-color,filter,transform] duration-150 hover:border-accent active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
		>
			<IconOpen class="size-4" aria-hidden="true" />
			{m.convLinkOpen()}
		</a>
	</div>
{/if}

<style>
	@keyframes -global-link-strike {
		from {
			color: var(--strong);
			text-decoration-color: transparent;
		}
	}
</style>
