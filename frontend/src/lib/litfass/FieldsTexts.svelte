<script lang="ts">
	/** The texts of an advert, one language at a time. The preview follows the language. */
	import IconCheck from '~icons/lucide/check';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import IconCopy from '~icons/lucide/copy';
	import IconSparkles from '~icons/lucide/sparkles';
	import IconTrash2 from '~icons/lucide/trash-2';
	import { m } from '#lib/paraglide/messages.js';
	import { roving } from '#lib/roving.js';
	import { toasts } from '#lib/toast.svelte.js';
	import {
		isStarted,
		LANGS,
		lengthOf,
		LIMITS,
		TEXT_FIELDS,
		validateDraft,
		type Draft,
		type TextKey
	} from './adForm.js';
	import Field from './Field.svelte';
	import { fieldId, LANG_NAMES } from './names.js';
	import type { AdText } from './types.js';

	let {
		draft = $bindable(),
		shown = $bindable(),
		problemOf
	}: {
		draft: Draft;
		shown: TextKey;
		problemOf: (field: string) => string;
	} = $props();

	const TABS: { id: TextKey; label: () => string }[] = [
		...LANGS.map((id) => ({ id, label: LANG_NAMES[id] })),
		{ id: 'ab', label: m.litfassAbVariant }
	];
	const errors = $derived(validateDraft(draft));
	const stateOf = (key: TextKey) =>
		!isStarted(draft[key])
			? 'empty'
			: TEXT_FIELDS.some((field) => errors[`${key}.${field}`])
				? 'open'
				: 'done';

	const locale = $derived(shown === 'ab' ? 'en' : shown);
	const ideas = $derived(m.litfassButtons({}, { locale }).split('|'));
	const count = (field: keyof AdText): [number, number] => [
		lengthOf(draft[shown][field]),
		LIMITS[field]
	];

	/** Fills what is still empty, with the name of a Telegram link as the title. */
	function suggest() {
		const name = /t\.me\/(?:s\/)?([A-Za-z0-9_]+)/.exec(draft.url)?.[1];
		const text = draft[shown];
		text.title ||= name ? `@${name}` : m.litfassSuggestTitle({}, { locale });
		text.body ||= m.litfassSuggestBody({}, { locale });
		text.cta ||= m.litfassSuggestCta({}, { locale });
	}

	function remove() {
		const key = shown;
		const before = { ...draft[key] };
		draft[key] = { title: '', body: '', cta: '' };
		toasts.show(m.litfassTextRemoved(), {
			action: {
				label: m.toastUndo(),
				run: () => {
					draft[key] = before;
					shown = key;
				}
			}
		});
	}
</script>

<div
	class="langs flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none]"
	role="tablist"
	aria-label={m.litfassTextLanguages()}
	{...{ focusgroup: 'tablist nomemory' }}
	{@attach roving()}
