<script lang="ts">
	/** Editors' category and official mark in the channel form. "Automatic"
	 * leaves both to the suggestion of the automated analysis, shown alongside. */
	import { m } from '#lib/paraglide/messages.js';
	import { CATEGORIES, categoryLabel, isCategory } from '#lib/newsmix/analysis.js';

	interface Props {
		category: string;
		/** '' (automatic), 'yes' or 'no'. */
		official: string;
		suggestion?: { category: string | null; official: boolean | null } | null;
	}

	let { category = $bindable(''), official = $bindable(''), suggestion = null }: Props = $props();

	const suggestedCategory = $derived(
		isCategory(suggestion?.category) ? categoryLabel(suggestion.category) : null
	);
	const suggestedOfficial = $derived(
		suggestion?.official == null ? null : suggestion.official ? m.nmOfficial() : m.nmNotOfficial()
	);
</script>

<div class="grid gap-4 sm:grid-cols-2">
	<div>
		<label for="nm-category" class="mb-1.5 block text-sm font-medium">{m.nmCategory()}</label>
		<select
			id="nm-category"
			name="category"
			class="select w-full rounded-field"
			bind:value={category}
		>
			<option value="">{m.nmAutomaticOption()}</option>
			{#each CATEGORIES as key (key)}
				<option value={key}>{categoryLabel(key)}</option>
			{/each}
		</select>
		<p class="mt-1 text-xs text-base-content/60">
			{suggestedCategory ? m.nmSuggestionIs({ value: suggestedCategory }) : m.nmSuggestionNone()}
		</p>
	</div>
	<div>
		<label for="nm-official" class="mb-1.5 block text-sm font-medium">{m.nmOfficialField()}</label>
		<select
			id="nm-official"
			name="official"
			class="select w-full rounded-field"
			bind:value={official}
		>
			<option value="">{m.nmAutomaticOption()}</option>
			<option value="yes">{m.nmOfficial()}</option>
			<option value="no">{m.nmNotOfficial()}</option>
		</select>
		<p class="mt-1 text-xs text-base-content/60">
			{suggestedOfficial ? m.nmSuggestionIs({ value: suggestedOfficial }) : m.nmSuggestionNone()}
			{m.nmOfficialFieldHint()}
		</p>
	</div>
</div>
