<script lang="ts">
	/** What moderators decide about a channel: how it is shown, how it is judged. */
	import type { Writable } from 'svelte/store';
	import { m } from '#lib/paraglide/messages.js';
	import { CATEGORIES, categoryLabel, hasNonLatin, isCategory } from '../analysis.js';
	import { KIND_ICONS } from '../kinds.js';
	import { RELIABILITY_SCORES } from '../reliability.js';
	import Choice from './Choice.svelte';
	import Field from './Field.svelte';
	import { reliabilityText } from './labels.js';

	interface Props {
		form: Writable<Record<string, any>>; // eslint-disable-line @typescript-eslint/no-explicit-any
		/** What the automated analysis thinks. */
		suggestion: { category: string | null; official: boolean | null } | null;
	}
	let { form, suggestion }: Props = $props();

	const kinds = $derived([
		{ value: '', label: m.nmAutomaticOption() },
		...CATEGORIES.map((key) => ({ value: key, label: categoryLabel(key), icon: KIND_ICONS[key] }))
	]);
	const kindHint = $derived(
		isCategory(suggestion?.category)
			? m.nmSuggestionIs({ value: categoryLabel(suggestion.category) })
			: m.nmSuggestionNone()
	);
	const inputClass =
		'input h-auto min-h-11 w-full rounded-[var(--radius-field,0.75rem)] border-line bg-card px-3 text-base text-ink transition-[border-color,background-color,box-shadow] duration-150 placeholder:text-muted placeholder:opacity-75 focus:border-accent focus:outline-none focus:shadow-[0_0_0_3px_var(--ring)] aria-[invalid=true]:border-error';
	const textareaClass =
		'textarea h-auto min-h-11 w-full rounded-[var(--radius-field,0.75rem)] border-line bg-card px-3 py-[0.6rem] text-base text-ink transition-[border-color,background-color,box-shadow] duration-150 placeholder:text-muted placeholder:opacity-75 focus:border-accent focus:outline-none focus:shadow-[0_0_0_3px_var(--ring)]';
	const pairClass = 'grid grid-cols-[minmax(0,1fr)] items-start gap-[1.1rem] sm:grid-cols-2';
	const officialHint = $derived(
		[
			suggestion?.official == null
				? m.nmSuggestionNone()
				: m.nmSuggestionIs({ value: suggestion.official ? m.nmOfficial() : m.nmNotOfficial() }),
			m.nmOfficialFieldHint()
		].join(' ')
	);
</script>

<Field
	id="nm-display"
	label={m.nmFieldDisplayName()}
	error={hasNonLatin($form.displayName || $form.channelName)
		? m.nmDisplayNameNotLatin()
		: undefined}
	hint={m.nmFieldDisplayNameHint()}
>
	<input
		id="nm-display"
		name="displayName"
		class={inputClass}
		autocomplete="off"
		aria-describedby="nm-display-about"
		bind:value={$form.displayName}
	/>
</Field>
<Choice
	name="category"
	legend={m.nmCategory()}
	options={kinds}
	bind:value={$form.category}
	hint={kindHint}
/>
<Choice
	name="official"
	legend={m.nmOfficialField()}
	options={[
		{ value: '', label: m.nmAutomaticOption() },
		{ value: 'yes', label: m.nmOfficial() },
		{ value: 'no', label: m.nmNotOfficial() }
	]}
	bind:value={$form.official}
	hint={officialHint}
/>
<Field id="nm-description" label={m.nmFieldDescription()}>
	<textarea
		id="nm-description"
		name="description"
		rows="3"
		class={textareaClass}
		bind:value={$form.description}></textarea>
</Field>
<Choice
	name="reliability"
	legend={m.nmReliability()}
	options={['', ...RELIABILITY_SCORES.map(String)].map((value) => ({
		value,
		label: reliabilityText(value)
	}))}
	bind:value={$form.reliability}
/>
<div class={pairClass}>
	<Field id="nm-reliability-note" label={m.nmReliabilityReason()}>
		<input
			id="nm-reliability-note"
			name="reliabilityNote"
			class={inputClass}
			maxlength="300"
			autocomplete="off"
			bind:value={$form.reliabilityNote}
		/>
	</Field>
	<Field id="nm-rating" label={m.nmRating()}>
		<input
			id="nm-rating"
			name="rating"
			type="number"
			inputmode="numeric"
			class={inputClass}
			bind:value={$form.rating}
		/>
	</Field>
</div>