>
	{#each TABS as { id, label } (id)}
		{const state = $derived(stateOf(id))}
		<button
			type="button"
			role="tab"
			id="lf-text-{id}"
			aria-selected={shown === id}
			{...shown === id ? { focusgroupstart: true } : {}}
			onfocus={() => (shown = id)}
			onclick={() => (shown = id)}
			class={[
				'relative inline-flex min-h-11 flex-none items-center gap-[0.35rem] rounded-t-xl px-[0.85rem] text-[0.875rem] font-bold text-muted transition-[color] duration-150 ease-[ease] hover:text-strong focus-visible:[outline:2px_solid_var(--accent)] focus-visible:outline-offset-[-3px] aria-selected:text-strong max-[24rem]:px-[0.6rem] max-[24rem]:text-[0.82rem]',
				shown === id &&
					"after:absolute after:inset-x-0 after:bottom-0 after:border-b-[3px] after:border-accent after:content-['']"
			]}
		>
			{label()}
			{#if state === 'done'}
				<IconCheck class="size-4 [color:var(--good)]" aria-label={m.litfassTextDone()} />
			{:else if state === 'open'}
				<IconCircleAlert
					class="is-open size-4 [color:var(--doubt)]"
					aria-label={m.litfassTextOpen()}
				/>
			{/if}
		</button>
	{/each}
</div>

<div
	class="texts grid gap-4 motion-safe:[&>.field]:animate-[lf-text-in_180ms_ease-out]"
	role="tabpanel"
	aria-labelledby="lf-text-{shown}"
>
	{#if shown !== 'en'}
		<p class="about text-[0.85rem] text-muted">
			{shown === 'ab' ? m.litfassAbHint() : m.litfassTextOptional()}
		</p>
	{/if}
	{#key shown}
		<Field
			id={fieldId(`${shown}.title`)}
			label={m.litfassTitleLabel()}
			count={count('title')}
			error={problemOf(`${shown}.title`)}
		>
			{#snippet children(attributes)}
				<input
					{...attributes}
					name="{shown}.title"
					lang={locale}
					autocomplete="off"
					bind:value={draft[shown].title}
				/>
			{/snippet}
		</Field>
		<Field
			id={fieldId(`${shown}.body`)}
			label={m.litfassBodyLabel()}
			count={count('body')}
			error={problemOf(`${shown}.body`)}
		>
			{#snippet children(attributes)}
				<textarea
					{...attributes}
					name="{shown}.body"
					lang={locale}
					rows="3"
					bind:value={draft[shown].body}></textarea>
			{/snippet}
		</Field>
		<div class="cta grid gap-[0.6rem]">
			<Field
				id={fieldId(`${shown}.cta`)}
				label={m.litfassButtonLabel()}
				count={count('cta')}
				error={problemOf(`${shown}.cta`)}
			>
				{#snippet children(attributes)}
					<input
						{...attributes}
						name="{shown}.cta"
						lang={locale}
						autocomplete="off"
						bind:value={draft[shown].cta}
					/>
				{/snippet}
			</Field>
			<div
				class="ideas flex flex-wrap gap-2"
				role="group"
				aria-label={m.litfassButtonIdeas()}
				lang={locale}
			>
				{#each ideas as idea (idea)}
					<button
						type="button"
						class="chip relative inline-flex min-h-9 items-center gap-[0.45rem] rounded-full border border-line bg-card px-4 text-[0.85rem] font-bold text-strong transition-[border-color] duration-150 ease-[ease] hover:border-accent after:absolute after:inset-x-0 after:-inset-y-[0.35rem] after:content-[''] aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent"
						aria-pressed={draft[shown].cta === idea}
						onclick={() => (draft[shown].cta = idea)}>{idea}</button
					>
				{/each}
			</div>
		</div>
	{/key}

	<div class="tools flex flex-wrap gap-2">
		{#if shown !== 'en' && !isStarted(draft[shown]) && isStarted(draft.en)}
			<button
				type="button"
				class="tool relative inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-line bg-card px-4 text-[0.85rem] font-bold text-strong transition-[border-color] duration-150 ease-[ease] hover:border-accent"
				onclick={() => (draft[shown] = { ...draft.en })}
			>
				<IconCopy class="size-4" aria-hidden="true" />{m.litfassFromEnglish()}
			</button>
		{:else if shown !== 'ab' && TEXT_FIELDS.some((field) => !draft[shown][field].trim())}
			<button
				type="button"
				class="tool relative inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-line bg-card px-4 text-[0.85rem] font-bold text-strong transition-[border-color] duration-150 ease-[ease] hover:border-accent"
				onclick={suggest}
			>
				<IconSparkles class="size-4" aria-hidden="true" />{m.litfassSuggest()}
			</button>
		{/if}
		{#if shown !== 'en' && isStarted(draft[shown])}
			<button
				type="button"
				class="tool relative inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-line bg-card px-4 text-[0.85rem] font-bold text-strong transition-[border-color] duration-150 ease-[ease] hover:border-accent"
				onclick={remove}
			>
				<IconTrash2 class="size-4" aria-hidden="true" />{m.litfassRemoveText()}
			</button>
		{/if}
	</div>
</div>

<style>
	@keyframes -global-lf-text-in {
		from {
			opacity: 0;
		}
	}
</style>
