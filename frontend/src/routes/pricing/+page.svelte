<script lang="ts">
	import SiteFooter from '#lib/SiteFooter.svelte';
	import IconLock from '~icons/lucide/lock-keyhole';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import SubscriptionPlans from '#lib/SubscriptionPlans.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import { reveal } from '#lib/reveal.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	let copied = $state(false);
	async function copyLink() {
		try {
			await navigator.clipboard.writeText(window.location.href);
			copied = true;
			setTimeout(() => (copied = false), 1800);
		} catch {}
	}
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
</script>

{#key localeState.value}
	<SeoHead title={s('plansTitle')} description={s('plansText')} path="/pricing" />
	<main class="mx-auto max-w-3xl px-4 py-12 sm:px-6">
		<div use:reveal={{ y: 18 }}>
			<h1 class="text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
				{s('plansTitle')}
			</h1>
			<p class="mt-2 text-[var(--muted)]">{s('plansText')}</p>
			{#if data.gated}
				<p
					class="flex items-center gap-2 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-3 text-sm font-bold text-[var(--accent)]"
				>
					<IconLock class="size-4" aria-hidden="true" />
					{s('pricingRequired')}
				</p>
			{/if}
			<SubscriptionPlans
				plan={data.plan}
				role={data.role}
				exp={data.exp}
				telegram={data.telegram}
				showHeading={false}
			/>
			<div class="mt-6 flex justify-end">
				<button
					type="button"
					onclick={copyLink}
					class="hidden min-h-11 items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--card)] px-4 py-2 text-sm font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] sm:inline-flex"
				>
					{#if copied}
						<IconCheck class="size-4" aria-hidden="true" />
						{m.docsLinkCopied()}
					{:else}
						<IconCopy class="size-4" aria-hidden="true" />
						{m.docsCopyLink()}
					{/if}
				</button>
			</div>
		</div>
		<SiteFooter />
	</main>
{/key}
