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

<search>
	<form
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
		<button type="submit" disabled={!desk.words.trim()}>{m.vizSearch()}</button>
	</form>
	<p>{m.vizWordsHint()}</p>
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

<style>
	search {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.65rem;
	}
	/* When the field would become too short to read, the button takes a line of its own. */
	form {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
	}
	form > button {
		min-height: 2.875rem;
		flex: 1 0 auto;
		border-radius: 999px;
		background: var(--accent);
		padding: 0 1.4rem;
		font-weight: 700;
		color: var(--accent-ink);
		transition:
			opacity 150ms,
			transform 150ms;
	}
	form > button:disabled {
		opacity: 0.45;
	}
	form > button:active:not(:disabled) {
		transform: scale(0.97);
	}
	p {
		font-size: 0.85rem;
		line-height: 1.45;
		color: var(--muted);
	}
	@media (prefers-reduced-motion: reduce) {
		form > button {
			transition: none;
		}
	}
</style>
