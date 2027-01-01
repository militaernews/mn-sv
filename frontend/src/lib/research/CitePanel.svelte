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

<section
	{id}
	class="mt-4 max-w-[48rem] rounded-[1.25rem] border border-line bg-card p-[1.1rem] motion-safe:animate-[open_180ms_ease-out]"
	aria-label={m.researchCitePaper()}
>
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
	<pre
		lang="en"
		tabindex="0"
		class={[
			'mt-[0.9rem] overflow-x-auto rounded-[0.9rem] bg-page-2 px-4 py-[0.9rem] text-[0.85rem] leading-[1.6] text-ink',
			format === 'text' && '[font-family:inherit] [overflow-wrap:anywhere] whitespace-pre-wrap'
		]}>{citation}</pre>
	<div class="mt-3 flex flex-wrap gap-2">
		<button
			type="button"
			class="inline-flex min-h-11 items-center gap-2 rounded-full border border-accent bg-accent px-[1.1rem] text-sm font-bold text-accent-ink transition-colors duration-150 hover:border-accent motion-reduce:transition-none"
			onclick={() => copyText(citation, m.researchCiteCopied(), m.toastCopyFailed())}
		>
			<IconCopy class="size-4" aria-hidden="true" />
			{m.researchCiteCopy()}
		</button>
		<button
			type="button"
			class="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-[1.1rem] text-sm font-bold text-strong transition-colors duration-150 hover:border-accent motion-reduce:transition-none"
			onclick={save}
		>
			<IconDownload class="size-4" aria-hidden="true" />
			{m.researchCiteFile()}
		</button>
	</div>
</section>

<style>
	@keyframes -global-open {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}
</style>
