<script lang="ts">
	import SiteFooter from '#lib/SiteFooter.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import { reveal } from '#lib/reveal.js';
	import { m } from '#lib/paraglide/messages.js';
	import { contentLang, localeState } from '#lib/locale.svelte.js';
	import { LEGAL_HREF, LEGAL_LABELS, LEGAL_SLUGS } from '#lib/legal.js';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
</script>

{#key localeState.value}
	<SeoHead title={s('aboutLegal')} description={s('aboutLegalText')} path="/legal" />

	<main class="mx-auto max-w-3xl px-4 py-12 sm:px-6">
		<div use:reveal={{ y: 18 }}>
			<h1 class="text-3xl font-extrabold text-[var(--strong)] sm:text-4xl">{s('aboutLegal')}</h1>
			<p class="mt-2 text-[var(--muted)]">{s('aboutLegalText')}</p>
		</div>
		<ul class="mt-8 grid gap-3 sm:grid-cols-2">
			{#each LEGAL_SLUGS as slug, i (slug)}
				<li use:reveal={{ y: 14, delay: Math.min(i * 40, 160) }}>
					<a
						href={LEGAL_HREF(slug)}
						class="block h-full rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--accent)] hover:shadow-md"
					>
						<span class="block font-bold">{LEGAL_LABELS[slug][contentLang(localeState.value)]}</span
						>
						<span class="mt-1 block text-sm text-[var(--muted)]">
							{s(`legal${slug[0].toUpperCase()}${slug.slice(1)}Summary`)}
						</span>
					</a>
				</li>
			{/each}
		</ul>
		<SiteFooter />
	</main>
{/key}
