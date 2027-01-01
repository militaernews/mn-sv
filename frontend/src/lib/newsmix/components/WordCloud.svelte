<script lang="ts">
	/** Frequent words of a channel's posts, larger where they occur more. Picking one says how
	 *  often it was used and leads on: to other channels, to pictures, or to the clipboard. */
	import IconCopy from '~icons/lucide/copy';
	import IconImage from '~icons/lucide/image';
	import IconSearch from '~icons/lucide/search';
	import FilterChips from '#lib/FilterChips.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { roving } from '#lib/roving.js';
	import { copyText } from '#lib/toast.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { DEFAULT_QUERY, queryHref } from '#lib/newsmix/query.js';

	interface Word {
		word: string;
		count: number;
		/** English translation, when one is known. */
		en?: string;
	}
	interface Props {
		words: Word[];
		/** How many posts the words were counted from. */
		posts?: number;
	}
	let { words, posts = 0 }: Props = $props();

	const locale = $derived(localeState.value);
	const most = $derived(Math.max(1, ...words.map((row) => row.count)));
	const translated = $derived(
		words.some((row) => row.en && row.en.toLowerCase() !== row.word.toLowerCase())
	);
	let tongue = $state<'en' | 'own'>('en');
	const write = $derived((row: Word) => (tongue === 'en' ? (row.en ?? row.word) : row.word));

	let picked = $state<string | null>(null);
	const word = $derived(words.find((row) => row.word === picked) ?? words[0]);
	const other = $derived(word.en && word.en.toLowerCase() !== word.word.toLowerCase());

	// The area grows with the count: the square root keeps one huge word from dwarfing the rest.
	const size = (count: number) => `${(0.9 + Math.sqrt(count / most) * 1.25).toFixed(2)}rem`;
</script>

<section class="mn-panel nm-panel" aria-labelledby="nm-words">
	<div class="nm-panel-head">
		<h2 id="nm-words">{m.nmWordsTitle()}</h2>
		{#if translated}
			<FilterChips
				label={m.nmWordsLanguage()}
				options={[
					{ id: 'en', label: m.nmWordsEnglish() },
					{ id: 'own', label: m.nmWordsOriginal() }
				]}
				small
				bind:value={tongue}
			/>
		{/if}
	</div>
	<p class="nm-panel-note">{m.nmWordsBasis({ posts: full(posts, locale) })}</p>
	<div
		class="cloud"
		role="toolbar"
		aria-label={m.nmWordsTitle()}
		{...{ focusgroup: 'toolbar' }}
		{@attach roving()}
	>
		{#each words as row, i (row.word)}
			<button
				type="button"
				class={['word', { 'is-loud': row.count / most > 0.5 }]}
				style:font-size={size(row.count)}
				style:--i={i}
				aria-pressed={row === word}
				onclick={() => (picked = row.word)}
			>
				{write(row)}
			</button>
		{/each}
	</div>
	<div class="detail">
		<p aria-live="polite">
			<b>{word.word}</b>
			{#if other}<span>({word.en})</span>{/if}
			<span>{m.nmWordsCount({ count: full(word.count, locale) })}</span>
		</p>
		<div class="ways">
			<a
				class="mn-pill is-small"
				href={queryHref('/newsmix', {
					...DEFAULT_QUERY,
					q: word.en ?? word.word,
					sort: 'relevance'
				})}
			>
				<IconSearch class="size-4" aria-hidden="true" />{m.nmWordsChannels()}
			</a>
			<a class="mn-pill is-small" href="/viz?q={encodeURIComponent(word.en ?? word.word)}">
				<IconImage class="size-4" aria-hidden="true" />{m.nmWordsPictures()}
			</a>
			<button
				type="button"
				class="mn-pill is-small"
				onclick={() => copyText(word.word, m.nmWordsCopied(), m.toastCopyFailed())}
			>
				<IconCopy class="size-4" aria-hidden="true" />{m.fwdCopy()}
			</button>
		</div>
	</div>
</section>

<style>
	.cloud {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.1rem 0.35rem;
		margin-block: 0.9rem;
	}
	.word {
		max-width: 100%;
		min-height: 2.75rem;
		border-radius: 0.7rem;
		padding-inline: 0.5rem;
		overflow-wrap: anywhere;
		font-weight: 600;
		line-height: 1.15;
		color: var(--muted);
		transition:
			background-color 150ms ease,
			color 150ms ease;
	}
	.is-loud {
		font-weight: 800;
		color: var(--strong);
	}
	.word:hover {
		background: var(--accent-soft);
		color: var(--strong);
	}
	.word[aria-pressed='true'] {
		background: var(--accent-soft);
		color: var(--accent);
		box-shadow: inset 0 0 0 1.5px var(--accent);
	}
	.detail {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.6rem 1rem;
		border-top: 1px solid var(--line);
		padding-top: 0.9rem;
	}
	.detail p {
		display: flex;
		min-width: 0;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.5rem;
		font-size: 0.9rem;
		color: var(--muted);
	}
	.detail b {
		overflow-wrap: anywhere;
		font-size: 1.05rem;
		color: var(--strong);
	}
	.ways {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	@media (prefers-reduced-motion: no-preference) {
		.word {
			animation: pop 380ms calc(var(--i) * 14ms) cubic-bezier(0.2, 1.3, 0.4, 1) backwards;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.word {
			transition: none;
		}
	}
	@keyframes pop {
		from {
			opacity: 0;
			transform: scale(0.7);
		}
	}
</style>
