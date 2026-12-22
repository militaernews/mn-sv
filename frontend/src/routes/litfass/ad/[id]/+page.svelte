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
	import { adState, lead, titleOf } from '#lib/litfass/adList.js';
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
		}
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
		const put = (paused: boolean) => {
			draft.paused = paused;
			saved = { ...saved, paused };
			ad = { ...ad!, paused };
		};
		put(!on);
		try {
			await call('update_ad', { id, paused: !on });
			toasts.show(on ? m.litfassSwitchedOn() : m.litfassSwitchedOff(), {
				...(undo && { action: { label: m.toastUndo(), run: () => void show(!on, false) } })
			});
		} catch (cause) {
			put(on);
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
		<a class="back" href="/litfass">
			<IconArrowLeft class="size-4" aria-hidden="true" />{m.litfassBackToManager()}
		</a>

		<Gate signedIn={data.signedIn} configured={data.configured} next="/litfass/ad/{id}">
			{#if ad && status}
				<header>
					<h1>{title}</h1>
					<p class="state">
						<StateChip state={status} />
						{#if when}<span>{when}</span>{/if}
					</p>
					{#if status !== 'unfinished' && status !== 'ended'}
						<label class="onoff">
							<Switch
								checked={!ad.paused}
								onchange={(event) => show(event.currentTarget.checked)}
							/>
							{m.litfassShown()}
						</label>
					{/if}
				</header>

				{#if stats}
					<section class="results" aria-labelledby="lf-results">
						<h2 id="lf-results">{m.litfassResults({ days: String(DAYS) })}</h2>
						{#if result?.views}
							<dl>
								<div>
									<dt>{m.litfassViewsSeries()}</dt>
									<dd>{number.format(result.views)}</dd>
								</div>
								<div>
									<dt>{m.litfassClicksSeries()}</dt>
									<dd>{number.format(result.clicks)}</dd>
								</div>
								<div>
									<dt>{m.litfassClickRate()}</dt>
									<dd class={[ahead !== null && ahead > 0 && 'is-ahead']}>
										{percent.format(result.ctr / 100)}
										<small>
											{m.litfassAverage({ rate: percent.format(stats.ctr / 100) })}
										</small>
									</dd>
								</div>
							</dl>
						{:else}
							<p>{m.litfassNoResults({ days: String(DAYS) })}</p>
						{/if}
					</section>
				{/if}

				<nav class="jump" aria-label={m.litfassParts()}>
					{#each DRAFT_STEPS as part (part)}
						<a href="#lf-{part}-title">{STEP_NAMES[part]()}</a>
					{/each}
				</nav>

				<div class="work">
					<form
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
						<button type="button" class="remove" onclick={remove}>
							<IconTrash2 class="size-4" aria-hidden="true" />{m.litfassDeleteAdvert()}
						</button>
						{#if changed.length || error}
							<div class="bar">
								<p>
									{#if error}
										<span class="error" role="alert">{error}</span>
									{:else}
										<b>{m.litfassNotSaved()}:</b> {changed.map(fieldName).join(', ')}
									{/if}
								</p>
								<button type="button" class="button" onclick={discard}>
									<IconUndo2 class="size-4" aria-hidden="true" />{m.litfassDiscard()}
								</button>
								<button class="button is-main">
									<IconCheck class="size-4" aria-hidden="true" />
									{busy ? m.litfassSaving() : m.litfassSave()}
								</button>
							</div>
						{/if}
					</form>
					<aside><AdPreview bind:draft bind:shown /></aside>
				</div>
			{:else if failure}
				<div class="failure" role="alert">
					<h1>{m.litfassEditAdvertPage()}</h1>
					<p>{problem(failure, t)}</p>
					{#if !(failure instanceof LitfassError && failure.status === 404)}
						<button type="button" class="button is-main" onclick={() => load(id)}>
							<IconRotateCw class="size-4" aria-hidden="true" />{m.nmRetry()}
						</button>
					{/if}
				</div>
			{:else}
				<div class="loading" aria-busy="true">
					<h1>{m.litfassEditAdvertPage()}</h1>
					<div class="work">
						<div class="ghost is-form"></div>
						<div class="ghost is-preview"></div>
					</div>
				</div>
			{/if}
		</Gate>
	</Page>
	<Ask bind:this={question} />
{/key}

<style>
	.back {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent);
	}
	.back:hover {
		text-decoration: underline;
	}
	header {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.35rem 1.25rem;
	}
	h1 {
		/* The words of an advert, not a heading of the site: the display font has only capitals. */
		font-family: var(--font-sans);
		font-size: clamp(1.6rem, 1.15rem + 2.2vw, 2.15rem);
		line-height: 1.2;
		font-weight: 800;
		letter-spacing: -0.02em;
		color: var(--strong);
		overflow-wrap: anywhere;
	}
	.state {
		display: flex;
		grid-row: 2;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem 0.6rem;
		font-size: 0.85rem;
		color: var(--muted);
	}
	.onoff {
		display: flex;
		min-height: 2.75rem;
		grid-row: 1 / span 2;
		grid-column: 2;
		cursor: pointer;
		align-items: center;
		gap: 0.6rem;
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--strong);
	}
	.results {
		margin-top: 1rem;
		border-block: 1px solid var(--line);
		padding: 0.85rem 0;
	}
	.results h2 {
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
	}
	.results p {
		margin-top: 0.25rem;
		font-size: 0.9rem;
	}
	dl {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 2.25rem;
		margin-top: 0.35rem;
	}
	dt {
		font-size: 0.8rem;
		color: var(--muted);
	}
	dd {
		font-size: 1.35rem;
		line-height: 1.25;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	dd small {
		font-size: 0.8rem;
		font-weight: 500;
		color: var(--muted);
	}
	.is-ahead {
		color: var(--good);
	}
	.jump {
		display: flex;
		flex-wrap: wrap;
		gap: 0 1.1rem;
		padding-top: 0.5rem;
	}
	.jump a {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--accent);
	}
	.jump a:hover {
		text-decoration: underline;
	}
	.work {
		display: grid;
		gap: 1.25rem;
		padding-top: 0.75rem;
	}
	form {
		display: grid;
		min-width: 0;
		align-content: start;
		gap: 1rem;
	}
	aside {
		min-width: 0;
	}
	.remove {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		justify-self: start;
		gap: 0.45rem;
		border-radius: 999px;
		padding: 0 1rem;
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--bad);
	}
	.remove:hover {
		background: color-mix(in srgb, var(--bad) 10%, transparent);
	}
	.bar {
		position: sticky;
		bottom: calc(0.75rem + env(safe-area-inset-bottom));
		z-index: 20;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--bg-glass);
		padding: 0.5rem 0.5rem 0.5rem 1rem;
		backdrop-filter: blur(10px);
		box-shadow: 0 8px 24px -16px rgb(0 0 0 / 0.4);
	}
	.bar p {
		flex: 1 1 12rem;
		font-size: 0.85rem;
		color: var(--muted);
	}
	.bar b {
		color: var(--strong);
	}
	.error {
		font-weight: 600;
		color: var(--bad);
	}
	.button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0 1.1rem;
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			transform 150ms ease;
	}
	.button:hover {
		border-color: var(--accent);
	}
	.button:active {
		transform: scale(0.97);
	}
	.is-main {
		border-color: transparent;
		background: var(--accent);
		color: var(--accent-ink);
	}
	.failure {
		display: grid;
		justify-items: start;
		gap: 0.75rem;
		padding: 1rem 0 3rem;
	}
	.ghost {
		border-radius: 1.25rem;
		background: var(--bg-2);
	}
	.is-form {
		height: 30rem;
	}
	.is-preview {
		height: 16rem;
	}
	@media (min-width: 64rem) {
		.jump {
			display: none;
		}
		.work {
			padding-top: 1.25rem;
			grid-template-columns: minmax(0, 1fr) 23rem;
			align-items: start;
			gap: 1.75rem;
		}
		aside {
			position: sticky;
			top: calc(var(--site-header, 4rem) + 1rem);
			max-height: calc(100dvh - var(--site-header, 4rem) - 2rem);
			overflow-y: auto;
			/* Room for the mark around the chosen format. */
			margin: -0.35rem;
			padding: 0.35rem;
			scrollbar-width: thin;
		}
	}
	@media (max-width: 63.99rem) {
		aside {
			order: -1;
		}
	}
	@media (max-width: 34rem) {
		.onoff {
			grid-row: 3;
			grid-column: 1;
		}
		.bar .button {
			flex: 1;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.bar {
			animation: rise 200ms ease-out;
		}
		.ghost {
			animation: breathe 1.4s ease-in-out infinite alternate;
		}
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(0.6rem);
		}
	}
	@keyframes breathe {
		to {
			opacity: 0.45;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.button {
			transition: none;
		}
		.button:active {
			transform: none;
		}
	}
</style>
