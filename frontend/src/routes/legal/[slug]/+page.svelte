<script lang="ts">
	import { onMount } from 'svelte';
	import IconCopy from '~icons/lucide/copy';
	import Notice from '#lib/Notice.svelte';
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
	import PageHeader from '#lib/PageHeader.svelte';
	import PageShell from '#lib/PageShell.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import { LAST_UPDATED } from '#lib/site.js';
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
	<PageShell class="@container [--doc-offset:calc(var(--site-header)_+_4.75rem)]">
		<nav
			class="grid grid-cols-2 gap-1 rounded-card border border-line bg-card p-1 @min-[40rem]:grid-cols-4"
			aria-label={m.aboutLegal()}
		>
			{#each LEGAL_SLUGS as slug (slug)}
				<a
					class="grid min-h-11 place-items-center rounded-[0.9rem] px-2 py-1 text-center text-[0.9375rem] leading-[1.2] font-bold text-muted transition-colors duration-150 ease-[ease] hover:text-accent aria-[current=page]:bg-accent-soft aria-[current=page]:text-strong aria-[current=page]:shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--accent)_45%,transparent)] motion-reduce:transition-none"
					href={LEGAL_HREF(slug)}
					aria-current={slug === data.slug ? 'page' : undefined}
				>
					{LEGAL_TITLE[slug]()}
				</a>
			{/each}
		</nav>

		<PageHeader {title} lead={LEGAL_SUMMARY[data.slug]()}>
			<div class="mt-3 flex flex-wrap items-center gap-3">
				<p>{m.legalUpdated()}: {formatDate(LAST_UPDATED)}</p>
				<FilterChips
					options={TEXTS}
					value={lang}
					label={m.legalTextLanguage()}
					onpick={(id) => (picked = id)}
				/>
			</div>
		</PageHeader>
		{#if isUnfinished(sections)}<Notice tone="hint" text={m.legalNotice()} />{/if}

		<div
			class="@min-[52rem]:mt-7 @min-[52rem]:grid @min-[52rem]:grid-cols-[15rem_minmax(0,1fr)] @min-[52rem]:gap-10 @min-[52rem]:[--doc-offset:calc(var(--site-header)_+_1.5rem)]"
		>
			<nav
				class="hidden @min-[52rem]:sticky @min-[52rem]:top-[calc(var(--site-header)_+_1.5rem)] @min-[52rem]:block @min-[52rem]:max-h-[calc(100dvh_-_var(--site-header)_-_3rem)] @min-[52rem]:self-start @min-[52rem]:overflow-y-auto"
				aria-label={m.docsOnThisPage()}
			>
				<p class="mb-2 text-sm font-bold text-strong" aria-hidden="true">{m.docsOnThisPage()}</p>
				<DocContents {toc} {active} />
			</nav>
			<div class="min-w-0">
				<div class="contents @min-[52rem]:hidden">
					<DocContentsBar {toc} {active} progress={share} />
				</div>
				<article
					class="doc mt-6 @min-[52rem]:mt-0"
					{lang}
					{@attach following((id, far) => {
						active = id;
						share = far;
					})}
				>
					{#each sections as section (section.id)}
						<h2 id={section.id} class="flex items-baseline">
							<span>{section.title}</span>
							<a
								class="heading-anchor -my-3 mx-0! grid size-11 flex-none place-items-center"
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
	</PageShell>
{/key}
