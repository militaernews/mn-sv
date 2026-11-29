<script lang="ts">
	import SiteFooter from '#lib/SiteFooter.svelte';
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import SubscriptionPlans from '#lib/SubscriptionPlans.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	const next = data.next.startsWith('/') && !data.next.startsWith('//') ? data.next : '/viz';
</script>

{#key localeState.value}
	<SeoHead title={s('plansTitle')} description={s('plansText')} path="/pricing" />
	<main class="mx-auto max-w-3xl px-4 py-12 sm:px-6">
		<a href="/" class="text-sm font-semibold text-[var(--muted)] hover:text-[var(--accent)]">
			<IconArrowLeft class="size-4" aria-hidden="true" />
			{s('navHome')}
		</a>
		<h1 class="mt-5 text-3xl font-extrabold text-[var(--strong)] sm:text-4xl">
			{s('plansTitle')}
		</h1>
		<p class="mt-2 text-[var(--muted)]">{s('plansText')}</p>
		<a href={next} class="mt-4 inline-block text-sm font-bold text-[var(--accent)] hover:underline">
			{s('pricingBack')} →
		</a>
		<SubscriptionPlans plan={data.plan} role={data.role} exp={data.exp} telegram={data.telegram} />
		<SiteFooter />
	</main>
{/key}
