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

<div
	class={[
		'grid grid-cols-[minmax(0,1fr)] gap-[0.9rem] scroll-mt-[calc(var(--site-header)+0.75rem)]',
		(open || done.length > 0) &&
			'lg:grid-cols-[19rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:items-start'
	]}
	bind:this={desk}
>
	{#if open}
		<nav class="lg:col-start-1" aria-label={m.nmDeskList()}>
			<p class="mb-2 text-[0.85rem] font-semibold text-muted">
				{m.nmDeskWaiting({ count: cases.length })}
			</p>
			<ol
				class="relative -m-[0.3rem] flex gap-2 overflow-x-auto p-[0.3rem] [scrollbar-width:none] scroll-smooth motion-reduce:scroll-auto lg:max-h-[70vh] lg:flex-col lg:overflow-x-hidden lg:overflow-y-auto lg:[scrollbar-width:thin]"
				bind:this={queue}
			>
				{#each cases as one (one.key)}
					<li class="flex-[0_0_min(15rem,78%)] lg:flex-none">
						<button
							type="button"
							class="flex min-h-[3.6rem] w-full items-center gap-[0.7rem] rounded-2xl border border-line bg-card px-[0.7rem] py-2 text-left transition-[border-color,background-color,transform] duration-150 ease-[ease] hover:border-accent active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none aria-[current=true]:border-accent aria-[current=true]:[background:linear-gradient(var(--accent-soft),var(--accent-soft)),var(--card)]"
							aria-current={one.key === open.key ? 'true' : undefined}
							onclick={() => pick(one)}
						>
							<ChannelAvatar
								name={one.name}
								username={one.username}
								avatarUrl={one.avatar}
								size="sm"
							/>
							<span class="grid min-w-0 leading-[1.35]">
								<strong class="truncate text-[0.95rem] font-bold text-strong">{one.name}</strong>
								<span class="flex flex-wrap items-center gap-x-[0.3rem] text-[0.78rem] text-muted">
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

	<div
		class="min-w-0 rounded-[1.1rem] border border-line bg-card px-4 pt-[0.6rem] pb-4 md:px-6 md:pt-3 md:pb-5 lg:col-start-2 lg:row-start-1 lg:row-span-2"
	>
		<div class="mb-[0.4rem] flex min-h-11 items-center justify-between gap-3">
			<p class="min-w-0 text-sm font-semibold leading-[1.35] text-ink" role="status">
				{#if said}
					{#key said}
						<span
							class="flex items-center gap-[0.4rem] [overflow-wrap:anywhere]"
							in:fly={{ y: prefersReducedMotion.current ? 0 : 6, duration: 180 }}
						>
							{#if said.ok}
								<IconCheck
									class="size-4 shrink-0 text-[color-mix(in_srgb,var(--color-success)_62%,var(--ink))]"
									aria-hidden="true"
								/>
							{:else}
								<IconCircleAlert
									class="size-4 shrink-0 text-[color-mix(in_srgb,var(--color-warning)_70%,var(--ink))]"
									aria-hidden="true"
								/>
							{/if}
							{said.text}
						</span>
					{/key}
				{/if}
			</p>
			{#if open && cases.length > 1}
				<div
					class="ml-auto -mr-2 flex flex-none items-center text-sm font-semibold tabular-nums text-muted"
				>
					<button
						type="button"
						class="grid size-11 place-items-center rounded-full text-strong transition-[background-color] duration-150 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
						aria-label={m.nmDeskPrev()}
						onclick={() => step(-1)}
					>
						<IconChevronLeft class="size-5" aria-hidden="true" />
					</button>
					<span>{m.nmDeskOf({ at: at + 1, count: cases.length })}</span>
					<button
						type="button"
						class="grid size-11 place-items-center rounded-full text-strong transition-[background-color] duration-150 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
						aria-label={m.nmDeskNext()}
						onclick={() => step(1)}
					>
						<IconChevronRight class="size-5" aria-hidden="true" />
					</button>
				</div>
			{/if}
		</div>

		{#if open}
			<div class="grid grid-cols-[minmax(0,1fr)] overflow-x-clip">
				{#key open.key}
					<div class="col-start-1 row-start-1 min-w-0" in:fly={slide(way)} out:fly={slide(-way)}>
						<CaseView one={open} />
					</div>
				{/key}
			</div>
			{#key open.key}
				<Decision bind:this={decision} one={open} ondecided={decided} ongone={gone} />
			{/key}
		{:else}
			<div class="grid justify-items-center gap-[0.35rem] px-4 pt-8 pb-10 text-center text-muted">
				<IconInbox class="size-9 text-accent" aria-hidden="true" />
				<h2 tabindex="-1" data-case class="text-[1.2rem] font-extrabold text-strong outline-none">
					{m.nmDeskClear()}
				</h2>
				<p>{m.nmDeskClearText()}</p>
				<a
					class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 mt-[0.9rem]"
					href="/newsmix">{m.nmDeskToList()}</a
				>
			</div>
		{/if}
	</div>

	{#if done.length}
		<section class="lg:col-start-1" aria-labelledby="nm-done">
			<h2 id="nm-done" class="text-[0.85rem] font-bold text-muted">{m.nmDeskVisit()}</h2>
			<ul class="mt-[0.3rem]">
				{#each done as one (one.key)}
					<li class="flex min-h-10 items-center gap-2 text-[0.9rem] font-semibold text-ink">
						{#if one.verdict === 'approved'}
							<IconCheck
								class="size-4 shrink-0 text-[color-mix(in_srgb,var(--color-success)_62%,var(--ink))]"
								aria-hidden="true"
							/>
						{:else}
							<IconX
								class="size-4 shrink-0 text-[color-mix(in_srgb,var(--color-error)_72%,var(--ink))]"
								aria-hidden="true"
							/>
						{/if}
						{#if one.href}<a
								class="min-w-0 py-[0.6rem] underline underline-offset-[0.2em] [overflow-wrap:anywhere]"
								href={one.href}>{one.name}</a
							>{:else}<span class="min-w-0 [overflow-wrap:anywhere]">{one.name}</span>{/if}
						<small class="ml-auto text-[0.78rem] font-medium text-muted">
							{one.verdict === 'approved' ? m.nmStatusApproved() : m.nmStatusRejected()}
						</small>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</div>
