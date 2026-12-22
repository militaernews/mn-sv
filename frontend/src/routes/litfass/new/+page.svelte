<script lang="ts">
	/** A new advert, one step at a time. Every step has an address, so the browser's back button
	 *  goes one step back, and the draft stays in this browser until it is saved. */
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconCheck from '~icons/lucide/check';
	import IconHardDrive from '~icons/lucide/hard-drive';
	import IconListChecks from '~icons/lucide/list-checks';
	import IconLogIn from '~icons/lucide/log-in';
	import SeoHead from '#lib/SeoHead.svelte';
	import AdFields from '#lib/litfass/AdFields.svelte';
	import AdPreview from '#lib/litfass/AdPreview.svelte';
	import {
		changedFields,
		DRAFT_STEPS,
		emptyDraft,
		readDraft,
		stepErrors,
		STEP_FIELDS,
		validateDraft,
		type Draft,
		type DraftStep,
		type TextKey
	} from '#lib/litfass/adForm.js';
	import { call, problem, saveAd } from '#lib/litfass/api.js';
	import Gate from '#lib/litfass/Gate.svelte';
	import { t } from '#lib/litfass/i18n.js';
	import { fieldId, STEP_NAMES } from '#lib/litfass/names.js';
	import Page from '#lib/litfass/Page.svelte';
	import Panel from '#lib/litfass/Panel.svelte';
	import Review from '#lib/litfass/Review.svelte';
	import type { Me, Publisher } from '#lib/litfass/types.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { toasts } from '#lib/toast.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const STEPS = [...DRAFT_STEPS, 'review'] as const;
	type Step = (typeof STEPS)[number];
	const nameOf = (id: Step) => (id === 'review' ? m.litfassStepReview() : STEP_NAMES[id]());

	let draft = $state<Draft>(emptyDraft());
	let shown = $state<TextKey>('en');
	let step = $state<Step>('link');
	const at = $derived(STEPS.indexOf(step));
	/** Steps somebody tried to leave with a problem in them; they show every one of theirs. */
	const strict = $state<Partial<Record<Step, boolean>>>({});
	const seen = $state<Partial<Record<Step, boolean>>>({});
	let busy = $state<'' | 'on' | 'off'>('');
	let error = $state('');

	// The draft survives a reload, a closed tab and the way to the sign-in.
	const KEY = 'mn:litfass-draft:v1';
	let ready = $state(false);
	const begun = $derived(changedFields(draft, emptyDraft()).length > 0);
	onMount(() => {
		try {
			draft = readDraft(localStorage.getItem(KEY)) ?? draft;
		} catch {
			// Without storage the draft lives as long as the page.
		}
		ready = true;
	});
	$effect(() => {
		if (!ready) return;
		const text = JSON.stringify(draft);
		try {
			if (begun) localStorage.setItem(KEY, text);
			else localStorage.removeItem(KEY);
		} catch {
			// See above.
		}
	});

	function clear() {
		const before = $state.snapshot(draft);
		draft = emptyDraft();
		shown = 'en';
		open('link');
		toasts.show(m.litfassDraftGone(), {
			action: { label: m.toastUndo(), run: () => (draft = before) }
		});
	}

	// Balance and placements are extras for the last steps, so their failure is no error here.
	let me = $state.raw<Me>();
	let places = $state.raw<Publisher[]>();
	onMount(() => {
		if (!data.signedIn || !data.configured) return;
		call<Me>('me').then(
			(answer) => (me = answer),
			() => {}
		);
		call<{ publishers: Publisher[] }>('publishers').then(
			(answer) => (places = answer.publishers),
			() => {}
		);
	});

	let nav = $state<HTMLElement>();
	let field = '';
	$effect(() => {
		const wanted = STEPS.find((id) => `#${id}` === page.url.hash) ?? 'link';
		if (wanted === step) return;
		step = wanted;
		error = '';
		void arrive();
	});
	$effect(() => {
		seen[step] = true;
	});

	/** Puts the focus on the step that just opened, or on the field it was opened for. */
	async function arrive() {
		if (field) {
			const text = /^(en|de|uk|ab)\./.exec(field)?.[1];
			if (text) shown = text as TextKey;
		}
		await tick();
		const target = field && document.getElementById(fieldId(field));
		field = '';
		if (target) return target.focus();
		nav?.scrollIntoView({ block: 'start', behavior: 'instant' });
		document.getElementById(`lf-${step}-title`)?.focus({ preventScroll: true });
	}

	function open(id: Step, on = '') {
		field = on;
		if (id === step) void arrive();
		else void goto(`#${id}`);
	}

	function fix(id: DraftStep, on?: string) {
		if (on) strict[id] = true;
		open(id, on);
	}

	/** Enter in a field goes on as well. */
	function next(event: SubmitEvent) {
		event.preventDefault();
		if (step === 'review') return;
		const [first] = Object.keys(stepErrors(draft, step));
		if (first) fix(step, first);
		else open(STEPS[at + 1]);
	}

	async function save(mode: 'on' | 'off') {
		if (busy) return;
		const [first] = Object.keys(validateDraft(draft));
		if (first)
			return fix(
				DRAFT_STEPS.find((id) => STEP_FIELDS[id].includes(first))!,
				first
			);
		busy = mode;
		error = '';
		try {
			const { id, taskSaved } = await saveAd({ ...draft, paused: mode === 'off' });
			draft = emptyDraft();
			await goto('/litfass');
			if (!taskSaved) toasts.show(m.litfassTaskNotSaved(), { tone: 'error' });
			if (mode === 'on') toasts.show(m.litfassSavedOn());
			else
				toasts.show(m.litfassSavedOff(), {
					action: { label: m.litfassSwitchOn(), run: () => void switchOn(id) }
				});
		} catch (cause) {
			error = problem(cause, t);
		} finally {
			busy = '';
		}
	}

	async function switchOn(id: string) {
		try {
			await call('update_ad', { id, paused: false });
			toasts.show(m.litfassSwitchedOn());
			// The list on screen still shows it as switched off.
			if (page.url.pathname === '/litfass') await goto('/litfass', { refreshAll: true });
		} catch (cause) {
			toasts.show(problem(cause, t), { tone: 'error' });
		}
	}
