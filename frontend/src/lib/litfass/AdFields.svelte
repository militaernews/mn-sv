<script lang="ts">
	/** The advert form in parts, so a new advert goes one step at a time and an existing one
	 *  shows all of them. A problem shows once its field was changed and left, or for all fields
	 *  with `strict`, after somebody tried to go on. */
	import IconCalendarClock from '~icons/lucide/calendar-clock';
	import IconLanguages from '~icons/lucide/languages';
	import IconLink from '~icons/lucide/link';
	import IconPalette from '~icons/lucide/palette';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DRAFT_STEPS,
		validateDraft,
		type Draft,
		type DraftStep,
		type TextKey
	} from './adForm.js';
	import FieldsLink from './FieldsLink.svelte';
	import FieldsLook from './FieldsLook.svelte';
	import FieldsPlan from './FieldsPlan.svelte';
	import FieldsTexts from './FieldsTexts.svelte';
	import { t } from './i18n.js';
	import Panel from './Panel.svelte';

	let {
		draft = $bindable(),
		shown = $bindable(),
		parts = DRAFT_STEPS,
		strict = false,
		stars,
		activated
	}: {
		draft: Draft;
		/** The text being written: a language or `ab`. */
		shown: TextKey;
		parts?: readonly DraftStep[];
		strict?: boolean;
		stars?: number;
		activated?: boolean;
	} = $props();

	const touched = $state<Record<string, boolean>>({});
	const errors = $derived(validateDraft(draft));
	const problemOf = (field: string) =>
		errors[field] && (strict || touched[field]) ? t(errors[field]) : '';
</script>

<div
	class="parts"
	onchange={(event) => {
		const { name } = event.target as HTMLInputElement;
		if (name) touched[name] = true;
	}}
>
	{#if parts.includes('link')}
		<Panel
			id="lf-link"
			icon={IconLink}
			title={m.litfassSectionLink()}
			text={m.litfassSectionLinkHint()}
		>
			<FieldsLink bind:draft {problemOf} />
		</Panel>
	{/if}
	{#if parts.includes('texts')}
		<Panel
			id="lf-texts"
			icon={IconLanguages}
			title={m.litfassSectionTexts()}
			text={m.litfassSectionTextsHint()}
		>
			<FieldsTexts bind:draft bind:shown {problemOf} />
		</Panel>
	{/if}
	{#if parts.includes('look')}
		<Panel
			id="lf-look"
			icon={IconPalette}
			title={m.litfassSectionLook()}
			text={m.litfassSectionLookHint()}
		>
			<FieldsLook bind:draft {problemOf} />
		</Panel>
	{/if}
	{#if parts.includes('plan')}
		<Panel
			id="lf-plan"
			icon={IconCalendarClock}
			title={m.litfassSectionSchedule()}
			text={m.litfassSectionScheduleHint()}
		>
			<FieldsPlan bind:draft {problemOf} {stars} {activated} />
		</Panel>
	{/if}
</div>

<style>
	.parts {
		display: grid;
		min-width: 0;
		gap: 1rem;
	}
</style>
