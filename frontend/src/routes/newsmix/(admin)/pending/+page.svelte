<script lang="ts">
	/** What waits for a decision: a desk for moderators, one's own suggestions for everybody else. */
	import IconInbox from '~icons/lucide/inbox';
	import IconPlus from '~icons/lucide/plus';
	import { refreshAll } from '$app/navigation';
	import EmptyState from '#lib/EmptyState.svelte';
	import Notice from '#lib/Notice.svelte';
	import PageHeader from '#lib/PageHeader.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import ReviewDesk from '#lib/newsmix/review/ReviewDesk.svelte';
	import Submissions from '#lib/newsmix/review/Submissions.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const title = $derived(data.canModerate ? m.nmReviewTitle() : m.nmSubmissionsTitle());
	const text = $derived(data.canModerate ? m.nmReviewText() : m.nmSubmissionsText());

	/** Only without JavaScript: otherwise the answer is shown where the button was. */
	const ERRORS: Record<string, () => string> = {
		'not-found': m.nmReviewNotFound,
		'approve-failed': m.nmReviewApproveFailed,
		'approve-creation-failed': m.nmReviewCreationFailed
	};
	const failure = $derived(form && 'error' in form ? (ERRORS[form.error ?? '']?.() ?? null) : null);
</script>

<SeoHead {title} description={text} path="/newsmix/pending" />

<PageHeader {title} lead={text}>
	{#if !data.canModerate && data.mine.length}
		<a
			class="btn btn-primary h-auto min-h-11 flex-none rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 mt-4"
			href="/newsmix/channel/new"
		>
			<IconPlus class="size-4" aria-hidden="true" />{m.nmAddChannel()}
		</a>
	{/if}
</PageHeader>

{#if failure || data.loadError}
	<div class="mb-4 grid gap-3">
		{#if failure}<Notice text={failure} />{/if}
		{#if data.loadError}
			<Notice text={m.nmLoadError()}>
				<button
					type="button"
					class="btn btn-primary h-auto min-h-11 flex-none rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5 mt-2"
					onclick={() => refreshAll()}
				>
					{m.nmRetry()}
				</button>
			</Notice>
		{/if}
	</div>
{/if}

{#if !data.loadError}
	{#if data.canModerate}
		<ReviewDesk creations={data.creations} edits={data.edits} />
	{:else if data.mine.length}
		<Submissions list={data.mine} />
	{:else}
		<div>
			<EmptyState
				icon={IconInbox}
				title={m.nmSubmissionsEmptyTitle()}
				text={m.nmSubmissionsEmptyText()}
			>
				<a
					class="btn btn-primary h-auto min-h-11 flex-none rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
					href="/newsmix/channel/new"
				>
					<IconPlus class="size-4" aria-hidden="true" />{m.nmAddChannel()}
				</a>
			</EmptyState>
		</div>
	{/if}
{/if}
