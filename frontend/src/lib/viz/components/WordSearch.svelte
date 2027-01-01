<script lang="ts">
	/** Search with words: what a picture shows, or what is written in it or below it. */
	import FilterChips from '#lib/FilterChips.svelte';
	import SearchField from '#lib/SearchField.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { desk } from '../desk.svelte.js';
	import { MAX_WORDS } from '../search.js';
	import Examples from './Examples.svelte';

	interface Props {
		/** The collections to choose from, when nothing else on the page offers them. */
		places?: { id: string; label: string }[];
	}
	let { places = [] }: Props = $props();
</script>

<search class="grid grid-cols-[minmax(0,1fr)] gap-[0.65rem]">
	<form
		class="flex flex-wrap gap-[0.6rem]"
		onsubmit={(event) => {
			event.preventDefault();
			void desk.say();
		}}
	>
		<SearchField
			bind:value={desk.words}
			label={m.vizWords()}
			maxlength={MAX_WORDS}
			enterkeyhint="search"
			class="grow-999 basis-52"
		/>
		<button
			type="submit"
			class="min-h-[2.875rem] flex-[1_0_auto] rounded-full bg-accent px-[1.4rem] font-bold text-accent-ink transition-[opacity,transform,translate,scale] duration-150 enabled:active:scale-[0.97] disabled:opacity-45 motion-reduce:transition-none"
			disabled={!desk.words.trim()}>{m.vizSearch()}</button
		>
	</form>
	<p class="m-0 text-[0.85rem] leading-[1.45] text-muted">{m.vizWordsHint()}</p>
	{#if !desk.query}<Examples />{/if}
	{#if places.length > 1}
		<FilterChips
			options={places}
			bind:value={desk.within}
			label={m.vizWhere()}
			small
			onpick={() => void desk.again()}
		/>
	{/if}
</search>
