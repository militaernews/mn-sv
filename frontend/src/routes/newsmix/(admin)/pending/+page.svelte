<script lang="ts">
	/** What waits for a decision: a desk for moderators, one's own suggestions for everybody else. */
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import IconInbox from '~icons/lucide/inbox';
	import IconPlus from '~icons/lucide/plus';
	import { refreshAll } from '$app/navigation';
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

<header>
	<div>
		<h1 class="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
		<p>{text}</p>
	</div>
	{#if !data.canModerate && data.mine.length}
		<a class="nm-pill is-strong" href="/newsmix/channel/new">
			<IconPlus class="size-4" aria-hidden="true" />{m.nmAddChannel()}
		</a>
	{/if}
</header>

{#if failure}
	<p class="sorry" role="alert"><IconCircleAlert class="size-5" aria-hidden="true" />{failure}</p>
{/if}

{#if data.loadError}
	<div class="sorry" role="alert">
		<IconCircleAlert class="size-5" aria-hidden="true" />
		<p>{m.nmLoadError()}</p>
		<button type="button" class="nm-pill is-strong" onclick={() => refreshAll()}>
			{m.nmRetry()}
		</button>
	</div>
{:else if data.canModerate}
	<ReviewDesk creations={data.creations} edits={data.edits} />
{:else if data.mine.length}
	<Submissions list={data.mine} />
{:else}
	<div class="none">
		<IconInbox class="size-9" aria-hidden="true" />
		<h2>{m.nmSubmissionsEmptyTitle()}</h2>
		<p>{m.nmSubmissionsEmptyText()}</p>
		<a class="nm-pill is-strong" href="/newsmix/channel/new">
			<IconPlus class="size-4" aria-hidden="true" />{m.nmAddChannel()}
		</a>
	</div>
{/if}

<style>
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem 1.5rem;
		margin-bottom: 1rem;
	}
	header p {
		margin-top: 0.25rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.sorry {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		margin-bottom: 1rem;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		padding: 1rem 1.25rem;
		color: var(--strong);
	}
	.sorry p {
		min-width: 0;
		flex: 1 1 14rem;
	}
	.none {
		display: grid;
		justify-items: center;
		gap: 0.35rem;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		padding: 2.5rem 1.25rem;
		text-align: center;
		color: var(--muted);
	}
	.none > :global(svg) {
		color: var(--accent);
	}
	.none h2 {
		font-size: 1.2rem;
		font-weight: 800;
		color: var(--strong);
	}
	.none p {
		max-width: 26rem;
		font-size: 0.9375rem;
		text-wrap: balance;
	}
	.none a {
		margin-top: 0.9rem;
	}
</style>
