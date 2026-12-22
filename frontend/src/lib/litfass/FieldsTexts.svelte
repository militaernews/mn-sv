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
	class="langs"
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
		>
			{label()}
			{#if state === 'done'}
				<IconCheck class="size-4" aria-label={m.litfassTextDone()} />
			{:else if state === 'open'}
				<IconCircleAlert class="size-4 is-open" aria-label={m.litfassTextOpen()} />
			{/if}
		</button>
	{/each}
</div>

<div class="texts" role="tabpanel" aria-labelledby="lf-text-{shown}">
	{#if shown !== 'en'}
		<p class="about">{shown === 'ab' ? m.litfassAbHint() : m.litfassTextOptional()}</p>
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
		<div class="cta">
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
			<div class="ideas" role="group" aria-label={m.litfassButtonIdeas()} lang={locale}>
				{#each ideas as idea (idea)}
					<button
						type="button"
						class="chip"
						aria-pressed={draft[shown].cta === idea}
						onclick={() => (draft[shown].cta = idea)}>{idea}</button
					>
				{/each}
			</div>
		</div>
	{/key}

	<div class="tools">
		{#if shown !== 'en' && !isStarted(draft[shown]) && isStarted(draft.en)}
			<button type="button" class="tool" onclick={() => (draft[shown] = { ...draft.en })}>
				<IconCopy class="size-4" aria-hidden="true" />{m.litfassFromEnglish()}
			</button>
		{:else if shown !== 'ab' && TEXT_FIELDS.some((field) => !draft[shown][field].trim())}
			<button type="button" class="tool" onclick={suggest}>
				<IconSparkles class="size-4" aria-hidden="true" />{m.litfassSuggest()}
			</button>
		{/if}
		{#if shown !== 'en' && isStarted(draft[shown])}
			<button type="button" class="tool" onclick={remove}>
				<IconTrash2 class="size-4" aria-hidden="true" />{m.litfassRemoveText()}
			</button>
		{/if}
	</div>
</div>

<style>
	.langs {
		display: flex;
		gap: 0.25rem;
		overflow-x: auto;
		border-bottom: 1px solid var(--line);
		scrollbar-width: none;
	}
	.langs button {
		position: relative;
		display: inline-flex;
		min-height: 2.75rem;
		flex: none;
		align-items: center;
		gap: 0.35rem;
		border-radius: 0.75rem 0.75rem 0 0;
		padding: 0 0.85rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--muted);
		transition: color 150ms ease;
	}
	.langs button:hover {
		color: var(--strong);
	}
	.langs button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -3px;
	}
	.langs button[aria-selected='true'] {
		color: var(--strong);
	}
	.langs :global(svg) {
		color: var(--good);
	}
	.langs :global(.is-open) {
		color: var(--doubt);
	}
	.langs button[aria-selected='true']::after {
		content: '';
		position: absolute;
		inset: auto 0 0;
		border-bottom: 3px solid var(--accent);
	}
	.texts {
		display: grid;
		gap: 1rem;
	}
	.about {
		font-size: 0.85rem;
		color: var(--muted);
	}
	.cta {
		display: grid;
		gap: 0.6rem;
	}
	.ideas,
	.tools {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.chip,
	.tool {
		position: relative;
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0 1rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	.chip {
		min-height: 2.25rem;
	}
	.chip::after {
		content: '';
		position: absolute;
		inset: -0.35rem 0;
	}
	.chip:hover,
	.tool:hover {
		border-color: var(--accent);
	}
	.chip[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent);
	}
	@media (prefers-reduced-motion: no-preference) {
		.texts > :global(.field) {
			animation: text-in 180ms ease-out;
		}
	}
	@keyframes text-in {
		from {
			opacity: 0;
		}
	}
	@media (max-width: 24rem) {
		.langs button {
			padding-inline: 0.6rem;
			font-size: 0.82rem;
		}
	}
</style>
