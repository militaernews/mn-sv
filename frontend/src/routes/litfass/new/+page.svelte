<script lang="ts">
	import { goto } from '$app/navigation';
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconCheck from '~icons/lucide/check';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import ToolHeader from '#lib/tool/ToolHeader.svelte';
	import AdCard from '#lib/litfass/AdCard.svelte';
	import AdFields from '#lib/litfass/AdFields.svelte';
	import Gate from '#lib/litfass/Gate.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { call, problem } from '#lib/litfass/api.js';
	import { asAd, draftProblem, emptyDraft, toPayload, type Draft } from '#lib/litfass/adForm.js';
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

	function next() {
		const blocker =
			step === 0 ? draftProblem(draft, 'link') : step === 1 ? draftProblem(draft, 'texts') : null;
		error = blocker ? t(blocker) : '';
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

	<main class="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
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

			<section
				class="mt-4 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-sm sm:p-6"
			>
				<h2 class="mb-4 text-lg font-extrabold text-[var(--strong)]">{t(STEPS[step].key)}</h2>
				{#if step < STEPS.length - 1}
					<AdFields bind:draft sections={[...STEPS[step].sections]} />
				{:else}
					<AdCard ad={asAd(draft)} lang={localeState.value} />
					<ul class="mt-4 grid gap-1 text-sm text-[var(--muted)]">
						<li><strong class="text-[var(--strong)]">{t('link')}:</strong> {draft.url}</li>
						<li>
							<strong class="text-[var(--strong)]">{t('englishText')}:</strong>
							{draft.en.title} · {draft.en.cta}
						</li>
						<li>
							<strong class="text-[var(--strong)]">{t('look')}:</strong>
							{draft.variant} · {draft.categories.join(', ') || '–'}
						</li>
						<li>{draft.paid ? t('paidCampaign') : t('freeHint')}</li>
					</ul>
				{/if}

				{#if step > 0 && step < STEPS.length - 1}
					<div class="mt-5">
						<p class="mb-2 text-xs font-semibold text-[var(--muted)]">{t('preview')}</p>
						<AdCard ad={asAd(draft)} lang={localeState.value} />
					</div>
				{/if}

				{#if error}<p class="mt-4 alert text-sm alert-error" role="alert">{error}</p>{/if}

				<div class="mt-6 flex flex-wrap justify-between gap-2">
					{#if step > 0}
						<button
							type="button"
							class="btn min-h-11 rounded-full btn-outline btn-sm"
							onclick={() => ((step -= 1), (error = ''))}
						>
							<IconArrowLeft class="size-4" aria-hidden="true" />
							{t('back')}
						</button>
					{:else}
						<span></span>
					{/if}
					{#if step < STEPS.length - 1}
						<button
							type="button"
							class="btn min-h-11 rounded-full btn-primary btn-sm"
							onclick={next}
						>
							{t('next')}
							<IconArrowRight class="size-4" aria-hidden="true" />
						</button>
					{:else}
						<button
							type="button"
							class="btn min-h-11 rounded-full btn-primary btn-sm"
							disabled={busy}
							onclick={save}
						>
							<IconCheck class="size-4" aria-hidden="true" />
							{busy ? t('saving') : t('saveAdvert')}
						</button>
					{/if}
				</div>
			</section>
			<p class="mt-4 text-xs text-[var(--muted)]">{t('privacyNote')}</p>
		</Gate>
	</main>
	<SiteFooter />
{/key}
