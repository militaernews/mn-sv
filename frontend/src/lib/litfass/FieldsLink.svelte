<script lang="ts">
	/** Where a click leads and what stands beside the text. */
	import { untrack } from 'svelte';
	import IconArrowUpRight from '~icons/lucide/arrow-up-right';
	import IconChevronDown from '~icons/lucide/chevron-down';
	import { m } from '#lib/paraglide/messages.js';
	import { linkOf, shortLink, validateDraft, type Draft } from './adForm.js';
	import Field from './Field.svelte';
	import { fieldId } from './names.js';

	let { draft = $bindable(), problemOf }: { draft: Draft; problemOf: (field: string) => string } =
		$props();

	const EMOJI = ['📰', '📣', '🗺️', '🛰️', '🎖️', '🎮', '💬', '🎓'];
	const complete = $derived(!validateDraft(draft).url);

	let more = $state(untrack(() => Boolean(draft.video || draft.taskChat)));
	$effect(() => {
		// A problem in a folded field would be impossible to find.
		if (problemOf('video') || problemOf('taskChat')) more = true;
	});
</script>

<div>
	<Field
		id={fieldId('url')}
		label={m.litfassLink()}
		hint={m.litfassLinkHint()}
		error={problemOf('url')}
	>
		{#snippet children(attributes)}
			<input
				{...attributes}
				name="url"
				type="url"
				inputmode="url"
				autocapitalize="off"
				spellcheck="false"
				required
				bind:value={draft.url}
				onchange={() => (draft.url = linkOf(draft.url))}
			/>
		{/snippet}
	</Field>
	{#if complete}
		<p class="opens">
			{m.litfassOpens()}
			<a href={draft.url} target="_blank" rel="noopener noreferrer">
				{shortLink(draft.url)}<IconArrowUpRight class="size-3.5" aria-hidden="true" />
			</a>
		</p>
	{/if}
</div>

<div class="emoji">
	<Field
		id={fieldId('emoji')}
		label={m.litfassEmoji()}
		hint={m.litfassEmojiHint()}
		error={problemOf('emoji')}
		optional
	>
		{#snippet children(attributes)}
			<input {...attributes} name="emoji" maxlength="24" bind:value={draft.emoji} />
		{/snippet}
	</Field>
	<div class="picks" role="group" aria-label={m.litfassEmojiPick()}>
		{#each EMOJI as emoji (emoji)}
			<button
				type="button"
				aria-pressed={draft.emoji === emoji}
				onclick={() => (draft.emoji = emoji)}>{emoji}</button
			>
		{/each}
	</div>
</div>

<details bind:open={more}>
	<summary>
		{m.litfassExtras()}
		<IconChevronDown class="size-4" aria-hidden="true" />
	</summary>
	<div class="extras">
		<Field
			id={fieldId('video')}
			label={m.litfassVideoField()}
			hint={m.litfassVideoHint()}
			error={problemOf('video')}
			optional
		>
			{#snippet children(attributes)}
				<input
					{...attributes}
					name="video"
					type="url"
					inputmode="url"
					autocapitalize="off"
					spellcheck="false"
					placeholder="https://t.me/channel/123"
					bind:value={draft.video}
				/>
			{/snippet}
		</Field>
		<Field
			id={fieldId('taskChat')}
			label={m.litfassTaskField()}
			hint={m.litfassTaskHint()}
			error={problemOf('taskChat')}
			optional
		>
			{#snippet children(attributes)}
				<input
					{...attributes}
					name="taskChat"
					autocapitalize="off"
					spellcheck="false"
					placeholder="@channel"
					bind:value={draft.taskChat}
				/>
			{/snippet}
		</Field>
	</div>
</details>

<style>
	.opens {
		margin-top: 0.35rem;
		font-size: 0.85rem;
		color: var(--muted);
		overflow-wrap: anywhere;
	}
	.opens a {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 0.15rem;
		font-weight: 700;
		color: var(--accent);
	}
	.opens a::after {
		content: '';
		position: absolute;
		inset: -0.8rem -0.35rem;
	}
	.opens a:hover {
		text-decoration: underline;
	}
	.emoji {
		display: grid;
		gap: 0.75rem;
	}
	.picks {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(2.75rem, 1fr));
		gap: 0.35rem;
	}
	.picks button {
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		font-size: 1.25rem;
		line-height: 1;
		transition:
			border-color 150ms ease,
			transform 150ms ease;
	}
	.picks button:hover {
		border-color: var(--accent);
	}
	.picks button:active {
		transform: scale(0.94);
	}
	.picks button[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	summary {
		display: flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		border-top: 1px solid var(--line);
		padding-top: 0.5rem;
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--strong);
		list-style: none;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary :global(svg) {
		flex: none;
		transition: transform 180ms ease;
	}
	details[open] summary :global(svg) {
		transform: rotate(180deg);
	}
	.extras {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
		gap: 1rem;
		padding-top: 0.75rem;
	}
	@media (prefers-reduced-motion: reduce) {
		.picks button,
		summary :global(svg) {
			transition: none;
		}
		.picks button:active {
			transform: none;
		}
	}
</style>
