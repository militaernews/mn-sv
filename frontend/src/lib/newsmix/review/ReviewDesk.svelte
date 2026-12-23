<script lang="ts">
	/** The desk of a moderator: what waits on one side, the open suggestion on the other. After an
	 *  answer the next one moves up, so the queue can be worked off without going back to a list. */
	import { onMount, tick } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fly } from 'svelte/transition';
	import { page } from '$app/state';
	import { refreshAll } from '$app/navigation';
	import IconCheck from '~icons/lucide/check';
	import IconChevronLeft from '~icons/lucide/chevron-left';
	import IconChevronRight from '~icons/lucide/chevron-right';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import IconInbox from '~icons/lucide/inbox';
	import IconPenLine from '~icons/lucide/pen-line';
	import IconPlus from '~icons/lucide/plus';
	import IconX from '~icons/lucide/x';
	import { ago } from '#lib/convert/time.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { keepInUrl } from '#lib/navigate.js';
	import { m } from '#lib/paraglide/messages.js';
	import { pageKey, shortcuts } from '#lib/shortcuts.svelte.js';
	import ChannelAvatar from '../components/ChannelAvatar.svelte';
	import {
		casesOf,
		nextAfter,
		type Case,
		type Creation,
		type Edit,
		type Verdict
	} from './cases.js';
	import CaseView from './CaseView.svelte';
	import Decision from './Decision.svelte';

	interface Props {
		creations: Creation[];
		edits: Edit[];
	}
	let { creations, edits }: Props = $props();

	interface Done {
		key: string;
		name: string;
		verdict: Verdict;
		/** Where the channel can be looked at now. */
		href: string | null;
	}
	/** Answered in this visit. They leave the queue at once, before the server sends the new one. */
	let done = $state.raw<Done[]>([]);
	const cases = $derived(
		casesOf(creations, edits).filter((one) => !done.some((other) => other.key === one.key))
	);

	let openKey = $state(page.url.searchParams.get('open') ?? '');
	const at = $derived(
		Math.max(
			0,
			cases.findIndex((one) => one.key === openKey)
		)
	);
	const open = $derived(cases.at(at) ?? null);
	$effect(() => keepInUrl({ open: [open?.key ?? '', cases[0]?.key ?? ''] }));

	/** Which way the suggestions move: 1 to the next one, -1 back. */
	let way = $state(1);
	const slide = (from: number) => ({
		x: prefersReducedMotion.current ? 0 : 36 * from,
		duration: prefersReducedMotion.current ? 0 : 190
	});

	/** What just happened, for everybody to read. */
	let said = $state<{ text: string; ok: boolean } | null>(null);
	let desk = $state<HTMLElement>();
	let decision = $state<Decision>();
	let queue = $state<HTMLElement>();

	async function show(key: string, focus: boolean) {
		openKey = key;
		await tick();
		if (focus) {
			desk
				?.querySelector<HTMLElement>('[data-case]:not([inert] *)')
				?.focus({ preventScroll: true });
			// The next suggestion starts at its top, however far down the last one was read.
			if (desk && desk.getBoundingClientRect().top < 0) desk.scrollIntoView({ block: 'start' });
		}
		reveal();
	}
	/** Brings the open suggestion into view where the queue is a strip. */
	function reveal(behavior: ScrollBehavior = 'auto') {
		const chip = queue?.querySelector<HTMLElement>('[aria-current]');
		if (!queue || !chip || queue.scrollWidth <= queue.clientWidth) return;
		const left = chip.offsetLeft - (queue.clientWidth - chip.offsetWidth) / 2;
		queue.scrollTo({ left, behavior });
	}
	onMount(() => reveal('instant'));

	function step(by: number) {
		const next = cases.at((at + by + cases.length) % cases.length);
		if (!next || cases.length < 2) return;
		way = by;
		void show(next.key, true);
	}

	function pick(one: Case) {
		way = cases.indexOf(one) >= at ? 1 : -1;
		void show(one.key, false);
	}

	async function decided(verdict: Verdict) {
		if (!open) return;
		const { key, name, item, kind } = open;
		const keys = cases.map((one) => one.key);
		const next = nextAfter(
			keys,
			keys.filter((other) => other !== key),
			key
		);
		way = 1;
		done = [
			{
				key,
				name,
				verdict,
				href:
					item.channelId !== null && (kind === 'edit' || verdict === 'approved')
						? `/newsmix/channel/${item.channelId}`
						: null
			},
			...done
		];
		said =
			verdict === 'approved'
				? { text: m.nmDeskSaidApproved({ name }), ok: true }
				: { text: m.nmDeskSaidRejected({ name }), ok: true };
		await show(next ?? '', true);
		// Not the `update()` of the form: it would take the focus off the next suggestion again.
		await refreshAll();
	}

	async function gone() {
		const before = cases.map((one) => one.key);
		const key = open?.key ?? '';
		said = { text: m.nmReviewNotFound(), ok: false };
		await refreshAll();
		const left = cases.map((one) => one.key);
		way = 1;
		await show(nextAfter(before, left, key) ?? '', true);
	}

	$effect(() =>
		shortcuts.register([
			{ keys: ['J'], label: m.nmDeskNext },
			{ keys: ['K'], label: m.nmDeskPrev },
			{ keys: ['A'], label: m.nmApprove },
			{ keys: ['R'], label: m.nmReject }
		])
	);
	function press(event: KeyboardEvent) {
		if (!open || event.repeat) return;
		const run: Record<string, () => void> = {
			j: () => step(1),
			k: () => step(-1),
			a: () => decision?.ask('approved'),
			r: () => decision?.ask('rejected')
		};
		const act = run[pageKey(event) ?? ''];
		if (!act) return;
		event.preventDefault();
		act();
	}
