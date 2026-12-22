<script lang="ts">
	import { onMount } from 'svelte';
	import IconCopy from '~icons/lucide/copy';
	import Notice from '#lib/arrival/Notice.svelte';
	import { formatDate } from '#lib/date.js';
	import DocContents from '#lib/DocContents.svelte';
	import DocContentsBar from '#lib/DocContentsBar.svelte';
	import FilterChips from '#lib/FilterChips.svelte';
	import { following } from '#lib/following.js';
	import { isUnfinished, LEGAL_HREF, LEGAL_SLUGS, LEGAL_SUMMARY, LEGAL_TITLE } from '#lib/legal.js';
	import { contentLang, localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { QUIET } from '#lib/profile/buttons.js';
	import type { Lang } from '#lib/projects.js';
	import SeoHead from '#lib/SeoHead.svelte';
	import { LAST_UPDATED } from '#lib/site.js';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { copyText } from '#lib/toast.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const TEXTS: { id: Lang; label: string }[] = [
		{ id: 'de', label: 'Deutsch' },
		{ id: 'en', label: 'English' }
	];
	/** The texts exist in two languages; until somebody picks one it goes by that of the site. */
	let picked = $state<Lang | null>(null);
	// The page arrives rendered in English, and Svelte keeps raw HTML that differs while it takes
	// over: the text would stay English below German headings. So the language changes after that.
	let mounted = $state(false);
	onMount(() => {
		mounted = true;
	});
	const lang = $derived(picked ?? (mounted ? contentLang(localeState.value) : 'en'));
	const sections = $derived(data.docs[lang]);
	const toc = $derived(sections.map(({ id, title }) => ({ id, text: title, depth: 2 as const })));

	let active = $state('');
	let share = $state(0);

	/** The "#" beside a heading moves there and copies the link on the way. */
	function copyLink(event: MouseEvent, id: string, section: string) {
		if (event.metaKey || event.ctrlKey || event.shiftKey) return;
		const url = `${location.origin}${LEGAL_HREF(data.slug)}#${id}`;
		void copyText(url, m.docsSectionLinkCopied({ section }), m.toastCopyFailed());
	}
</script>

{#key localeState.value}
	{const title = $derived(LEGAL_TITLE[data.slug]())}
	<SeoHead {title} description={LEGAL_SUMMARY[data.slug]()} path={LEGAL_HREF(data.slug)} />
	<main class="legal-page">
		<nav class="papers" aria-label={m.aboutLegal()}>
			{#each LEGAL_SLUGS as slug (slug)}
				<a href={LEGAL_HREF(slug)} aria-current={slug === data.slug ? 'page' : undefined}>
					{LEGAL_TITLE[slug]()}
				</a>
			{/each}
		</nav>

		<header>
			<div class="min-w-0">
				<h1>{title}</h1>
				<p>{LEGAL_SUMMARY[data.slug]()}</p>
				<p class="date">{m.legalUpdated()}: {formatDate(LAST_UPDATED)}</p>
			</div>
			<FilterChips
				options={TEXTS}
				value={lang}
				label={m.legalTextLanguage()}
				onpick={(id) => (picked = id)}
			/>
		</header>
		{#if isUnfinished(sections)}<Notice tone="hint" text={m.legalNotice()} />{/if}

		<div class="spread">
			<nav class="beside" aria-label={m.docsOnThisPage()}>
				<p aria-hidden="true">{m.docsOnThisPage()}</p>
				<DocContents {toc} {active} />
			</nav>
			<div class="min-w-0">
				<div class="above"><DocContentsBar {toc} {active} progress={share} /></div>
				<article
					class="doc"
					{lang}
					{@attach following((id, far) => {
						active = id;
						share = far;
					})}
				>
					{#each sections as section (section.id)}
						<h2 id={section.id}>
							<span>{section.title}</span>
							<a
								class="heading-anchor"
								href="#{section.id}"
								aria-label="{m.docsAnchor()}: {section.title}"
								onclick={(event) => copyLink(event, section.id, section.title)}>#</a
							>
						</h2>
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- our own markdown, rendered at build time -->
						{@html section.html}
						{#if section.form}
							<button
								type="button"
								class={QUIET}
								lang={localeState.value}
								onclick={() =>
									copyText(section.form ?? '', m.legalFormCopied(), m.toastCopyFailed())}
							>
								<IconCopy class="size-4" aria-hidden="true" />
								{m.legalCopyForm()}
							</button>
						{/if}
					{/each}
				</article>
			</div>
		</div>
		<SiteFooter />
	</main>
{/key}

<style>
	.legal-page {
		--doc-offset: calc(var(--site-header, 4rem) + 4.75rem);
		container-type: inline-size;
		width: min(100%, 62rem);
		margin-inline: auto;
		padding: 1.25rem 1rem 2rem;
	}
	.papers {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.25rem;
		padding: 0.25rem;
		border: 1px solid var(--line);
		border-radius: 1.125rem;
		background: var(--card);
	}
	.papers a {
		display: grid;
		place-items: center;
		min-height: 2.75rem;
		padding: 0.25rem 0.5rem;
		border-radius: 0.9rem;
		font-size: 0.9375rem;
		font-weight: 700;
		line-height: 1.2;
		text-align: center;
		color: var(--muted);
		transition:
			background-color 150ms ease,
			color 150ms ease;
	}
	.papers a:hover {
		color: var(--accent);
	}
	.papers a[aria-current] {
		background: var(--accent-soft);
		color: var(--strong);
		box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--accent) 45%, transparent);
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		justify-content: space-between;
		gap: 0.75rem 1.5rem;
		margin-block: 1.75rem 1.25rem;
	}
	h1 {
		font-size: clamp(1.75rem, 1.4rem + 1.6vw, 2.5rem);
		font-weight: 800;
		line-height: 1.15;
		color: var(--strong);
		overflow-wrap: break-word;
	}
	header p {
		margin-top: 0.25rem;
		line-height: 1.5;
		color: var(--muted);
	}
	header .date {
		font-size: 0.875rem;
	}
	.beside {
		display: none;
	}
	.above {
		display: contents;
	}
	article {
		margin-top: 1.5rem;
	}
	/* A title that fills the line would push the "#" into one of its own. */
	article h2 {
		display: flex;
		align-items: baseline;
	}
	article .heading-anchor {
		display: grid;
		flex: none;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		margin: -0.75rem 0;
	}
	@container (min-width: 40rem) {
		.papers {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
	@container (min-width: 52rem) {
		.spread {
			--doc-offset: calc(var(--site-header, 4rem) + 1.5rem);
			display: grid;
			grid-template-columns: 15rem minmax(0, 1fr);
			gap: 2.5rem;
			margin-top: 1.75rem;
		}
		.beside {
			display: block;
			position: sticky;
			top: calc(var(--site-header, 4rem) + 1.5rem);
			align-self: start;
			overflow-y: auto;
			max-height: calc(100dvh - var(--site-header, 4rem) - 3rem);
		}
		.beside p {
			margin-bottom: 0.5rem;
			font-size: 0.875rem;
			font-weight: 700;
			color: var(--strong);
		}
		.above {
			display: none;
		}
		article {
			margin-top: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.papers a {
			transition: none;
		}
	}
</style>
