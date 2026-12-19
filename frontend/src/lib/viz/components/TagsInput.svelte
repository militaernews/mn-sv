<script lang="ts">
	import IconTag from '~icons/lucide/tag';
	import IconX from '~icons/lucide/x';

	interface Props {
		tags: string[];
		tagInput: string;
		tagInputElement: HTMLInputElement;
		onAddTag: () => void;
		onRemoveTag: (tag: string) => void;
		onTagKeydown: (e: KeyboardEvent) => void;
		invalid?: boolean;
	}
	let {
		tags,
		tagInput = $bindable(),
		tagInputElement = $bindable(),
		onAddTag,
		onRemoveTag,
		onTagKeydown,
		invalid = false
	}: Props = $props();
</script>

<!-- The whole field is one pill: tag chips, then the text input. Enter or a
     comma turns the typed text into another chip (handled by the parent). -->
<div
	class="flex min-h-12 w-full flex-wrap items-center gap-1.5 rounded-2xl field-control px-3 py-1.5"
	style={invalid
		? 'border-color: var(--color-error); box-shadow: 0 0 0 3px color-mix(in oklab, var(--color-error) 20%, transparent)'
		: undefined}
>
	{#each tags as tag (tag)}
		<button
			type="button"
			onclick={() => onRemoveTag(tag)}
			class="badge badge-sm gap-1 rounded-full border-0 bg-primary/15 py-2.5 pr-1.5 pl-2.5 font-medium text-[var(--strong)] flinch transition-colors hover:bg-error hover:text-error-content"
			aria-label="Remove tag {tag}"
		>
			{tag}
			<IconX class="size-3" aria-hidden="true" />
		</button>
	{/each}
	<div class="flex min-w-40 flex-1 items-center gap-2">
		{#if tags.length === 0}
			<IconTag class="size-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
		{/if}
		<input
			bind:this={tagInputElement}
			bind:value={tagInput}
			onkeydown={onTagKeydown}
			onblur={onAddTag}
			name="tags"
			aria-label="Add tags to search"
			aria-invalid={invalid ? 'true' : undefined}
			placeholder={tags.length === 0
				? 'Search by keyword - e.g. tank, drone, Kharkiv'
				: 'Add another tag'}
			class="min-w-0 flex-1 border-none bg-transparent py-2 text-sm text-[var(--ink)] outline-none placeholder:text-[var(--muted)]/70"
		/>
	</div>
	{#if tags.length > 0}
		<button
			type="button"
			class="rounded-full p-1.5 text-[var(--muted)] transition-colors hover:bg-error/10 hover:text-error"
			onclick={() => tags.forEach((tag) => onRemoveTag(tag))}
			aria-label="Clear all tags"
			title="Clear all tags"
		>
			<IconX class="size-3.5" aria-hidden="true" />
		</button>
	{:else}
		<kbd
			class="kbd hidden h-6 border border-[var(--line)] bg-transparent text-[0.65rem] text-[var(--muted)] sm:inline-flex"
			>↵</kbd
		>
	{/if}
</div>
