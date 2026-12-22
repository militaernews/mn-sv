<script lang="ts">
	/** The citation of a paper in the usual formats, to copy or to save for a reference manager. */
	import IconCopy from '~icons/lucide/copy';
	import IconDownload from '~icons/lucide/download';
	import FilterChips from '../FilterChips.svelte';
	import { m } from '../paraglide/messages.js';
	import type { Paper } from '../research.js';
	import { saveFile } from '../saveFile.js';
	import { copyText } from '../toast.svelte.js';
	import { citePaper, type CiteFormat } from './cite.js';

	let { paper, id }: { paper: Paper; id: string } = $props();

	const FILES: Record<CiteFormat, { extension: string; type: string }> = {
		text: { extension: 'txt', type: 'text/plain' },
		bibtex: { extension: 'bib', type: 'application/x-bibtex' },
		ris: { extension: 'ris', type: 'application/x-research-info-systems' }
	};

	let format = $state<CiteFormat>('text');
	// The panel only opens in the browser, so this is the reader's day and address.
	const seen = new Date().toLocaleDateString('sv-SE');
	const citation = $derived(
		citePaper(paper, format, `${window.location.origin}/research/${paper.slug}`, seen)
	);

	function save() {
		const { extension, type } = FILES[format];
		saveFile(new Blob([citation], { type }), `militaernews-${paper.slug}.${extension}`);
	}
</script>

<section {id} class="cite" aria-label={m.researchCitePaper()}>
	<FilterChips
		small
		label={m.researchCitePaper()}
		bind:value={format}
		options={[
			{ id: 'text', label: m.researchCiteText() },
			{ id: 'bibtex', label: 'BibTeX' },
			{ id: 'ris', label: 'RIS' }
		]}
	/>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex: long lines scroll, also by keyboard. -->
	<pre lang="en" tabindex="0" class={[format === 'text' && 'is-text']}>{citation}</pre>
	<div class="mt-3 flex flex-wrap gap-2">
		<button
			type="button"
			class="is-main"
			onclick={() => copyText(citation, m.researchCiteCopied(), m.toastCopyFailed())}
		>
			<IconCopy class="size-4" aria-hidden="true" />
			{m.researchCiteCopy()}
		</button>
		<button type="button" onclick={save}>
			<IconDownload class="size-4" aria-hidden="true" />
			{m.researchCiteFile()}
		</button>
	</div>
</section>

<style>
	.cite {
		margin-top: 1rem;
		max-width: 48rem;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
		padding: 1.1rem;
	}
	pre {
		margin-top: 0.9rem;
		overflow-x: auto;
		border-radius: 0.9rem;
		background: var(--bg-2);
		padding: 0.9rem 1rem;
		font-size: 0.85rem;
		line-height: 1.6;
		color: var(--ink);
	}
	pre.is-text {
		font-family: inherit;
		overflow-wrap: anywhere;
		white-space: pre-wrap;
	}
	div button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding-inline: 1.1rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	div button:hover {
		border-color: var(--accent);
	}
	div button.is-main {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
	@media (prefers-reduced-motion: no-preference) {
		.cite {
			animation: open 180ms ease-out;
		}
	}
	@keyframes open {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}
</style>
