<script lang="ts">
	import { onMount } from 'svelte';
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconCheck from '~icons/lucide/check';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import SeoHead from '#lib/SeoHead.svelte';
	import AdFields from '#lib/litfass/AdFields.svelte';
	import AdPreview from '#lib/litfass/AdPreview.svelte';
	import Gate from '#lib/litfass/Gate.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { problem, saveAd } from '#lib/litfass/api.js';
	import { toasts } from '#lib/toast.svelte.js';
	import {
		emptyDraft,
		stepErrors,
		validateDraft,
		type Draft,
		type DraftStep
	} from '#lib/litfass/adForm.js';
	import { t } from '#lib/litfass/i18n.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const STEPS = [
		{ key: 'stepLink', step: 'link', sections: ['link'] },
		{ key: 'stepTexts', step: 'texts', sections: ['texts'] },
		{ key: 'stepLook', step: 'look', sections: ['look', 'settings'] },
		{ key: 'stepReview', step: 'settings', sections: [] }
	] as const;

	let draft = $state<Draft>(emptyDraft());
	let step = $state(0);
	let busy = $state(false);
	let error = $state('');
	let attempted = $state(false);
	let summary = $state<HTMLElement>();
	let saved = $state(false);

	const capital = (key: string) => key[0].toUpperCase() + key.slice(1);
	const review = $derived([
		{ label: t('link'), value: draft.url },
		{ label: t('englishText'), value: [draft.en.title, draft.en.cta].filter(Boolean).join(' · ') },
		{
			label: t('germanText'),
			value: [draft.de.title, draft.de.cta].filter(Boolean).join(' · ') || '–'
		},
		{
			label: t('abVariant'),
			value: [draft.ab.title, draft.ab.cta].filter(Boolean).join(' · ') || '–'
		},
		{ label: t('variant'), value: t(`variant${capital(draft.variant)}`) },
		{
			label: t('categories'),
			value: draft.categories.map((key) => t(`cat${capital(key)}`)).join(', ') || '–'
		},
		{
			label: t('placements'),
			value:
				draft.placements.map((key) => t(`placement${capital(key)}`)).join(', ') ||
				t('placementsAny')
		},
		{ label: t('paidCampaign'), value: draft.paid ? t('paidHint') : t('freeHint') }
	]);

	/** Short names for the fields in the error summary. */
	function fieldLabel(field: string): string {
		const fixed: Record<string, string> = {
			url: t('link'),
			video: t('videoField'),
			taskChat: t('taskField'),
			weight: t('weightLabel'),
			start: t('start'),
			end: t('end'),
			background: t('background'),
			color: t('textColor'),
			accent: t('accent')
		};
		if (field in fixed) return fixed[field];
		const [lang, part] = field.split('.');
		const legend =
			lang === 'de' ? t('germanText') : lang === 'ab' ? t('abVariant') : t('englishText');
		const label =
			part === 'title' ? t('titleLabel') : part === 'body' ? t('bodyLabel') : t('buttonLabel');
		return `${legend} · ${label}`;
	}

	/** The problems of the current step, shown once the user tried to leave it. */
	const shown = $derived(attempted ? stepErrors(draft, STEPS[step].step) : {});
	const summaryRows = $derived(
		Object.entries(shown).map(([field, key]) => ({ field, label: fieldLabel(field), text: t(key) }))
	);

	/** Steps whose draft has content, so a reload or a closed tab is not a silent loss. */
	const dirty = $derived(!saved && JSON.stringify(draft) !== JSON.stringify(emptyDraft()));

	onMount(() => {
		const warn = (event: BeforeUnloadEvent) => {
			if (!dirty) return;
			event.preventDefault();
		};
		window.addEventListener('beforeunload', warn);
		return () => window.removeEventListener('beforeunload', warn);
	});

	function leave(event: MouseEvent) {
		if (!dirty) return;
		if (!confirm(t('leaveConfirm'))) event.preventDefault();
	}

	async function check(stepIndex: number): Promise<boolean> {
		attempted = true;
		if (Object.keys(stepErrors(draft, STEPS[stepIndex].step)).length === 0) return true;
		// Bring the summary (and with it the problems) into view and focus.
		await tick();
		summary?.scrollIntoView({ block: 'center', behavior: 'smooth' });
		summary?.focus();
		return false;
	}

	async function next() {
		error = '';
		if (await check(step)) {
			if (step < STEPS.length - 1) {
				step += 1;
				attempted = false;
			}
		}
	}

	/** Enter in a field moves the wizard on, or saves on the review step. */
	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (step < STEPS.length - 1) void next();
		else void save();
	}

	async function back() {
		error = '';
		attempted = false;
		if (step > 0) step -= 1;
	}

	async function save() {
		error = '';
		// Jump to the first step that still has a problem instead of failing on the server.
		for (let index = 0; index < STEPS.length - 1; index++) {
			if (Object.keys(stepErrors(draft, STEPS[index].step)).length > 0) {
				step = index;
				await check(index);
				return;
			}
		}
		if (Object.keys(validateDraft(draft)).length > 0) return;
		busy = true;
		try {
			const { taskSaved } = await saveAd(draft);
			if (!taskSaved) toasts.show(t('taskNotSaved'), { tone: 'error' });
			saved = true;
			await goto('/litfass');
		} catch (cause) {
			error = problem(cause, t);
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head><meta name="robots" content="noindex" /></svelte:head>

{#key localeState.value}
	<SeoHead title={t('createAdvertPage')} description={t('introText')} path="/litfass/new" />

	<main class="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
		<a class="btn btn-ghost btn-sm mb-3 min-h-10 rounded-full" href="/litfass" onclick={leave}>
			<IconArrowLeft class="size-4" aria-hidden="true" />
			{t('backToManager')}
		</a>
		<h1 class="text-2xl font-extrabold tracking-tight text-[var(--strong)] sm:text-3xl">
			{t('createAdvertPage')}
		</h1>

		<Gate signedIn={data.signedIn} configured={data.configured} next="/litfass/new">
			<ol class="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
				{#each STEPS as item, index (item.key)}
					<li
						class="rounded-full border px-3 py-1.5 text-center text-xs font-semibold {index === step
							? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
							: index < step
								? 'border-[var(--line)] text-[var(--strong)]'
								: 'border-[var(--line)] text-[var(--muted)]'}"
						aria-current={index === step ? 'step' : undefined}
					>
						{#if index < step}<IconCheck class="inline size-3.5" aria-hidden="true" />{/if}
						{index + 1}. {t(item.key)}
					</li>
				{/each}
			</ol>

			<div class="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
				<form class="min-w-0" onsubmit={submit} novalidate>
					{#if summaryRows.length}
						<div
							bind:this={summary}
							class="mb-3 rounded-2xl border border-error/40 bg-error/5 p-4"
							role="alert"
							tabindex="-1"
						>
							<p class="flex items-center gap-2 text-sm font-extrabold text-error">
								<IconCircleAlert class="size-4" aria-hidden="true" />
								{t('fixErrors')}
							</p>
							<ul class="mt-1.5 space-y-0.5 text-sm">
								{#each summaryRows as row (row.field)}
									<li>
										<span class="font-semibold text-[var(--strong)]">{row.label}:</span>
										{row.text}
									</li>
								{/each}
							</ul>
						</div>
					{/if}

					{#if step < STEPS.length - 1}
						<AdFields bind:draft sections={[...STEPS[step].sections]} errors={shown} />
					{:else}
						<section
							class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5"
							aria-labelledby="lf-review"
						>
							<h2 id="lf-review" class="mb-3 text-base font-extrabold text-[var(--strong)]">
								{t('stepReview')}
							</h2>
							<dl class="grid gap-2 text-sm">
								{#each review as row (row.label)}
									<div class="grid gap-0.5 sm:grid-cols-[9rem_1fr]">
										<dt class="font-semibold text-[var(--muted)]">{row.label}</dt>
										<dd class="break-words text-[var(--ink)]">{row.value}</dd>
									</div>
								{/each}
							</dl>
						</section>
					{/if}
				</form>

				<div class="lg:sticky lg:top-20">
					<AdPreview {draft} />
				</div>

				<div class="lf-bar lg:col-span-2">
					{#if error}
						<p class="w-full text-sm font-semibold text-error sm:mr-auto sm:w-auto" role="alert">
							{error}
						</p>
					{/if}
					{#if step > 0}
						<button
							type="button"
							class="btn btn-outline btn-sm min-h-11 rounded-full"
							onclick={back}
						>
							<IconArrowLeft class="size-4" aria-hidden="true" />
							{t('back')}
						</button>
					{/if}
					{#if step < STEPS.length - 1}
						<button
							type="button"
							class="btn btn-primary btn-sm ml-auto min-h-11 rounded-full"
							onclick={next}
						>
							{t('next')}
							<IconArrowRight class="size-4" aria-hidden="true" />
						</button>
					{:else}
						<button
							type="button"
							class="btn btn-primary btn-sm ml-auto min-h-11 rounded-full"
							disabled={busy}
							aria-busy={busy}
							onclick={save}
						>
							<IconCheck class="size-4" aria-hidden="true" />
							{busy ? t('saving') : t('saveAdvert')}
						</button>
					{/if}
				</div>
			</div>
			<p class="mt-4 text-xs text-[var(--muted)]">{t('privacyNote')}</p>
		</Gate>
	</main>
{/key}

<style>
	/* Step and save buttons stay in reach on phones. */
	.lf-bar {
		position: sticky;
		bottom: calc(0.75rem + env(safe-area-inset-bottom));
		z-index: 20;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--bg-glass);
		padding: 0.625rem 0.75rem;
		backdrop-filter: blur(10px);
		box-shadow: 0 8px 24px -16px rgb(0 0 0 / 0.4);
	}
</style>
