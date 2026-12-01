<script lang="ts">
	import { goto } from '$app/navigation';
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconCheck from '~icons/lucide/check';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import ToolHeader from '#lib/tool/ToolHeader.svelte';
	import AdFields from '#lib/litfass/AdFields.svelte';
	import AdPreview from '#lib/litfass/AdPreview.svelte';
	import Gate from '#lib/litfass/Gate.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { call, problem } from '#lib/litfass/api.js';
	import { draftProblem, emptyDraft, toPayload, type Draft } from '#lib/litfass/adForm.js';
	import { t } from '#lib/litfass/i18n.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const STEPS = [
		{ key: 'stepLink', sections: ['link'] },
		{ key: 'stepTexts', sections: ['texts'] },
		{ key: 'stepLook', sections: ['look', 'settings'] },
		{ key: 'stepReview', sections: [] }
	] as const;

	let draft = $state<Draft>(emptyDraft());
	let step = $state(0);
	let busy = $state(false);
	let error = $state('');
	let showErrors = $state(false);

	const capital = (key: string) => key[0].toUpperCase() + key.slice(1);
	const review = $derived([
		{ label: t('link'), value: draft.url },
		{ label: t('englishText'), value: [draft.en.title, draft.en.cta].filter(Boolean).join(' · ') },
		{
			label: t('germanText'),
			value: [draft.de.title, draft.de.cta].filter(Boolean).join(' · ') || '–'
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

	function next() {
		const blocker =
			step === 0 ? draftProblem(draft, 'link') : step === 1 ? draftProblem(draft, 'texts') : null;
		error = blocker ? t(blocker) : '';
		showErrors = Boolean(blocker);
		if (!blocker && step < STEPS.length - 1) step += 1;
	}

	async function save() {
		busy = true;
		error = '';
		try {
			await call('create_ad', toPayload(draft));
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
		<a class="btn mb-4 min-h-10 rounded-full btn-ghost btn-sm" href="/litfass">
			<IconArrowLeft class="size-4" aria-hidden="true" />
			{t('backToManager')}
		</a>
		<ToolHeader
			image="/img/litfass.webp"
			eyebrow="litfass"
			title={t('createAdvertPage')}
			purpose={t('stepOf', { n: String(step + 1), total: String(STEPS.length) })}
		/>

		<Gate
			signedIn={data.signedIn}
			hasTelegram={data.hasTelegram}
			configured={data.configured}
			next="/litfass/new"
		>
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
				<div class="min-w-0">
					{#if step < STEPS.length - 1}
						<AdFields bind:draft sections={[...STEPS[step].sections]} {showErrors} />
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
				</div>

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
							class="btn min-h-11 rounded-full btn-outline btn-sm"
							onclick={() => ((step -= 1), (error = ''), (showErrors = false))}
						>
							<IconArrowLeft class="size-4" aria-hidden="true" />
							{t('back')}
						</button>
					{/if}
					{#if step < STEPS.length - 1}
						<button
							type="button"
							class="btn ml-auto min-h-11 rounded-full btn-primary btn-sm"
							onclick={next}
						>
							{t('next')}
							<IconArrowRight class="size-4" aria-hidden="true" />
						</button>
					{:else}
						<button
							type="button"
							class="btn ml-auto min-h-11 rounded-full btn-primary btn-sm"
							disabled={busy}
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
	<SiteFooter />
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
