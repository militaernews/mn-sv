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

<section
	class="min-w-0 rounded-card border border-line bg-card px-4 py-[1.1rem] md:px-6 md:py-[1.35rem]"
	aria-labelledby="nm-words"
>
	<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-[0.6rem]">
		<h2 id="nm-words" class="text-[1.05rem] font-extrabold text-strong">{m.nmWordsTitle()}</h2>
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
	<p class="mt-[0.2rem] max-w-[65ch] text-sm text-muted">
		{m.nmWordsBasis({ posts: full(posts, locale) })}
	</p>
	<div
		class="my-[0.9rem] flex flex-wrap items-center justify-center gap-x-[0.35rem] gap-y-[0.1rem]"
		role="toolbar"
		aria-label={m.nmWordsTitle()}
		{...{ focusgroup: 'toolbar' }}
		{@attach roving()}
	>
		{#each words as row, i (row.word)}
			{const on = $derived(row === word)}
			{const loud = $derived(row.count / most > 0.5)}
			<button
				type="button"
				class={[
					'max-w-full min-h-11 rounded-[0.7rem] px-2 [overflow-wrap:anywhere] leading-[1.15] transition-[background-color,color] duration-150 ease-[ease] motion-safe:animate-[nm-word-pop_380ms_cubic-bezier(0.2,1.3,0.4,1)_calc(var(--i)*14ms)_backwards] motion-reduce:transition-none',
					loud ? 'font-extrabold' : 'font-semibold',
					on
						? 'bg-accent-soft text-accent shadow-[inset_0_0_0_1.5px_var(--accent)]'
						: loud
							? 'text-strong'
							: 'text-muted',
					!on && 'hover:bg-accent-soft hover:text-strong'
				]}
				style:font-size={size(row.count)}
				style:--i={i}
				aria-pressed={on}
				onclick={() => (picked = row.word)}
			>
				{write(row)}
			</button>
		{/each}
	</div>
	<div
		class="flex flex-wrap items-center justify-between gap-x-4 gap-y-[0.6rem] border-t border-line pt-[0.9rem]"
	>
		<p
			class="flex min-w-0 flex-wrap items-baseline gap-x-2 text-[0.9rem] text-muted"
			aria-live="polite"
		>
			<b class="[overflow-wrap:anywhere] text-[1.05rem] text-strong">{word.word}</b>
			{#if other}<span>({word.en})</span>{/if}
			<span>{m.nmWordsCount({ count: full(word.count, locale) })}</span>
		</p>
		<div class="flex flex-wrap gap-[0.4rem]">
			<a
				class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5"
				href={queryHref('/newsmix', {
					...DEFAULT_QUERY,
					q: word.en ?? word.word,
					sort: 'relevance'
				})}
			>
				<IconSearch class="size-4" aria-hidden="true" />{m.nmWordsChannels()}
			</a>
			<a
				class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5"
				href="/viz?q={encodeURIComponent(word.en ?? word.word)}"
			>
				<IconImage class="size-4" aria-hidden="true" />{m.nmWordsPictures()}
			</a>
			<button
				type="button"
				class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5"
				onclick={() => copyText(word.word, m.nmWordsCopied(), m.toastCopyFailed())}
			>
				<IconCopy class="size-4" aria-hidden="true" />{m.fwdCopy()}
			</button>
		</div>
	</div>
</section>

<style>
	@keyframes -global-nm-word-pop {
		from {
			opacity: 0;
			transform: scale(0.7);
		}
	}
</style>
