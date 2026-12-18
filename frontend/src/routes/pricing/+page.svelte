<script lang="ts">
	import SiteFooter from '#lib/SiteFooter.svelte';
	import IconLock from '~icons/lucide/lock-keyhole';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import IconServer from '~icons/lucide/server';
	import SubscriptionPlans from '#lib/SubscriptionPlans.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import { reveal } from '#lib/reveal.js';
	import { m } from '#lib/paraglide/messages.js';
	import { contentLang, localeState } from '#lib/locale.svelte.js';
	import { projectForPath } from '#lib/projects.js';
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
	// A paywalled tool sent the visitor here: showcase that tool, not a bare lock.
	const tool = $derived(data.next ? projectForPath(data.next) : undefined);
	const lang = $derived(contentLang(localeState.value));
</script>

{#key localeState.value}
	<SeoHead title={m.plansTitle()} description={m.plansText()} path="/pricing" />
	<main class="mx-auto max-w-3xl px-4 py-12 sm:px-6">
		<div use:reveal={{ y: 18 }}>
			<h1 class="text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
				{m.plansTitle()}
			</h1>
			<p class="mt-2 text-[var(--muted)]">{m.plansText()}</p>
			{#if tool}
				<section
					class="mt-6 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-sm"
					use:reveal={{ y: 18, delay: 60 }}
				>
					<header
						class="flex items-center gap-3 border-b border-[var(--line)] bg-[var(--bg-2)] p-5"
					>
						{#if tool.image}
							<img
								src={tool.image}
								alt=""
								width="44"
								height="44"
								decoding="async"
								loading="lazy"
								class="size-11 shrink-0 rounded-xl"
							/>
						{/if}
						<div class="min-w-0">
							<p class="text-xs font-bold tracking-wider text-[var(--accent)] uppercase">
								{tool.text[lang].audience}
							</p>
							<h2 class="text-xl font-extrabold text-[var(--strong)]">
								{tool.text[lang].name}
							</h2>
						</div>
					</header>
					<div class="p-5">
						<p class="font-bold text-[var(--strong)]">{tool.text[lang].tagline}</p>
						<p class="mt-1 text-sm text-[var(--muted)]">{tool.text[lang].description}</p>
						<ul class="mt-4 grid gap-2 sm:grid-cols-2">
							{#each tool.text[lang].features as feature}
								<li class="flex items-start gap-2 text-sm text-[var(--muted)]">
									<IconCheck
										class="mt-0.5 size-4 shrink-0 text-[var(--accent)]"
										aria-hidden="true"
									/>
									{feature}
								</li>
							{/each}
						</ul>
						<p
							class="mt-5 flex items-center gap-2 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-3 text-sm font-bold text-[var(--accent)]"
						>
							<IconLock class="size-4 shrink-0" aria-hidden="true" />
							{m.pricingToolLocked({ tool: tool.text[lang].name })}
						</p>
					</div>
				</section>
			{:else if data.gated}
				<p
					class="flex items-center gap-2 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-3 text-sm font-bold text-[var(--accent)]"
				>
					<IconLock class="size-4" aria-hidden="true" />
					{m.pricingRequired()}
				</p>
			{/if}
			<SubscriptionPlans
				plan={data.plan}
				role={data.role}
				exp={data.exp}
				telegram={data.telegram}
				showHeading={false}
			/>
			<p class="mt-4 flex items-start gap-2 text-xs text-[var(--muted)]">
				<IconServer class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
				{m.pricingCostNote()}
			</p>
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
