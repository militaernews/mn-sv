<script lang="ts">
	import { goto } from '$app/navigation';
	import { building } from '$app/env';
	import { page } from '$app/state';
	import IconArrow from '~icons/lucide/arrow-right';
	import { searchParts } from '#lib/docsSearch.js';
	import { highlightWords } from '#lib/highlight.js';
	import { LEGAL_HREF, LEGAL_SLUGS, LEGAL_SUMMARY, LEGAL_TITLE } from '#lib/legal.js';
	import { contentLang, localeState } from '#lib/locale.svelte.js';
	import { keepInUrl } from '#lib/navigate.js';
	import { m } from '#lib/paraglide/messages.js';
	import { revealing } from '#lib/reveal.js';
	import EmptyState from '#lib/EmptyState.svelte';
	import PageHeader from '#lib/PageHeader.svelte';
	import PageShell from '#lib/PageShell.svelte';
	import SearchField from '#lib/SearchField.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// Search params are unavailable while prerendering the page to a static file.
	const params = building ? new URLSearchParams() : page.url.searchParams;
	let q = $state(params.get('q') ?? '');
	$effect(() => keepInUrl({ q: [q.trim(), ''] }));

	const lang = $derived(contentLang(localeState.value));
	const search = (text: string, language: 'de' | 'en') =>
		searchParts(data.parts[language], text, 12, '/legal');
	/** Somebody may know the word in the other language only. */
	const hits = $derived.by(() => {
		const text = q.trim();
		if (!text) return [];
		const own = search(text, lang);
		return own.length ? own : search(text, lang === 'de' ? 'en' : 'de');
	});
</script>

{#snippet marked(text: string)}
	{#each highlightWords(text, q) as part, index (index)}
		{#if part.hit}<mark class="rounded-[0.3em] bg-accent/25 px-[0.12em] text-inherit"
				>{part.text}</mark
			>{:else}{part.text}{/if}
	{/each}
{/snippet}

{#key localeState.value}
	<SeoHead title={m.aboutLegal()} description={m.aboutLegalText()} path="/legal" />
	<PageShell class="@container">
		<PageHeader title={m.aboutLegal()} lead={m.aboutLegalText()}>
			<SearchField
				bind:value={q}
				label={m.legalSearch()}
				found={m.cmdPaletteResults({ count: hits.length })}
				enterkeyhint="go"
				class="mt-6"
				onkeydown={(event) => {
					if (event.key === 'Enter' && hits[0]) void goto(hits[0].href);
				}}
			/>
		</PageHeader>

		{#if q.trim()}
			{#if hits.length}
				<ul class="mt-5 grid gap-3">
					{#each hits as hit (hit.href)}
						{const slug = $derived(LEGAL_SLUGS.find((known) => known === hit.slug))}
						<li>
							<a
								class="grid gap-[0.15rem] rounded-card border border-line bg-card px-[1.125rem] py-[0.875rem] leading-normal transition-colors duration-150 ease-[ease] hover:border-accent motion-reduce:transition-none"
								href={hit.href}
							>
								<span class="text-[0.8125rem] font-bold text-accent"
									>{slug && LEGAL_TITLE[slug]()}</span
								>
								<strong class="text-strong">{@render marked(hit.title)}</strong>
								<span class="text-[0.9375rem] text-muted">{@render marked(hit.snippet)}</span>
							</a>
						</li>
					{/each}
				</ul>
			{:else}
				<EmptyState title={m.docsNothing({ query: q.trim() })} text={m.docsNothingHint()} />
			{/if}
		{:else}
			<ul class="mt-5 grid gap-3 @min-[40rem]:grid-cols-2 @min-[40rem]:gap-4">
				{#each LEGAL_SLUGS as slug, index (slug)}
					<li
						class="rounded-card border border-line bg-card transition-colors duration-150 ease-[ease] hover:border-accent motion-reduce:transition-none"
						{@attach revealing({ y: 14, delay: index * 40 })}
					>
						<a
							class="group/paper relative grid gap-[0.15rem] rounded-[inherit] py-4 pr-12 pl-[1.125rem] leading-normal text-muted"
							href={LEGAL_HREF(slug)}
						>
							<strong class="text-[1.125rem] text-strong">{LEGAL_TITLE[slug]()}</strong>
							<span>{LEGAL_SUMMARY[slug]()}</span>
							<IconArrow
								class="absolute top-1/2 right-[1.125rem] size-[1.125rem] text-accent transition-[translate] duration-150 ease-[ease] [translate:0_-50%] group-hover/paper:[translate:3px_-50%] motion-reduce:transition-none motion-reduce:group-hover/paper:[translate:0_-50%] @min-[40rem]:top-[1.9rem]"
								aria-hidden="true"
							/>
						</a>
						<ul
							class="hidden @min-[40rem]:mx-[1.125rem] @min-[40rem]:mb-[0.875rem] @min-[40rem]:grid @min-[40rem]:border-t @min-[40rem]:border-line @min-[40rem]:pt-2"
							{lang}
						>
							{#each data.parts[lang].filter((part) => part.slug === slug) as part (part.id)}
								<li>
									<a
										class="block py-[0.35rem] text-[0.9375rem] leading-[1.4] text-muted hover:text-accent hover:underline"
										href="{LEGAL_HREF(slug)}#{part.id}">{part.title}</a
									>
								</li>
							{/each}
						</ul>
					</li>
				{/each}
			</ul>
		{/if}
	</PageShell>
{/key}
