<script lang="ts">
	/** An existing advert: whether it is shown, what it brought in and everything to change. */
	import { tick } from 'svelte';
	import { beforeNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconCheck from '~icons/lucide/check';
	import IconRotateCw from '~icons/lucide/rotate-cw';
	import IconTrash2 from '~icons/lucide/trash-2';
	import IconUndo2 from '~icons/lucide/undo-2';
	import SeoHead from '#lib/SeoHead.svelte';
	import { formatDate } from '#lib/date.js';
	import AdFields from '#lib/litfass/AdFields.svelte';
	import {
		addDays,
		asAd,
		changedFields,
		DRAFT_STEPS,
		emptyDraft,
		fromAd,
		taskOf,
		validateDraft,
		type Draft,
		type TextKey
	} from '#lib/litfass/adForm.js';
	import { adState, lead, pictureOf, switching, titleOf } from '#lib/litfass/adList.js';
	import AdPreview from '#lib/litfass/AdPreview.svelte';
	import { call, LitfassError, problem, saveAd } from '#lib/litfass/api.js';
	import Ask from '#lib/litfass/Ask.svelte';
	import Gate from '#lib/litfass/Gate.svelte';
	import { t } from '#lib/litfass/i18n.js';
	import { fieldId, fieldName, STEP_NAMES } from '#lib/litfass/names.js';
	import Page from '#lib/litfass/Page.svelte';
	import StateChip from '#lib/litfass/StateChip.svelte';
	import Switch from '#lib/litfass/Switch.svelte';
	import type { ManagedAd, Me, Stats } from '#lib/litfass/types.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { modKey, shortcuts } from '#lib/shortcuts.svelte.js';
	import { toasts } from '#lib/toast.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const id = $derived(page.params.id ?? '');
	const DAYS = 30;

	/** The advert as the server has it, and its form. */
	let ad = $state.raw<ManagedAd>();
	let saved = $state.raw<Draft>(emptyDraft());
	let draft = $state<Draft>(emptyDraft());
	let shown = $state<TextKey>('en');
	const changed = $derived(ad ? changedFields(draft, saved) : []);

	let failure = $state.raw<unknown>();
	let error = $state('');
	let strict = $state(false);
	let busy = $state(false);
	let question = $state<Ask>();

	// Balance and figures are extras, so their failure is no error of this page.
	let me = $state.raw<Me>();
	let stats = $state.raw<Stats>();

	async function load(which: string) {
		failure = undefined;
		try {
			const answer = await call<{ ad: ManagedAd }>('get_ad', { id: which });
			saved = fromAd(answer.ad);
			draft = fromAd(answer.ad);
			ad = answer.ad;
		} catch (cause) {
			failure = cause;
			return;
		}
		// The overview links to the part that needs a change, and that part is only here now.
		await tick();
		const part = page.url.hash && document.getElementById(page.url.hash.slice(1));
		if (!part) return;
		part.scrollIntoView();
		part.focus({ preventScroll: true });
	}
	$effect(() => {
		if (!data.signedIn || !data.configured) return;
		void load(id);
		call<Me>('me').then(
			(answer) => (me = answer),
			() => {}
		);
		call<{ stats: Stats }>('stats', { days: DAYS }).then(
			(answer) => (stats = answer.stats),
			() => {}
		);
	});

	const locale = $derived(localeState.value);
	const title = $derived((ad && titleOf(ad, locale)) || m.litfassNoTitle());
	const status = $derived(ad && adState(ad));
	const when = $derived.by(() => {
		if (status === 'scheduled') return m.litfassNoticeStarts({ date: formatDate(ad!.start) });
		if (status === 'unfinished') return m.litfassNoticeUnfinished();
		return ad?.end ? m.litfassNoticeEnds({ date: formatDate(addDays(ad.end, -1)) }) : '';
	});
	const result = $derived(stats?.ads.find((row) => row.id === id));
	const ahead = $derived(result && stats ? lead(result, stats.ctr) : null);
	const variants = $derived(result?.variants);
	const number = $derived(new Intl.NumberFormat(locale));
	const percent = $derived(
		new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 })
	);

	async function save(): Promise<boolean> {
		if (busy) return false;
		const [first] = Object.keys(validateDraft(draft));
		if (first) {
			strict = true;
			const text = /^(en|de|uk|ab)\./.exec(first)?.[1];
			if (text) shown = text as TextKey;
			await tick();
			document.getElementById(fieldId(first))?.focus();
			return false;
		}
		busy = true;
		error = '';
		const next = $state.snapshot(draft);
		try {
			const { taskSaved } = await saveAd(next, { id, task: taskOf(saved) });
			// A task the server refused stays among the changes that are not saved.
			saved = taskSaved ? next : { ...next, taskChat: saved.taskChat };
			ad = { ...ad!, ...asAd(next, id), paid: next.paid };
			strict = false;
			if (taskSaved) toasts.show(m.litfassUpdatedAdvert());
			else error = m.litfassTaskNotSaved();
			return taskSaved;
		} catch (cause) {
			error = problem(cause, t);
			return false;
		} finally {
			busy = false;
		}
	}

	function discard() {
		const before = $state.snapshot(draft);
		draft = structuredClone(saved);
		strict = false;
		error = '';
		toasts.show(m.litfassDiscarded(), {
			action: { label: m.toastUndo(), run: () => (draft = before) }
		});
	}

	/** Takes effect at once and leaves other changes alone. */
	async function show(on: boolean, undo = true) {
		const before = ad!;
		const fields = switching(before, on);
		const put = (next: ManagedAd) => {
			ad = next;
			const { paused, weight } = fromAd(next);
			const changes = 'weight' in fields ? { paused, weight } : { paused };
			saved = { ...saved, ...changes };
			Object.assign(draft, changes);
		};
		put({ ...before, ...fields });
		try {
			await call('update_ad', { id, ...fields });
			toasts.show(on ? m.litfassSwitchedOn() : m.litfassSwitchedOff(), {
				...(undo && { action: { label: m.toastUndo(), run: () => void show(!on, false) } })
			});
		} catch (cause) {
			put(before);
			toasts.show(problem(cause, t), { tone: 'error' });
		}
	}

	let leaving = false;
	async function remove() {
		const answer = await question?.ask({
			title: m.litfassDeleteTitle({ title }),
			text: m.litfassDeleteText(),
			stay: m.litfassCancel(),
			answers: [{ value: 'delete', label: m.litfassDelete(), tone: 'bad' }]
		});
		if (answer !== 'delete') return;
		try {
			await call('delete_ad', { id });
			leaving = true;
			await goto('/litfass');
			toasts.show(m.litfassDeleted());
		} catch (cause) {
			toasts.show(problem(cause, t), { tone: 'error' });
		}
	}

	beforeNavigate((navigation) => {
		const to = navigation.to?.url;
		if (leaving || !changed.length || to?.pathname === page.url.pathname) return;
		// When the tab closes, this makes the browser ask.
		navigation.cancel();
		if (to && !navigation.willUnload) void leave(to);
	});
	async function leave(to: URL) {
		const answer = await question?.ask({
			title: m.litfassLeaveTitle(),
			text: `${m.litfassNotSaved()}: ${changed.map(fieldName).join(', ')}`,
			stay: m.litfassStay(),
			answers: [
				{ value: 'discard', label: m.litfassLeaveDiscard() },
				{ value: 'save', label: m.litfassLeaveSave(), tone: 'main' }
			]
		});
		if (!answer || (answer === 'save' && !(await save()))) return;
		leaving = true;
		await goto(to);
	}

	$effect(() => shortcuts.register([{ keys: [modKey(), 'S'], label: m.litfassSaveAdvert }]));
	function press(event: KeyboardEvent) {
		if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's' || !ad) return;
		event.preventDefault();
		if (changed.length) void save();
	}
