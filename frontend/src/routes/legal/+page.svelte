<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import IconArrow from '~icons/lucide/arrow-right';
	import { searchParts } from '#lib/docsSearch.js';
	import { highlightWords } from '#lib/highlight.js';
	import { LEGAL_HREF, LEGAL_SLUGS, LEGAL_SUMMARY, LEGAL_TITLE } from '#lib/legal.js';
	import { contentLang, localeState } from '#lib/locale.svelte.js';
	import { keepInUrl } from '#lib/navigate.js';
	import { m } from '#lib/paraglide/messages.js';
	import { revealing } from '#lib/reveal.js';
	import SearchField from '#lib/SearchField.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let q = $state('');
	let ready = $state(false);
	// The page is prerendered, so its address is read in the browser only.
	onMount(() => {
		q = new URLSearchParams(location.search).get('q') ?? '';
		ready = true;
	});
	$effect(() => (ready ? keepInUrl({ q: [q.trim(), ''] }) : undefined));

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
		{#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}
	{/each}
{/snippet}

{#key localeState.value}
	<SeoHead title={m.aboutLegal()} description={m.aboutLegalText()} path="/legal" />
	<main class="legal-index">
		<h1>{m.aboutLegal()}</h1>
		<p class="lead">{m.aboutLegalText()}</p>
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

		{#if q.trim()}
			{#if hits.length}
				<ul class="hits">
					{#each hits as hit (hit.href)}
						{const slug = $derived(LEGAL_SLUGS.find((known) => known === hit.slug))}
						<li>
							<a href={hit.href}>
								<span class="where">{slug && LEGAL_TITLE[slug]()}</span>
								<strong>{@render marked(hit.title)}</strong>
								<span class="around">{@render marked(hit.snippet)}</span>
							</a>
						</li>
					{/each}
				</ul>
			{:else}
				<div class="nothing" role="status">
					<p class="font-bold text-[var(--strong)]">{m.docsNothing({ query: q.trim() })}</p>
					<p>{m.docsNothingHint()}</p>
				</div>
			{/if}
		{:else}
			<ul class="papers">
				{#each LEGAL_SLUGS as slug, index (slug)}
					<li {@attach revealing({ y: 14, delay: index * 40 })}>
						<a href={LEGAL_HREF(slug)} class="paper">
							<strong>{LEGAL_TITLE[slug]()}</strong>
							<span>{LEGAL_SUMMARY[slug]()}</span>
							<IconArrow aria-hidden="true" />
						</a>
						<ul class="parts" {lang}>
							{#each data.parts[lang].filter((part) => part.slug === slug) as part (part.id)}
								<li><a href="{LEGAL_HREF(slug)}#{part.id}">{part.title}</a></li>
							{/each}
						</ul>
					</li>
				{/each}
			</ul>
		{/if}
		<SiteFooter />
	</main>
{/key}

<style>
	.legal-index {
		container-type: inline-size;
		width: min(100%, 62rem);
		margin-inline: auto;
		padding: 2rem 1rem;
	}
	h1 {
		font-size: clamp(1.75rem, 1.4rem + 1.6vw, 2.5rem);
		font-weight: 800;
		line-height: 1.15;
		color: var(--strong);
	}
	.lead {
		margin-top: 0.25rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.papers,
	.hits {
		display: grid;
		gap: 0.75rem;
		margin-top: 1.25rem;
	}
	.papers > li,
	.hits a {
		border: 1px solid var(--line);
		border-radius: 1.125rem;
		background: var(--card);
		transition: border-color 150ms ease;
	}
	.papers > li:hover,
	.hits a:hover {
		border-color: var(--accent);
	}
	.paper {
		position: relative;
		display: grid;
		gap: 0.15rem;
		padding: 1rem 3rem 1rem 1.125rem;
		border-radius: inherit;
		line-height: 1.5;
		color: var(--muted);
	}
	.paper strong {
		font-size: 1.125rem;
		color: var(--strong);
	}
	.paper :global(svg) {
		position: absolute;
		top: 50%;
		right: 1.125rem;
		width: 1.125rem;
		height: 1.125rem;
		translate: 0 -50%;
		color: var(--accent);
		transition: translate 150ms ease;
	}
	.paper:hover :global(svg) {
		translate: 3px -50%;
	}
	/* On phones the search leads to a section, and the document has its own contents. */
	.parts {
		display: none;
	}
	.hits a {
		display: grid;
		gap: 0.15rem;
		padding: 0.875rem 1.125rem;
		line-height: 1.5;
	}
	.hits strong {
		color: var(--strong);
	}
	.where {
		font-size: 0.8125rem;
		font-weight: 700;
		color: var(--accent);
	}
	.around {
		font-size: 0.9375rem;
		color: var(--muted);
	}
	mark {
		border-radius: 0.3em;
		padding: 0 0.12em;
		background: color-mix(in srgb, var(--accent) 24%, transparent);
		color: inherit;
	}
	.nothing {
		margin-top: 1.25rem;
		padding: 1.5rem 1.125rem;
		border: 1px dashed var(--line);
		border-radius: 1.125rem;
		line-height: 1.5;
		text-align: center;
		color: var(--muted);
	}
	@container (min-width: 40rem) {
		.papers {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 1rem;
		}
		.parts {
			display: grid;
			margin: 0 1.125rem 0.875rem;
			padding-top: 0.5rem;
			border-top: 1px solid var(--line);
		}
		.parts a {
			display: block;
			padding-block: 0.35rem;
			font-size: 0.9375rem;
			line-height: 1.4;
			color: var(--muted);
		}
		.parts a:hover {
			color: var(--accent);
			text-decoration: underline;
		}
		.paper :global(svg) {
			top: 1.9rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.papers > li,
		.hits a,
		.paper :global(svg) {
			transition: none;
		}
	}
</style>
