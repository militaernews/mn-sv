<script lang="ts">
	/** Short links: make one, find it again and see which ones get clicked. */
	import { tick } from 'svelte';
	import { refreshAll } from '$app/navigation';
	import { enhance } from '$app/forms';
	import { localeState } from '#lib/locale.svelte.js';
	import Ask from '#lib/litfass/Ask.svelte';
	import Failed from '#lib/litfass/Failed.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { toasts } from '#lib/toast.svelte.js';
	import LinkFigures from './LinkFigures.svelte';
	import LinkForm from './LinkForm.svelte';
	import LinkList from './LinkList.svelte';
	import type { LinkAnswer, LinkStats, ShortLink } from './types.js';

	let {
		links: linksPending,
		stats: statsPending,
		form
	}: {
		/** The viewer's links and the figures of the team, streamed by the server load. */
		links: Promise<ShortLink[]>;
		stats: Promise<LinkStats>;
		form: LinkAnswer;
	} = $props();

	// The last answer stays while a reload is under way, so the list never flashes back to its
	// placeholder.
	let links = $state.raw<ShortLink[]>();
	let stats = $state.raw<LinkStats>();
	let linksFailed = $state(false);
	let statsFailed = $state(false);
	$effect(() => {
		let live = true;
		linksPending.then(
			(value) => live && ((links = value), (linksFailed = false)),
			() => live && (linksFailed = true)
		);
		statsPending.then(
			(value) => live && ((stats = value), (statsFailed = false)),
			() => live && (statsFailed = true)
		);
		return () => (live = false);
	});

	let asking = $state(false);
	async function again() {
		asking = true;
		await refreshAll();
		asking = false;
	}

	const ERRORS: Record<string, () => string> = {
		fwdInvalidUrl: m.fwdInvalidUrl,
		fwdNotYours: m.fwdNotYours
	};
	const wordsOf = (error: string) => (ERRORS[error] ?? m.fwdError)();

	let question = $state<Ask>();
	let deletion = $state<HTMLFormElement>();
	let doomed = $state(0);
	let gone = $state<number[]>([]);
	async function remove(link: ShortLink) {
		const answer = await question?.ask({
			title: m.fwdDeleteTitle({ title: link.title }),
			text: m.fwdDeleteText(),
			stay: m.fwdCancel(),
			answers: [{ value: 'delete', label: m.fwdDelete(), tone: 'bad' }]
		});
		if (answer !== 'delete') return;
		doomed = link.id;
		await tick();
		deletion?.requestSubmit();
	}
</script>

<div class="work">
	<div class="own">
		<LinkForm {links} {form} {wordsOf} />
		{#if linksFailed && !links}
			<Failed text={m.fwdLoadError()} busy={asking} retry={again} />
		{:else}
			<LinkList links={links?.filter(({ id }) => !gone.includes(id))} {stats} onremove={remove} />
		{/if}
	</div>
	<aside>
		{#if statsFailed && !stats}
			<Failed text={m.fwdStatsError()} busy={asking} retry={again} />
		{:else}
			<LinkFigures {stats} locale={localeState.value} />
		{/if}
	</aside>
</div>

<form
	bind:this={deletion}
	hidden
	method="POST"
	action="?/delete"
	use:enhance={() => {
		const id = doomed;
		gone = [...gone, id];
		return async ({ result, update }) => {
			if (result.type === 'success') toasts.show(m.fwdDeleted());
			else {
				gone = gone.filter((one) => one !== id);
				const error = result.type === 'failure' ? String(result.data?.error) : '';
				toasts.show(wordsOf(error), { tone: 'error' });
			}
			await update();
			// The row that had the focus is gone.
			if (document.activeElement === document.body)
				document.getElementById('fwd-own-title')?.focus();
		};
	}}
>
	<input type="hidden" name="id" value={doomed} />
</form>
<Ask bind:this={question} />

<style>
	.work {
		display: grid;
		gap: 1.25rem;
	}
	.own {
		display: grid;
		min-width: 0;
		align-content: start;
		gap: 1.25rem;
	}
	aside {
		min-width: 0;
	}
	@media (min-width: 64rem) {
		.work {
			grid-template-columns: minmax(0, 1fr) 23rem;
			align-items: start;
			gap: 1.75rem;
		}
	}
</style>
