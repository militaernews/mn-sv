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
		<p class="warn">
			<IconWarn class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
			{m.convLinkLetters({ shown, host: link.host })}
		</p>
	{/if}
	{#if link.wrapper}<p class="note">{m.convLinkWrapped({ host: link.wrapper })}</p>{/if}
	<p class="address">
		{#each link.parts as part, index (index)}
			{#if part.cut}<del>{part.text}</del>{:else}<span>{part.text}</span>{/if}
		{/each}
	</p>
	<p class="note">
		{link.removed.length
			? m.convLinkRemoved({ names: link.removed.join(', ') })
			: m.convLinkClean()}
	</p>
	<div class="actions">
		<button
			type="button"
			class="main"
			onclick={() => copyText(link.url, m.docsLinkCopied(), m.toastCopyFailed())}
		>
			<IconCopy class="size-4" aria-hidden="true" />
			{m.convLinkCopy()}
		</button>
		<a href={link.url} target="_blank" rel="noopener noreferrer">
			<IconOpen class="size-4" aria-hidden="true" />
			{m.convLinkOpen()}
		</a>
	</div>
{/if}

<style>
	.address {
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--bg-2);
		padding: 1rem;
		font-family: ui-monospace, monospace;
		font-size: 1.05rem;
		line-height: 1.6;
		color: var(--strong);
		overflow-wrap: anywhere;
	}
	del {
		color: var(--muted);
		text-decoration: line-through 2px color-mix(in srgb, var(--color-error) 75%, transparent);
	}
	.note {
		font-size: 0.95rem;
		color: var(--muted);
		overflow-wrap: anywhere;
	}
	.warn {
		display: flex;
		gap: 0.6rem;
		border: 1px solid var(--color-error);
		border-radius: 1rem;
		padding: 0.8rem 1rem;
		font-weight: 600;
		color: var(--strong);
		overflow-wrap: anywhere;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
	}
	.actions > * {
		display: inline-flex;
		min-height: 2.875rem;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding-inline: 1.25rem;
		font-size: 0.95rem;
		font-weight: 700;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			filter 150ms ease,
			transform 150ms ease;
	}
	.actions > *:hover {
		border-color: var(--accent);
	}
	.actions > *:active {
		transform: scale(0.98);
	}
	.main {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
	.main:hover {
		filter: brightness(1.08);
	}
	@media (prefers-reduced-motion: no-preference) {
		del {
			animation: strike 320ms ease-out;
		}
	}
	@keyframes strike {
		from {
			color: var(--strong);
			text-decoration-color: transparent;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.actions > * {
			transition: none;
		}
		.actions > *:active {
			transform: none;
		}
	}
</style>