</script>

<svelte:head><meta name="robots" content="noindex" /></svelte:head>

{#key localeState.value}
	<SeoHead
		title={m.litfassCreateAdvertPage()}
		description={m.litfassIntroText()}
		path="/litfass/new"
	/>

	<Page>
		<header class="head">
			<a class="back" href="/litfass">
				<IconArrowLeft class="size-4" aria-hidden="true" />{m.litfassBackToManager()}
			</a>
			<h1>{m.litfassCreateAdvertPage()}</h1>
			{#if data.configured && !data.signedIn}<p>{m.litfassTryFirst()}</p>{/if}
			{#if ready && begun}
				<p class="kept">
					<IconHardDrive class="size-4" aria-hidden="true" />{m.litfassDraftKept()}
					<button type="button" onclick={clear}>{m.litfassDraftDiscard()}</button>
				</p>
			{/if}
		</header>

		<Gate signedIn configured={data.configured} next="/litfass/new">
			<nav bind:this={nav} aria-label={m.litfassSteps()}>
				<ol style:--done={at}>
					{#each STEPS as id, index (id)}
						{const wrong = $derived(
							id !== 'review' && strict[id] && Object.keys(stepErrors(draft, id)).length > 0
						)}
						{const done = $derived(
							id !== 'review' && seen[id] && !Object.keys(stepErrors(draft, id)).length
						)}
						<li class={[done && 'is-done', wrong && 'is-wrong']}>
							<a href="#{id}" aria-current={step === id ? 'step' : undefined}>
								<span class="dot">
									{#if done && step !== id}
										<IconCheck class="size-4" aria-label={m.litfassTextDone()} />
									{:else}
										{index + 1}
									{/if}
								</span>
								<span>{nameOf(id)}</span>
							</a>
						</li>
					{/each}
				</ol>
			</nav>

			<div class="work">
				<form onsubmit={next} novalidate>
					{#if step === 'review'}
						<Panel
							id="lf-review"
							icon={IconListChecks}
							title={m.litfassStepReview()}
							text={Object.keys(validateDraft(draft)).length
								? m.litfassStillOpen()
								: m.litfassReadyToSave()}
						>
							<Review {draft} {places} onfix={fix} />
						</Panel>
					{:else}
						<AdFields
							bind:draft
							bind:shown
							parts={[step]}
							strict={strict[step]}
							stars={me?.stars}
						/>
					{/if}

					<div class="bar">
						{#if error}<p role="alert">{error}</p>{/if}
						{#if at > 0}
							<a class="button" href="#{STEPS[at - 1]}">
								<IconArrowLeft class="size-4" aria-hidden="true" />{m.litfassBack()}
							</a>
						{/if}
						<span></span>
						{#if step !== 'review'}
							<button class="button is-main">
								{m.litfassNext()}<IconArrowRight class="size-4" aria-hidden="true" />
							</button>
						{:else if !data.signedIn}
							<a
								class="button is-main"
								href="/login?next={encodeURIComponent('/litfass/new#review')}"
								data-sveltekit-reload
							>
								<IconLogIn class="size-4" aria-hidden="true" />{m.litfassSignInToSave()}
							</a>
						{:else}
							<button type="button" class="button" onclick={() => save('off')}>
								{busy === 'off' ? m.litfassSaving() : m.litfassSaveOff()}
							</button>
							<button type="button" class="button is-main" onclick={() => save('on')}>
								{busy === 'on' ? m.litfassSaving() : m.litfassSaveOn()}
							</button>
						{/if}
					</div>
				</form>

				<aside><AdPreview bind:draft bind:shown /></aside>
			</div>
		</Gate>
	</Page>
{/key}

<style>
	.head {
		display: grid;
		justify-items: start;
		gap: 0.25rem;
		padding-bottom: 1.25rem;
	}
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
	h1 {
		font-size: clamp(1.75rem, 1.2rem + 2.4vw, 2.25rem);
		line-height: 1.15;
		font-weight: 800;
		letter-spacing: -0.02em;
		color: var(--strong);
	}
	.head p {
		font-size: 0.925rem;
		color: var(--muted);
	}
	.kept {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 0.45rem;
	}
	.kept button {
		min-height: 2.75rem;
		border-radius: 999px;
		padding: 0 0.5rem;
		font-weight: 700;
		color: var(--accent);
	}
	.kept button:hover {
		text-decoration: underline;
	}
	nav {
		scroll-margin-top: calc(var(--site-header, 4rem) + 0.75rem);
	}
	ol {
		position: relative;
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
	}
	/* The way so far, between the middle of the first and of the current step. */
	ol::before,
	ol::after {
		content: '';
		position: absolute;
		top: 1.3rem;
		left: 10%;
		width: 80%;
		height: 2px;
		background: var(--line);
	}
	ol::after {
		background: var(--accent);
		transform: scaleX(calc(var(--done) / 4));
		transform-origin: left;
		transition: transform 220ms ease;
	}
	nav a {
		position: relative;
		z-index: 1;
		display: grid;
		justify-items: center;
		gap: 0.3rem;
		border-radius: 0.75rem;
		padding: 0.3rem 0.1rem 0.4rem;
		text-align: center;
		font-size: 0.8rem;
		line-height: 1.2;
		font-weight: 700;
		color: var(--muted);
	}
	nav a > span:last-child {
		max-width: 100%;
		overflow-wrap: anywhere;
		hyphens: auto;
	}
	.dot {
		display: grid;
		width: 2rem;
		height: 2rem;
		place-items: center;
		border: 2px solid var(--line);
		border-radius: 50%;
		background: var(--bg);
		font-size: 0.85rem;
		transition:
			border-color 180ms ease,
			background-color 180ms ease;
	}
	nav a:hover {
		color: var(--strong);
	}
	nav a:hover .dot,
	.is-done .dot {
		border-color: var(--accent);
		color: var(--accent);
	}
	.is-wrong .dot {
		border-color: var(--bad);
		color: var(--bad);
	}
	[aria-current] {
		color: var(--strong);
	}
	[aria-current] .dot {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
	.work {
		display: grid;
		gap: 1.25rem;
		padding-top: 1rem;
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
		padding: 0.5rem;
		backdrop-filter: blur(10px);
		box-shadow: 0 8px 24px -16px rgb(0 0 0 / 0.4);
	}
	.bar p {
		width: 100%;
		padding: 0.35rem 0.5rem 0;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--bad);
	}
	.bar > span {
		flex: 1;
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
	@media (min-width: 64rem) {
		.work {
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
	@media (max-width: 30rem) {
		nav a {
			font-size: 0.68rem;
		}
		.bar {
			justify-content: stretch;
		}
		.button {
			flex: 1 1 auto;
			padding-inline: 0.9rem;
		}
		.bar > span {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		ol::after,
		.button {
			transition: none;
		}
		.button:active {
			transform: none;
		}
	}
</style>