</script>

<svelte:window onkeydown={press} />

<div class="desk" bind:this={desk}>
	{#if open}
		<nav class="waiting" aria-label={m.nmDeskList()}>
			<p class="count">{m.nmDeskWaiting({ count: cases.length })}</p>
			<ol bind:this={queue}>
				{#each cases as one (one.key)}
					<li>
						<button
							type="button"
							aria-current={one.key === open.key ? 'true' : undefined}
							onclick={() => pick(one)}
						>
							<ChannelAvatar
								name={one.name}
								username={one.username}
								avatarUrl={one.avatar}
								size="sm"
							/>
							<span class="about">
								<strong>{one.name}</strong>
								<span>
									{#if one.kind === 'creation'}
										<IconPlus class="size-3.5" aria-hidden="true" />{m.nmKindCreation()}
									{:else}
										<IconPenLine class="size-3.5" aria-hidden="true" />{m.nmKindEdit()}
									{/if}
									{#if one.sent}
										<span aria-hidden="true">·</span>
										{ago(one.sent, Date.now(), localeState.value)}
									{/if}
								</span>
							</span>
						</button>
					</li>
				{/each}
			</ol>
		</nav>
	{/if}

	<div class="sheet">
		<div class="top">
			<p class={['said', said && !said.ok && 'is-warning']} role="status">
				{#if said}
					{#key said}
						<span in:fly={{ y: prefersReducedMotion.current ? 0 : 6, duration: 180 }}>
							{#if said.ok}
								<IconCheck class="size-4" aria-hidden="true" />
							{:else}
								<IconCircleAlert class="size-4" aria-hidden="true" />
							{/if}
							{said.text}
						</span>
					{/key}
				{/if}
			</p>
			{#if open && cases.length > 1}
				<div class="turn">
					<button type="button" aria-label={m.nmDeskPrev()} onclick={() => step(-1)}>
						<IconChevronLeft class="size-5" aria-hidden="true" />
					</button>
					<span>{m.nmDeskOf({ at: at + 1, count: cases.length })}</span>
					<button type="button" aria-label={m.nmDeskNext()} onclick={() => step(1)}>
						<IconChevronRight class="size-5" aria-hidden="true" />
					</button>
				</div>
			{/if}
		</div>

		{#if open}
			<div class="pile">
				{#key open.key}
					<div in:fly={slide(way)} out:fly={slide(-way)}>
						<CaseView one={open} />
					</div>
				{/key}
			</div>
			{#key open.key}
				<Decision bind:this={decision} one={open} ondecided={decided} ongone={gone} />
			{/key}
		{:else}
			<div class="clear">
				<IconInbox class="size-9" aria-hidden="true" />
				<h2 tabindex="-1" data-case>{m.nmDeskClear()}</h2>
				<p>{m.nmDeskClearText()}</p>
				<a class="nm-pill" href="/newsmix">{m.nmDeskToList()}</a>
			</div>
		{/if}
	</div>

	{#if done.length}
		<section class="done" aria-labelledby="nm-done">
			<h2 id="nm-done">{m.nmDeskVisit()}</h2>
			<ul>
				{#each done as one (one.key)}
					<li>
						{#if one.verdict === 'approved'}
							<IconCheck class="yes size-4" aria-hidden="true" />
						{:else}
							<IconX class="no size-4" aria-hidden="true" />
						{/if}
						{#if one.href}<a href={one.href}>{one.name}</a>{:else}<span>{one.name}</span>{/if}
						<small>
							{one.verdict === 'approved' ? m.nmStatusApproved() : m.nmStatusRejected()}
						</small>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</div>

<style>
	.desk {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.9rem;
		scroll-margin-top: calc(var(--site-header, 3.5rem) + 0.75rem);
	}
	.count {
		margin-bottom: 0.5rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--muted);
	}
	/* On a phone the queue is a strip above the suggestion. */
	ol {
		position: relative;
		display: flex;
		gap: 0.5rem;
		overflow-x: auto;
		margin: -0.3rem;
		padding: 0.3rem;
		scrollbar-width: none;
		scroll-behavior: smooth;
	}
	ol li {
		flex: 0 0 min(15rem, 78%);
	}
	ol button {
		display: flex;
		width: 100%;
		min-height: 3.6rem;
		align-items: center;
		gap: 0.7rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.5rem 0.7rem;
		text-align: left;
		transition:
			border-color 150ms ease,
			background-color 150ms ease,
			transform 150ms ease;
	}
	ol button:hover {
		border-color: var(--accent);
	}
	ol button:active {
		transform: scale(0.985);
	}
	ol button[aria-current] {
		border-color: var(--accent);
		background: linear-gradient(var(--accent-soft), var(--accent-soft)), var(--card);
	}
	.about {
		display: grid;
		min-width: 0;
		line-height: 1.35;
	}
	.about strong {
		overflow: hidden;
		font-size: 0.95rem;
		font-weight: 700;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--strong);
	}
	.about > span {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		column-gap: 0.3rem;
		font-size: 0.78rem;
		color: var(--muted);
	}
	.sheet {
		min-width: 0;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		padding: 0.6rem 1rem 1rem;
	}
	.top {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		margin-bottom: 0.4rem;
	}
	.said {
		min-width: 0;
		font-size: 0.875rem;
		font-weight: 600;
		line-height: 1.35;
		color: var(--ink);
	}
	.said > span {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		overflow-wrap: anywhere;
	}
	.said :global(svg) {
		flex: none;
		color: color-mix(in srgb, var(--color-success) 62%, var(--ink));
	}
	.said.is-warning :global(svg) {
		color: color-mix(in srgb, var(--color-warning) 70%, var(--ink));
	}
	.turn {
		display: flex;
		flex: none;
		align-items: center;
		margin-left: auto;
		margin-right: -0.5rem;
		font-size: 0.875rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.turn button {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		place-items: center;
		border-radius: 999px;
		color: var(--strong);
		transition: background-color 150ms ease;
	}
	.turn button:hover {
		background: var(--accent-soft);
	}
	ol button:focus-visible,
	.turn button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	/* The leaving and the arriving suggestion share one place. */
	.pile {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		overflow-x: clip;
	}
	.pile > div {
		grid-area: 1 / 1;
		min-width: 0;
	}
	.clear {
		display: grid;
		justify-items: center;
		gap: 0.35rem;
		padding: 2rem 1rem 2.5rem;
		text-align: center;
		color: var(--muted);
	}
	.clear > :global(svg) {
		color: var(--accent);
	}
	.clear h2 {
		font-size: 1.2rem;
		font-weight: 800;
		color: var(--strong);
		outline: none;
	}
	.clear a {
		margin-top: 0.9rem;
	}
	.done h2 {
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--muted);
	}
	.done ul {
		margin-top: 0.3rem;
	}
	.done li {
		display: flex;
		min-height: 2.5rem;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink);
	}
	.done li :global(.yes) {
		flex: none;
		color: color-mix(in srgb, var(--color-success) 62%, var(--ink));
	}
	.done li :global(.no) {
		flex: none;
		color: color-mix(in srgb, var(--color-error) 72%, var(--ink));
	}
	.done :is(a, li > span) {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.done a {
		padding-block: 0.6rem;
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.done small {
		margin-left: auto;
		font-size: 0.78rem;
		font-weight: 500;
		color: var(--muted);
	}
	@media (width >= 48rem) {
		.sheet {
			padding: 0.75rem 1.5rem 1.25rem;
		}
	}
	@media (width >= 64rem) {
		.desk:has(> .waiting, > .done) {
			grid-template-columns: 19rem minmax(0, 1fr);
			grid-template-rows: auto 1fr;
			align-items: start;
		}
		.sheet {
			grid-column: 2;
			grid-row: 1 / span 2;
		}
		.waiting,
		.done {
			grid-column: 1;
		}
		ol {
			max-height: 70vh;
			flex-direction: column;
			overflow: hidden auto;
			scrollbar-width: thin;
		}
		ol li {
			flex: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		ol {
			scroll-behavior: auto;
		}
		ol button {
			transition: none;
		}
	}
</style>
