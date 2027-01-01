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
	import PageHeader from '#lib/PageHeader.svelte';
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
		<PageHeader
			title={m.litfassCreateAdvertPage()}
			lead={data.configured && !data.signedIn ? m.litfassTryFirst() : undefined}
			back={{ href: '/litfass', label: m.litfassBackToManager() }}
		>
			{#if ready && begun}
				<p class="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted">
					<IconHardDrive class="size-4" aria-hidden="true" />{m.litfassDraftKept()}
					<button
						type="button"
						class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5 max-[30rem]:flex-[1_1_auto] max-[30rem]:px-[0.9rem]"
						onclick={clear}>{m.litfassDraftDiscard()}</button
					>
				</p>
			{/if}
		</PageHeader>

		<Gate signedIn configured={data.configured} next="/litfass/new">
			<nav
				bind:this={nav}
				aria-label={m.litfassSteps()}
				class="min-w-0 scroll-mt-[calc(var(--site-header)_+_0.75rem)]"
			>
				<ol
					style:--done={at}
					class="relative grid min-w-0 grid-cols-5 [--dot:2rem] max-[30rem]:[--dot:1.75rem] before:absolute before:left-[10%] before:top-[calc(0.3rem_+_var(--dot)_*_0.5)] before:h-0.5 before:w-[80%] before:bg-line before:content-[''] after:absolute after:left-[10%] after:top-[calc(0.3rem_+_var(--dot)_*_0.5)] after:h-0.5 after:w-[80%] after:bg-accent after:content-[''] after:[transform:scaleX(calc(var(--done)*0.25))] after:origin-left after:transition-transform after:duration-[220ms] after:ease-[ease] motion-reduce:after:transition-none"
				>
					{#each STEPS as id, index (id)}
						{const wrong = $derived(
							id !== 'review' && strict[id] && Object.keys(stepErrors(draft, id)).length > 0
						)}
						{const done = $derived(
							id !== 'review' && seen[id] && !Object.keys(stepErrors(draft, id)).length
						)}
						<li class={[done && 'is-done', wrong && 'is-wrong', 'min-w-0']}>
							<a
								href="#{id}"
								aria-current={step === id ? 'step' : undefined}
								class={[
									'group relative z-[1] grid min-w-0 grid-cols-1 justify-items-center gap-[0.3rem] rounded-xl px-[0.1rem] pb-[0.4rem] pt-[0.3rem] text-center text-[0.8rem] leading-[1.2] font-bold hover:text-strong max-[30rem]:px-0 max-[30rem]:text-[0.68rem]',
									step === id ? 'text-strong' : 'text-muted'
								]}
							>
								<span
									class={[
										'dot grid size-[var(--dot)] place-items-center rounded-full border-2 text-[0.85rem] transition-[border-color,background-color] duration-[180ms] ease-[ease] max-[30rem]:text-[0.78rem]',
										step === id
											? 'border-accent bg-accent text-accent-ink'
											: wrong
												? '[border-color:var(--bad)] bg-page [color:var(--bad)] group-hover:border-accent group-hover:text-accent'
												: done
													? 'border-accent bg-page text-accent group-hover:border-accent group-hover:text-accent'
													: 'border-line bg-page text-muted group-hover:border-accent group-hover:text-accent'
									]}
								>
									{#if done && step !== id}
										<IconCheck class="size-4" aria-label={m.litfassTextDone()} />
									{:else}
										{index + 1}
									{/if}
								</span>
								<span class="min-w-0 max-w-full [overflow-wrap:anywhere] [hyphens:auto]"
									>{nameOf(id)}</span
								>
							</a>
						</li>
					{/each}
				</ol>
			</nav>

			<div class="work grid gap-5 pt-4 lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start lg:gap-7">
				<form onsubmit={next} novalidate class="grid min-w-0 content-start gap-4">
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

					<div
						class="bar sticky bottom-[calc(0.75rem_+_env(safe-area-inset-bottom))] z-20 flex flex-wrap items-center gap-2 rounded-[1.25rem] border border-line bg-glass p-2 [backdrop-filter:blur(10px)] [box-shadow:0_8px_24px_-16px_rgb(0_0_0_/_0.4)] max-[30rem]:[justify-content:stretch]"
					>
						{#if error}<p
								role="alert"
								class="w-full px-2 pb-0 pt-[0.35rem] text-[0.875rem] font-semibold [color:var(--bad)]"
							>
								{error}
							</p>{/if}
						{#if at > 0}
							<a
								class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 max-[30rem]:flex-[1_1_auto] max-[30rem]:px-[0.9rem]"
								href="#{STEPS[at - 1]}"
							>
								<IconArrowLeft class="size-4" aria-hidden="true" />{m.litfassBack()}
							</a>
						{/if}
						<span class="flex-1 max-[30rem]:hidden"></span>
						{#if step !== 'review'}
							<button
								class="btn btn-primary h-auto min-h-11 rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 max-[30rem]:flex-[1_1_auto] max-[30rem]:px-[0.9rem]"
							>
								{m.litfassNext()}<IconArrowRight class="size-4" aria-hidden="true" />
							</button>
						{:else if !data.signedIn}
							<a
								class="btn btn-primary h-auto min-h-11 rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 max-[30rem]:flex-[1_1_auto] max-[30rem]:px-[0.9rem]"
								href="/login?next={encodeURIComponent('/litfass/new#review')}"
								data-sveltekit-reload
							>
								<IconLogIn class="size-4" aria-hidden="true" />{m.litfassSignInToSave()}
							</a>
						{:else}
							<button
								type="button"
								class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 max-[30rem]:flex-[1_1_auto] max-[30rem]:px-[0.9rem]"
								onclick={() => save('off')}
							>
								{busy === 'off' ? m.litfassSaving() : m.litfassSaveOff()}
							</button>
							<button
								type="button"
								class="btn btn-primary h-auto min-h-11 rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 max-[30rem]:flex-[1_1_auto] max-[30rem]:px-[0.9rem]"
								onclick={() => save('on')}
							>
								{busy === 'on' ? m.litfassSaving() : m.litfassSaveOn()}
							</button>
						{/if}
					</div>
				</form>

				<aside
					class="min-w-0 lg:sticky lg:top-[var(--sticky-top)] lg:max-h-[calc(100dvh_-_var(--site-header)_-_2_*_var(--sticky-gap))] lg:overflow-y-auto lg:overscroll-contain lg:m-[-0.35rem] lg:p-[0.35rem] lg:[scrollbar-width:thin]"
				>
					<AdPreview bind:draft bind:shown />
				</aside>
			</div>
		</Gate>
	</Page>
{/key}
