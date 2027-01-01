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
		<p class="opens mt-[0.35rem] text-[0.85rem] text-muted [overflow-wrap:anywhere]">
			{m.litfassOpens()}
			<a
				href={draft.url}
				target="_blank"
				rel="noopener noreferrer"
				class="relative inline-flex items-center gap-[0.15rem] font-bold text-accent hover:underline after:absolute after:inset-[-0.8rem_-0.35rem] after:content-['']"
			>
				{shortLink(draft.url)}<IconArrowUpRight class="size-3.5" aria-hidden="true" />
			</a>
		</p>
	{/if}
</div>

<div class="emoji grid gap-3">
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
	<div
		class="picks grid gap-[0.35rem] [grid-template-columns:repeat(auto-fill,minmax(2.75rem,1fr))]"
		role="group"
		aria-label={m.litfassEmojiPick()}
	>
		{#each EMOJI as emoji (emoji)}
			<button
				type="button"
				aria-pressed={draft.emoji === emoji}
				class="min-h-11 rounded-xl border border-line text-[1.25rem] leading-none transition-[border-color,transform,scale] duration-150 ease-[ease] hover:border-accent motion-safe:active:scale-[0.94] aria-pressed:border-accent aria-pressed:bg-accent-soft motion-reduce:transition-none"
				onclick={() => (draft.emoji = emoji)}>{emoji}</button
			>
		{/each}
	</div>
</div>

<details bind:open={more}>
	<summary
		class="flex min-h-11 cursor-pointer items-center justify-between gap-3 border-t border-line pt-2 text-[0.9rem] font-bold text-strong list-none [&::-webkit-details-marker]:hidden"
	>
		{m.litfassExtras()}
		<IconChevronDown
			class={[
				'size-4 flex-none transition-transform duration-[180ms] ease-[ease] motion-reduce:transition-none',
				more && 'rotate-180'
			]}
			aria-hidden="true"
		/>
	</summary>
	<div
		class="extras grid gap-4 pt-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr))]"
	>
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
