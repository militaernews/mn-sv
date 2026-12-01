<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconCheck from '~icons/lucide/check';
	import IconTrash2 from '~icons/lucide/trash-2';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import ToolHeader from '#lib/tool/ToolHeader.svelte';
	import AdCard from '#lib/litfass/AdCard.svelte';
	import AdFields from '#lib/litfass/AdFields.svelte';
	import Gate from '#lib/litfass/Gate.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { call, problem } from '#lib/litfass/api.js';
	import { asAd, draftProblem, fromAd, toPayload, type Draft } from '#lib/litfass/adForm.js';
	import { t } from '#lib/litfass/i18n.js';
	import type { ManagedAd } from '#lib/litfass/types.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const id = $derived(page.params.id ?? '');
	const ready = $derived(data.signedIn && data.hasTelegram && data.configured);

	let draft = $state<Draft | null>(null);
	let error = $state('');
	let notice = $state('');
	let busy = $state(false);
	let confirming = $state(false);

	$effect(() => {
		if (!ready || !id) return;
		call<{ ad: ManagedAd }>('get_ad', { id })
			.then((result) => (draft = fromAd(result.ad)))
			.catch((cause) => (error = problem(cause, t) || t('adNotFound')));
	});

	async function save() {
		if (!draft) return;
		const blocker = draftProblem(draft, 'link') ?? draftProblem(draft, 'texts');
		if (blocker) {
			error = t(blocker);
			return;
		}
		busy = true;
		error = '';
		notice = '';
		try {
			await call('update_ad', toPayload(draft, id));
			notice = t('updatedAdvert');
		} catch (cause) {
			error = problem(cause, t);
		} finally {
			busy = false;
		}
	}

	async function remove() {
		busy = true;
		try {
			await call('delete_ad', { id });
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
	<SeoHead title={t('editAdvertPage')} description={t('introText')} path="/litfass/ad/{id}" />

	<main class="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
		<a class="btn mb-4 min-h-10 rounded-full btn-ghost btn-sm" href="/litfass">
			<IconArrowLeft class="size-4" aria-hidden="true" />
			{t('backToManager')}
		</a>
		<ToolHeader
			image="/img/litfass.webp"
			eyebrow="litfass"
			title={t('editAdvertPage')}
			purpose={id}
		/>

		<Gate
			signedIn={data.signedIn}
			hasTelegram={data.hasTelegram}
			configured={data.configured}
			next="/litfass/ad/{id}"
		>
			{#if draft}
				<section
					class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-sm sm:p-6"
				>
					<AdFields bind:draft />
					<div class="mt-5">
						<p class="mb-2 text-xs font-semibold text-[var(--muted)]">{t('preview')}</p>
						<AdCard ad={asAd(draft, id)} lang={localeState.value} />
					</div>
					{#if error}<p class="mt-4 alert text-sm alert-error" role="alert">{error}</p>{/if}
					{#if notice}<p class="mt-4 alert text-sm alert-success" role="status">{notice}</p>{/if}
					<div class="mt-6 flex flex-wrap justify-between gap-2">
						{#if confirming}
							<button
								type="button"
								class="btn min-h-11 rounded-full border-0 bg-error text-error-content btn-sm"
								disabled={busy}
								onclick={remove}
							>
								<IconTrash2 class="size-4" aria-hidden="true" />
								{t('deleteConfirm', { title: draft.en.title || id })}
							</button>
						{:else}
							<button
								type="button"
								class="btn min-h-11 rounded-full btn-ghost text-error btn-sm"
								disabled={busy}
								onclick={() => (confirming = true)}
							>
								<IconTrash2 class="size-4" aria-hidden="true" />
								{t('delete')}
							</button>
						{/if}
						<button
							type="button"
							class="btn min-h-11 rounded-full btn-primary btn-sm"
							disabled={busy}
							onclick={save}
						>
							<IconCheck class="size-4" aria-hidden="true" />
							{busy ? t('saving') : t('saveAdvert')}
						</button>
					</div>
				</section>
			{:else if error}
				<p class="mt-6 alert text-sm alert-error" role="alert">{error}</p>
			{:else}
				<div class="mt-6 h-64 animate-pulse rounded-2xl bg-[var(--bg-2)]" aria-busy="true"></div>
			{/if}
		</Gate>
	</main>
	<SiteFooter />
{/key}