</script>

<svelte:head><meta name="robots" content="noindex" /></svelte:head>
<svelte:window onkeydown={press} />

{#key localeState.value}
	<SeoHead
		title={m.litfassEditAdvertPage()}
		description={m.litfassIntroText()}
		path="/litfass/ad/{id}"
	/>

	<Page>
		<a
			class="mb-2.5 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-accent hover:underline"
			href="/litfass"
		>
			<IconArrowLeft class="size-4" aria-hidden="true" />{m.litfassBackToManager()}
		</a>

		<Gate signedIn={data.signedIn} configured={data.configured} next="/litfass/ad/{id}">
			{#if ad && status}
				<header class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-[0.35rem]">
					<h1
						class="font-sans [font-size:clamp(1.6rem,1.15rem_+_2.2vw,2.15rem)] leading-[1.2] font-extrabold tracking-[-0.02em] text-strong [overflow-wrap:anywhere]"
					>
						{title}
					</h1>
					<p
						class="state row-start-2 flex flex-wrap items-center gap-x-[0.6rem] gap-y-[0.35rem] text-[0.85rem] text-muted"
					>
						<StateChip state={status} />
						{#if when}<span>{when}</span>{/if}
					</p>
					{#if status !== 'unfinished' && status !== 'ended'}
						<label
							class="onoff flex min-h-11 cursor-pointer items-center gap-[0.6rem] text-[0.9rem] font-bold text-strong [grid-row:1/span_2] [grid-column:2] max-[34rem]:[grid-row:3] max-[34rem]:[grid-column:1]"
						>
							<Switch
								checked={status !== 'paused'}
								onchange={(event) => show(event.currentTarget.checked)}
							/>
							{m.litfassShown()}
						</label>
					{/if}
				</header>

				{#if stats}
					<section
						class="results mt-4 border-y border-line py-[0.85rem]"
						aria-labelledby="lf-results"
					>
						<h2 id="lf-results" class="text-[0.8rem] font-bold text-muted">
							{m.litfassResults({ days: String(DAYS) })}
						</h2>
						{#if result?.views}
							<dl class="mt-[0.35rem] flex flex-wrap gap-x-9 gap-y-2">
								<div>
									<dt class="text-[0.8rem] text-muted">{m.litfassViewsSeries()}</dt>
									<dd
										class="text-[1.35rem] leading-[1.25] font-extrabold [font-variant-numeric:tabular-nums] text-strong"
									>
										{number.format(result.views)}
									</dd>
								</div>
								<div>
									<dt class="text-[0.8rem] text-muted">{m.litfassClicksSeries()}</dt>
									<dd
										class="text-[1.35rem] leading-[1.25] font-extrabold [font-variant-numeric:tabular-nums] text-strong"
									>
										{number.format(result.clicks)}
									</dd>
								</div>
								<div>
									<dt class="text-[0.8rem] text-muted">{m.litfassClickRate()}</dt>
									<dd
										class={[
											'text-[1.35rem] leading-[1.25] font-extrabold [font-variant-numeric:tabular-nums]',
											ahead !== null && ahead > 0 ? 'is-ahead [color:var(--good)]' : 'text-strong'
										]}
									>
										{percent.format(result.ctr / 100)}
										<small class="text-[0.8rem] font-medium text-muted">
											{m.litfassAverage({ rate: percent.format(stats.ctr / 100) })}
										</small>
									</dd>
								</div>
							</dl>
							{#if variants}
								<div class="variants mt-4">
									<h3 class="text-[0.8rem] font-bold text-muted">{m.litfassAbCompare()}</h3>
									<table
										class="mt-[0.35rem] border-collapse text-[0.85rem] [font-variant-numeric:tabular-nums]"
									>
										<thead>
											<tr>
												<th
													scope="col"
													class="py-1 pr-[0.85rem] pl-0 text-start font-medium text-muted"
												></th>
												<th
													scope="col"
													class="py-1 pr-[0.85rem] pl-0 text-end font-bold text-strong">A</th
												>
												<th
													scope="col"
													class="py-1 pr-[0.85rem] pl-0 text-end font-bold text-strong">B</th
												>
											</tr>
										</thead>
										<tbody>
											<tr>
												<th
													scope="row"
													class="py-1 pr-[0.85rem] pl-0 text-start font-medium text-muted"
													>{m.litfassViewsSeries()}</th
												>
												<td class="py-1 pr-[0.85rem] pl-0 text-end"
													>{number.format(variants.a.views)}</td
												>
												<td class="py-1 pr-[0.85rem] pl-0 text-end"
													>{number.format(variants.b.views)}</td
												>
											</tr>
											<tr class="border-t border-line">
												<th
													scope="row"
													class="py-1 pr-[0.85rem] pl-0 text-start font-medium text-muted"
													>{m.litfassClicksSeries()}</th
												>
												<td class="py-1 pr-[0.85rem] pl-0 text-end"
													>{number.format(variants.a.clicks)}</td
												>
												<td class="py-1 pr-[0.85rem] pl-0 text-end"
													>{number.format(variants.b.clicks)}</td
												>
											</tr>
											<tr class="border-t border-line">
												<th
													scope="row"
													class="py-1 pr-[0.85rem] pl-0 text-start font-medium text-muted"
													>{m.litfassClickRate()}</th
												>
												<td class="py-1 pr-[0.85rem] pl-0 text-end"
													>{percent.format(variants.a.ctr / 100)}</td
												>
												<td class="py-1 pr-[0.85rem] pl-0 text-end"
													>{percent.format(variants.b.ctr / 100)}</td
												>
											</tr>
										</tbody>
									</table>
								</div>
							{/if}
						{:else}
							<p class="mt-1 text-[0.9rem]">{m.litfassNoResults({ days: String(DAYS) })}</p>
						{/if}
					</section>
				{/if}

				<nav
					class="jump flex flex-wrap gap-x-[1.1rem] gap-y-0 pt-2 lg:hidden"
					aria-label={m.litfassParts()}
				>
					{#each DRAFT_STEPS as part (part)}
						<a
							href="#lf-{part}-title"
							class="inline-flex min-h-11 items-center text-[0.9rem] font-bold text-accent hover:underline"
							>{STEP_NAMES[part]()}</a
						>
					{/each}
				</nav>

				<div
					class="work grid gap-5 pt-3 lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start lg:gap-7 lg:pt-5"
				>
					<form
						class="grid min-w-0 content-start gap-4"
						onsubmit={(event) => {
							event.preventDefault();
							void save();
						}}
						novalidate
					>
						<AdFields
							bind:draft
							bind:shown
							{strict}
							stars={me?.stars}
							activated={Boolean(ad.paid)}
						/>
						<button
							type="button"
							class="remove inline-flex min-h-11 items-center justify-self-start gap-[0.45rem] rounded-full px-4 text-[0.9rem] font-bold [color:var(--bad)] hover:[background:color-mix(in_srgb,var(--bad)_10%,transparent)]"
							onclick={remove}
						>
							<IconTrash2 class="size-4" aria-hidden="true" />{m.litfassDeleteAdvert()}
						</button>
						{#if changed.length || error}
							<div
								class="bar sticky bottom-[calc(0.75rem_+_env(safe-area-inset-bottom))] z-20 flex flex-wrap items-center gap-2 rounded-[1.25rem] border border-line bg-glass p-2 pl-4 [backdrop-filter:blur(10px)] [box-shadow:0_8px_24px_-16px_rgb(0_0_0_/_0.4)] motion-safe:animate-[lf-bar-rise_200ms_ease-out]"
							>
								<p class="flex-[1_1_12rem] text-[0.85rem] text-muted">
									{#if error}
										<span class="error font-semibold [color:var(--bad)]" role="alert">{error}</span>
									{:else}
										<b class="text-strong">{m.litfassNotSaved()}:</b>
										{changed.map(fieldName).join(', ')}
									{/if}
								</p>
								<button
									type="button"
									class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 max-[34rem]:flex-1"
									onclick={discard}
								>
									<IconUndo2 class="size-4" aria-hidden="true" />{m.litfassDiscard()}
								</button>
								<button
									class="btn btn-primary h-auto min-h-11 rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 max-[34rem]:flex-1"
								>
									<IconCheck class="size-4" aria-hidden="true" />
									{busy ? m.litfassSaving() : m.litfassSave()}
								</button>
							</div>
						{/if}
					</form>
					<aside
						class="min-w-0 lg:sticky lg:top-[var(--sticky-top)] lg:max-h-[calc(100dvh_-_var(--site-header)_-_2_*_var(--sticky-gap))] lg:overflow-y-auto lg:overscroll-contain lg:m-[-0.35rem] lg:p-[0.35rem] lg:[scrollbar-width:thin]"
					>
						<AdPreview bind:draft bind:shown image={pictureOf(ad)} />
					</aside>
				</div>
			{:else if failure}
				<div class="failure grid justify-items-start gap-3 px-0 pb-12 pt-4" role="alert">
					<h1
						class="font-sans [font-size:clamp(1.6rem,1.15rem_+_2.2vw,2.15rem)] leading-[1.2] font-extrabold tracking-[-0.02em] text-strong [overflow-wrap:anywhere]"
					>
						{m.litfassEditAdvertPage()}
					</h1>
					<p>{problem(failure, t)}</p>
					{#if !(failure instanceof LitfassError && failure.status === 404)}
						<button
							type="button"
							class="btn btn-primary h-auto min-h-11 rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
							onclick={() => load(id)}
						>
							<IconRotateCw class="size-4" aria-hidden="true" />{m.nmRetry()}
						</button>
					{/if}
				</div>
			{:else}
				<div class="loading" aria-busy="true">
					<h1
						class="font-sans [font-size:clamp(1.6rem,1.15rem_+_2.2vw,2.15rem)] leading-[1.2] font-extrabold tracking-[-0.02em] text-strong [overflow-wrap:anywhere]"
					>
						{m.litfassEditAdvertPage()}
					</h1>
					<div
						class="work grid gap-5 pt-3 lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start lg:gap-7 lg:pt-5"
					>
						<div
							class="ghost is-form h-[30rem] animate-pulse rounded-[1.25rem] bg-page-2 motion-reduce:animate-none"
						></div>
						<div
							class="ghost is-preview h-64 animate-pulse rounded-[1.25rem] bg-page-2 motion-reduce:animate-none"
						></div>
					</div>
				</div>
			{/if}
		</Gate>
	</Page>
	<Ask bind:this={question} />
{/key}

<style>
	@keyframes -global-lf-bar-rise {
		from {
			opacity: 0;
			transform: translateY(0.6rem);
		}
	}
</style>
