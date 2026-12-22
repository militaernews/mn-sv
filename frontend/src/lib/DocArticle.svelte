<script lang="ts">
	import { mount, onMount, unmount, untrack } from 'svelte';
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconChevronRight from '~icons/lucide/chevron-right';
	import IconCheck from '~icons/lucide/check';
	import IconCopy from '~icons/lucide/copy';
	import IconFileText from '~icons/lucide/file-text';
	import IconExternalLink from '~icons/lucide/external-link';
	import IconHistory from '~icons/lucide/history';
	import IconMessage from '~icons/lucide/message-circle';
	import IconSend from '~icons/lucide/send';
	import IconX from '~icons/lucide/x';
	import { goto } from '$app/navigation';
	import DocContents from './DocContents.svelte';
	import DocContentsBar from './DocContentsBar.svelte';
	import DocFinish from './DocFinish.svelte';
	import DocIcon from './DocIcon.svelte';
	import LoadingImage from './LoadingImage.svelte';
	import McpToken from './McpToken.svelte';
	import ProgressRing from './ProgressRing.svelte';
	import SeoHead from './SeoHead.svelte';
	import SiteFooter from './SiteFooter.svelte';
	import { reveal } from './reveal.js';
	import { focusTrap } from './focusTrap.js';
	import { groupDocs, sortDocs, type DocMeta, type DocSectionId } from './docsMeta.js';
	import { docLogo } from './docLogo.js';
	import { docProgress } from './docProgress.svelte.js';
	import { isBegun, READ_AT } from './docReading.js';
	import { contentLang, localeState } from './locale.svelte.js';
	import { m } from './paraglide/messages.js';
	import { isDark } from './prefs.svelte.js';
	import { recentDocs } from './recentDocs.svelte.js';
	import { pageKey, shortcuts } from './shortcuts.svelte.js';
	import { copyText } from './toast.svelte.js';
	import type { Doc } from './server/content/docs.js';

	let { docs, nav }: { docs: Record<'en' | 'de', Doc>; nav: DocMeta[] } = $props();

	/** Guides are prerendered in English. The article is raw HTML, which Svelte leaves as it
	 *  is while it takes over the page, so another language can only follow after that. */
	let mounted = $state(false);
	onMount(() => {
		mounted = true;
	});
	const lang = $derived(mounted ? contentLang(localeState.value) : 'en');
	const doc = $derived(docs[lang]);
	const groups = $derived(groupDocs(nav));
	const ordered = $derived(sortDocs(nav));
	const index = $derived(ordered.findIndex((page) => page.slug === doc.slug));
	const prev = $derived(index > 0 ? ordered[index - 1] : undefined);
	const next = $derived(index >= 0 && index < ordered.length - 1 ? ordered[index + 1] : undefined);
	const sections = $derived(doc.toc.filter((entry) => entry.depth === 2).length);
	const reading = $derived(docProgress.all[doc.slug]);

	const SECTION_TITLE: Record<DocSectionId, () => string> = {
		start: m.docsSectionStart,
		tools: m.docsSectionTools,
		bots: m.docsSectionBots,
		developers: m.docsSectionDevelopers,
		help: m.docsSectionHelp
	};

	let body = $state<HTMLElement>();
	let active = $state('');
	let zoomed = $state<{ src: string; alt: string } | null>(null);
	let closeButton = $state<HTMLButtonElement>();
	let zoomTrigger: HTMLElement | null = null;
	let readProgress = $state(0);
	let renders = 0;
	/** Where the last visit ended; offered until the reader moves on. */
	let resume = $state<{ id: string; text: string } | null>(null);

	$effect(() => {
		const { slug, toc } = doc;
		recentDocs.add(slug);
		untrack(() => {
			docProgress.ensureLoaded();
			const before = docProgress.all[slug];
			const at = toc.findIndex((entry) => entry.id === before?.at);
			resume = isBegun(before) && at > 0 && !window.location.hash ? toc[at] : null;
		});
	});

	// N and P leaf through the guides.
	$effect(() =>
		shortcuts.register([
			{ keys: ['N'], label: m.docsKeyNext },
			{ keys: ['P'], label: m.docsKeyPrev }
		])
	);
	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && zoomed) zoomed = null;
		if (zoomed) return;
		const key = pageKey(event);
		const target = key === 'n' ? next : key === 'p' ? prev : undefined;
		if (!target) return;
		event.preventDefault();
		void goto(target.href);
	}

	/** Turn the rendered article back into pasteable Markdown (headings, lists, code, links). */
	function htmlToMarkdown(html: string): string {
		const root = document.createElement('div');
		root.innerHTML = html;
		const inline = (node: Node): string => {
			if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
			if (node.nodeType !== Node.ELEMENT_NODE) return '';
			const el = node as HTMLElement;
			if (el.tagName === 'A') {
				const label = Array.from(el.childNodes).map(inline).join('').trim();
				const href = el.getAttribute('href') ?? '';
				return href && !href.startsWith('#') ? `[${label}](${href})` : label;
			}
			if (el.tagName === 'CODE') return '`' + el.textContent + '`';
			if (el.tagName === 'BR') return '\n';
			return Array.from(el.childNodes).map(inline).join('');
		};
		const lines: string[] = [];
		const block = (el: Element) => {
			const tag = el.tagName;
			if (/^H[1-6]$/.test(tag)) {
				lines.push('\n' + '#'.repeat(Number(tag[1])) + ' ' + inline(el).trim());
			} else if (tag === 'P' || tag === 'FIGCAPTION') {
				lines.push(inline(el).trim());
			} else if (tag === 'UL' || tag === 'OL') {
				Array.from(el.children).forEach((li, i) => {
					lines.push((tag === 'UL' ? '- ' : `${i + 1}. `) + inline(li).trim());
				});
			} else if (tag === 'PRE' || el.classList.contains('code-block')) {
				const code = el.querySelector('code')?.textContent ?? el.textContent ?? '';
				const lang = el.getAttribute('data-lang') ?? '';
				lines.push('\n```' + lang + '\n' + code.trimEnd() + '\n```');
			} else if (tag === 'BLOCKQUOTE' || tag === 'ASIDE') {
				lines.push('\n> ' + (el.textContent ?? '').replace(/\s+/g, ' ').trim());
			} else if (tag === 'FIGURE') {
				const img = el.querySelector('img');
				if (img)
					lines.push(`![${img.getAttribute('alt') ?? ''}](${img.getAttribute('src') ?? ''})`);
			} else if (tag === 'TABLE') {
				Array.from(el.querySelectorAll('tr')).forEach((tr) => {
					lines.push(
						'| ' +
							Array.from(tr.children)
								.map((c) => (c.textContent ?? '').trim())
								.join(' | ') +
							' |'
					);
				});
			} else {
				Array.from(el.children).forEach(block);
			}
		};
		Array.from(root.children).forEach(block);
		return (
			lines
				.join('\n')
				.replace(/\n{3,}/g, '\n\n')
				.trim() + '\n'
		);
	}

	const copyMarkdown = () =>
		copyText(
			`# ${doc.title}\n\n${doc.description}\n\n${htmlToMarkdown(doc.html)}`,
			m.docsCopiedMd(),
			m.toastCopyFailed()
		);

	async function share() {
		const url = window.location.origin + doc.href;
		// Phones have a share sheet that knows the reader's apps; elsewhere the link is copied.
		if (navigator.share && window.matchMedia('(hover: none)').matches) {
			try {
				await navigator.share({ title: doc.title, url });
			} catch {
				// Closed without sharing.
			}
			return;
		}
		await copyText(url, m.docsLinkCopied(), m.toastCopyFailed());
	}

	/** The "#" beside a heading copies the link to that section and moves there. */
	function onArticleClick(event: MouseEvent) {
		if (event.metaKey || event.ctrlKey || event.shiftKey) return;
		const anchor = (event.target as HTMLElement).closest<HTMLAnchorElement>('.heading-anchor');
		if (!anchor) return;
		const section = doc.toc.find((entry) => anchor.hash === `#${entry.id}`)?.text ?? doc.title;
		void copyText(anchor.href, m.docsSectionLinkCopied({ section }), m.toastCopyFailed());
	}

	// Copy buttons for code blocks, labelled in the current language
	$effect(() => {
		void doc.html;
		const label = m.docsCopyCode();
		const done = m.docsCopied();
		const blocks = Array.from(body?.querySelectorAll<HTMLElement>('.code-block') ?? []);
		for (const block of blocks) {
			if (block.querySelector('.code-copy')) continue;
			const button = document.createElement('button');
			button.type = 'button';
			button.className = 'code-copy';
			button.textContent = label;
			button.addEventListener('click', async () => {
				try {
					await navigator.clipboard.writeText(block.querySelector('code')?.textContent ?? '');
					button.textContent = done;
					setTimeout(() => (button.textContent = label), 1800);
				} catch {
					// Clipboard blocked
				}
			});
			block.append(button);
		}
	});

	// Images in the article open in a full-screen view
	$effect(() => {
		void doc.html;
		const images = Array.from(body?.querySelectorAll<HTMLImageElement>('.doc img') ?? []);
		const cleanups: (() => void)[] = [];
		for (const img of images) {
			if (img.dataset.zoom) continue;
			img.dataset.zoom = '1';
			img.tabIndex = 0;
			img.setAttribute('role', 'button');
			img.setAttribute('aria-label', m.docsZoomImage());
			const open = () => {
				zoomTrigger = img;
				zoomed = { src: img.currentSrc || img.src, alt: img.alt };
			};
			const onKey = (e: KeyboardEvent) => {
				if (e.key === 'Enter' || e.key === ' ') {
					e.preventDefault();
					open();
				}
			};
			img.addEventListener('click', open);
			img.addEventListener('keydown', onKey);
			cleanups.push(() => {
				img.removeEventListener('click', open);
				img.removeEventListener('keydown', onKey);
			});
		}
		return () => cleanups.forEach((fn) => fn());
	});

	// While the image view is open: focus its close button, lock page scroll,
	// and give focus back to the image it was opened from.
	$effect(() => {
		if (!zoomed) return;
		closeButton?.focus();
		const overflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			document.body.style.overflow = overflow;
			zoomTrigger?.focus();
		};
	});

	// How far the guide has been read and which section is on screen
	$effect(() => {
		const el = body;
		const { slug, toc } = doc;
		if (!el) return;
		const headings = Array.from(el.querySelectorAll<HTMLElement>('h2[id], h3[id]')).filter(
			(heading) => toc.some((entry) => entry.id === heading.id)
		);
		let raf = 0;
		const update = () => {
			raf = 0;
			const box = el.getBoundingClientRect();
			// Reading starts when the text reaches the site header and ends when its last line
			// is on screen. A guide that fits on the screen is read when all of it is visible.
			const way = box.height - window.innerHeight + 96;
			const share = way > 0 ? (96 - box.top) / way : Number(box.bottom <= window.innerHeight);
			readProgress = Math.min(Math.max(share, 0), 1);
			let current = headings[0];
			for (const heading of headings) {
				const offset = parseFloat(getComputedStyle(heading).scrollMarginTop) || 96;
				if (heading.getBoundingClientRect().top <= offset + 24) current = heading;
			}
			// A short last section never gets to the top of the screen.
			if (readProgress === 1 && way > 0) current = headings[headings.length - 1];
			active = current?.id ?? '';
			if (readProgress > 0) docProgress.advance(slug, readProgress * 100, active);
			if (readProgress > 0.08) resume = null;
		};
		const onScroll = () => {
			if (!raf) raf = requestAnimationFrame(update);
		};
		untrack(update);
		window.addEventListener('scroll', onScroll, { passive: true });
		window.addEventListener('resize', onScroll);
		return () => {
			window.removeEventListener('scroll', onScroll);
			window.removeEventListener('resize', onScroll);
			cancelAnimationFrame(raf);
		};
	});

	// Staying at the end for a moment ticks the guide off; flying past it does not.
	const atEnd = $derived(readProgress * 100 >= READ_AT);
	$effect(() => {
		const { slug } = doc;
		if (!atEnd) return;
		const timer = setTimeout(() => {
			if (!docProgress.all[slug]?.done) docProgress.mark(slug, true);
		}, 2500);
		return () => clearTimeout(timer);
	});

	// Flowcharts are drawn in the browser, in the colours of the current scheme
	$effect(() => {
		const dark = isDark();
		void doc.html;
		const blocks = Array.from(body?.querySelectorAll<HTMLElement>('[data-mermaid]') ?? []);
		if (!blocks.length) return;
		let cancelled = false;
		(async () => {
			const { default: mermaid } = await import('mermaid');
			const css = getComputedStyle(document.documentElement);
			const v = (name: string) => css.getPropertyValue(name).trim();
			mermaid.initialize({
				startOnLoad: false,
				securityLevel: 'strict',
				theme: 'base',
				fontFamily: 'Noto Sans, system-ui, sans-serif',
				themeVariables: {
					darkMode: dark,
					background: v('--card'),
					primaryColor: v('--bg-2'),
					primaryBorderColor: v('--accent'),
					primaryTextColor: v('--ink'),
					lineColor: v('--accent'),
					textColor: v('--ink'),
					edgeLabelBackground: v('--card'),
					tertiaryColor: v('--card')
				}
			});
			for (const block of blocks) {
				if (cancelled) return;
				try {
					const { svg } = await mermaid.render(`flow-${++renders}`, block.dataset.mermaid ?? '');
					if (!cancelled) block.innerHTML = svg;
				} catch (error) {
					console.warn('Flowchart left as text:', error);
				}
			}
		})();
		return () => (cancelled = true);
	});

	// The MCP token widget: a markdown page marks its place with `<div data-mcp-token></div>`
	// and the component is mounted there in the browser. The token itself is fetched only
	// when the reader asks for it.
	$effect(() => {
		void doc.html;
		const target = body?.querySelector<HTMLElement>('[data-mcp-token]');
		if (!target) return;
		const widget = mount(McpToken, { target });
		return () => unmount(widget);
	});
</script>

<svelte:window {onkeydown} />

{#key localeState.value}
	<SeoHead
		title="{doc.title} · {m.navDocs()} · MilitärNews"
		description={doc.description}
		path={doc.href}
		type="article"
	/>

	<div
		class="mx-auto w-full max-w-7xl px-4 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[14rem_minmax(0,1fr)_13rem]"
	>
		<!-- Section navigation: wide screens only; small screens use the breadcrumb and pager -->
		<aside class="hidden lg:block">
			<nav
				aria-label={m.docsNav()}
				class="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto pr-2 pb-6"
			>
				<a
					href="/docs"
					class="mb-5 inline-flex items-center gap-1.5 text-sm font-bold text-[var(--strong)] hover:text-[var(--accent)]"
				>
					<IconArrowLeft class="size-4" aria-hidden="true" />
					{m.docsAllPages()}
				</a>
				{#each groups as group (group.id)}
					<p class="mt-5 mb-1.5 text-xs font-bold tracking-widest text-[var(--muted)] uppercase">
						{SECTION_TITLE[group.id]()}
					</p>
					<ul class="space-y-0.5">
						{#each group.docs as page (page.slug)}
							{const current = $derived(page.slug === doc.slug)}
							<li>
								<a
									href={page.href}
									class="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition-colors {current
										? 'bg-[var(--accent-soft)] font-semibold text-[var(--strong)]'
										: 'text-[var(--muted)] hover:bg-[var(--card)] hover:text-[var(--strong)]'}"
									aria-current={current ? 'page' : undefined}
								>
									{#if docLogo(page)}
										<img
											src={docLogo(page)}
											alt=""
											width="16"
											height="16"
											loading="lazy"
											class="size-4 shrink-0 rounded-full object-cover"
										/>
									{:else}
										<DocIcon
											name={page.icon}
											class="size-4 shrink-0 {current ? 'text-[var(--accent)]' : ''}"
										/>
									{/if}
									<span class="min-w-0 flex-1">{page.text[lang].name}</span>
									{#if docProgress.all[page.slug]?.done}
										<IconCheck
											class="size-3.5 shrink-0 text-[var(--accent)]"
											role="img"
											aria-label={m.docsRead()}
										/>
									{/if}
								</a>
							</li>
						{/each}
					</ul>
				{/each}
			</nav>
		</aside>

		<main class="mx-auto w-full max-w-3xl min-w-0 lg:mx-0 lg:max-w-none">
			<nav aria-label={m.docsBreadcrumb()}>
				<ol class="flex flex-wrap items-center gap-1 text-sm text-[var(--muted)]">
					<li><a href="/docs" class="hover:text-[var(--accent)]">{m.navDocs()}</a></li>
					<li aria-hidden="true"><IconChevronRight class="size-3.5" /></li>
					<li>{SECTION_TITLE[doc.section]()}</li>
				</ol>
			</nav>

			<article class="guide mt-4 max-w-3xl">
				<header class="flex flex-wrap items-start gap-4" use:reveal={{ y: 18 }}>
					{#if doc.bot}
						<LoadingImage
							src={doc.bot.avatar}
							alt=""
							width="64"
							height="64"
							class="size-14 shrink-0 rounded-full shadow-lg ring-4 ring-[var(--accent)]/30 sm:size-16"
						/>
					{:else if docLogo(doc)}
						<LoadingImage
							src={docLogo(doc) ?? ''}
							alt=""
							width="64"
							height="64"
							class="size-14 shrink-0 rounded-full object-cover shadow-lg sm:size-16"
						/>
					{:else}
						<span
							class="grid size-14 shrink-0 place-items-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] sm:size-16"
						>
							<DocIcon name={doc.icon} class="size-7" />
						</span>
					{/if}
					<div class="min-w-0 flex-1 basis-60">
						<h1
							class="text-3xl font-extrabold tracking-tight break-words text-[var(--strong)] sm:text-4xl"
						>
							{doc.title}
						</h1>
						<p class="mt-2 text-lg leading-relaxed text-[var(--muted)]">{doc.description}</p>
						<p
							class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-[var(--muted)]"
						>
							<span>{m.docsMinRead({ minutes: doc.minutes[lang] })}</span>
							{#if sections > 0}
								<span aria-hidden="true">·</span>
								<span>{m.docsSections({ count: sections })}</span>
							{/if}
							{#if reading?.done}
								<span aria-hidden="true">·</span>
								<span class="inline-flex items-center gap-1 text-[var(--accent)]">
									<IconCheck class="size-3.5" aria-hidden="true" />
									{m.docsRead()}
								</span>
							{/if}
						</p>
						<div class="mt-4 flex flex-wrap gap-2">
							{#if doc.app}
								<a
									href={doc.app}
									class="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--accent-ink)] transition hover:brightness-110"
								>
									{m.docsOpenTool({ name: doc.title })}
									<IconArrowRight class="size-4" aria-hidden="true" />
								</a>
							{/if}
							{#if doc.bot}
								<a
									href="https://t.me/{doc.bot.username}"
									target="_blank"
									rel="noopener"
									class="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--accent-ink)] transition hover:brightness-110"
								>
									<IconSend class="size-4" aria-hidden="true" />
									@{doc.bot.username}
								</a>
							{/if}
							<button type="button" class="tool" title={m.docsCopyMd()} onclick={copyMarkdown}>
								<IconFileText class="size-4" aria-hidden="true" />
								<span class="max-sm:sr-only">{m.docsCopyMd()}</span>
							</button>
							<button type="button" class="tool" title={m.docsCopyLink()} onclick={share}>
								<IconCopy class="size-4" aria-hidden="true" />
								<span class="max-sm:sr-only">{m.docsCopyLink()}</span>
							</button>
						</div>
					</div>
				</header>

				{#if resume}
					<a href="#{resume.id}" class="resume" onclick={() => (resume = null)}>
						<IconHistory class="size-4 shrink-0" aria-hidden="true" />
						<span class="min-w-0">
							{m.docsContinueAt({ section: resume.text })}
							<strong>{m.docsContinue()}</strong>
						</span>
					</a>
				{/if}

				{#if doc.toc.length}
					<div class="contents xl:hidden">
						<DocContentsBar toc={doc.toc} {active} progress={readProgress} />
					</div>
				{/if}

				<!-- Only the "#" links inside react, and those are real links -->
				<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
				<div
					class="doc mt-8"
					bind:this={body}
					use:reveal={{ y: 14, delay: 60 }}
					onclick={onArticleClick}
				>
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- our own markdown, rendered at build time -->
					{@html doc.html}
				</div>

				<div class="mt-12" use:reveal={{ y: 14 }}>
					<DocFinish slug={doc.slug} {ordered} {lang} />
				</div>

				<aside
					use:reveal={{ y: 14 }}
					class="mt-4 flex items-start gap-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 transition-colors duration-200 hover:border-[color-mix(in_srgb,var(--accent)_30%,var(--line))]"
				>
					<IconMessage class="mt-0.5 size-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
					<div class="text-sm">
						<p class="font-bold text-[var(--strong)]">{m.docsHelpTitle()}</p>
						<p class="mt-1 text-[var(--muted)]">
							{m.docsHelpText()}
							<a
								href="https://t.me/MilitaernewsKontakt"
								target="_blank"
								rel="noopener"
								class="inline-flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline"
							>
								t.me/MilitaernewsKontakt
								<IconExternalLink class="size-3.5" aria-hidden="true" />
							</a>
						</p>
					</div>
				</aside>

				{#if prev || next}
					<nav aria-label={m.docsPagerLabel()} class="mt-8 grid grid-cols-2 gap-3">
						{#if prev}
							<a
								href={prev.href}
								rel="prev"
								class="group flex min-w-0 items-center gap-2 rounded-2xl border border-[var(--line)] p-3 transition-colors duration-200 hover:border-[var(--accent)] sm:flex-col sm:items-start sm:gap-3 sm:p-4"
							>
								<span
									class="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--bg-2)] text-[var(--muted)] transition group-hover:text-[var(--accent)] sm:size-auto sm:bg-transparent"
								>
									<IconArrowLeft class="size-4" aria-hidden="true" />
								</span>
								<span class="min-w-0 flex-1 sm:mt-2 sm:flex-none">
									<span class="block text-xs font-semibold text-[var(--muted)]">{m.docsPrev()}</span
									>
									<span
										class="mt-0.5 block truncate font-bold text-[var(--strong)] group-hover:text-[var(--accent)] sm:mt-1 sm:whitespace-normal"
									>
										{prev.text[lang].name}
									</span>
								</span>
							</a>
						{:else}
							<span class="block"></span>
						{/if}
						{#if next}
							<a
								href={next.href}
								rel="next"
								class="group flex min-w-0 items-center gap-2 rounded-2xl border border-[var(--line)] p-3 transition-colors duration-200 hover:border-[var(--accent)] sm:flex-col sm:items-end sm:gap-3 sm:p-4 sm:text-right"
							>
								<span class="min-w-0 flex-1 sm:order-1 sm:mt-2 sm:flex-none">
									<span class="block text-xs font-semibold text-[var(--muted)]">{m.docsNext()}</span
									>
									<span
										class="mt-0.5 block truncate font-bold text-[var(--strong)] group-hover:text-[var(--accent)] sm:mt-1 sm:whitespace-normal"
									>
										{next.text[lang].name}
									</span>
								</span>
								<span
									class="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--bg-2)] text-[var(--muted)] transition group-hover:text-[var(--accent)] sm:order-0 sm:size-auto sm:bg-transparent"
								>
									<IconArrowRight class="size-4" aria-hidden="true" />
								</span>
							</a>
						{/if}
					</nav>
				{/if}

				<a
					href="/docs"
					class="mt-6 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-[var(--strong)] hover:text-[var(--accent)]"
				>
					<IconArrowLeft class="size-4" aria-hidden="true" />
					{m.docsAllPages()}
				</a>
			</article>
		</main>

		{#if doc.toc.length}
			<aside class="hidden xl:block">
				<nav aria-label={m.docsOnThisPage()} class="sticky top-24">
					<div class="mb-3 flex items-center gap-2.5">
						<ProgressRing class="w-9" value={readProgress} />
						<div class="min-w-0">
							<p class="text-sm font-extrabold text-[var(--strong)] tabular-nums">
								{Math.round(readProgress * 100)}%
							</p>
							<p class="text-[10px] font-bold tracking-widest text-[var(--muted)] uppercase">
								{m.docsReadProgress()}
							</p>
						</div>
					</div>
					<p class="mb-2 text-xs font-bold tracking-widest text-[var(--muted)] uppercase">
						{m.docsOnThisPage()}
					</p>
					<div class="relative max-h-[calc(100dvh-14rem)] overflow-y-auto">
						<DocContents toc={doc.toc} {active} />
					</div>
				</nav>
			</aside>
		{/if}
	</div>
	<div class="mx-auto w-full max-w-7xl px-4 pb-10 sm:px-6"><SiteFooter /></div>
{/key}

{#if zoomed}
	<div class="zoom-layer">
		<button
			type="button"
			class="zoom-backdrop"
			aria-label={m.docsCloseImage()}
			onclick={() => (zoomed = null)}
		></button>
		<div
			class="zoom-figure"
			role="dialog"
			aria-modal="true"
			aria-label={zoomed.alt || m.docsZoomImage()}
			use:focusTrap
		>
			<img src={zoomed.src} alt={zoomed.alt} />
			<button
				bind:this={closeButton}
				type="button"
				class="zoom-close"
				aria-label={m.docsCloseImage()}
				onclick={() => (zoomed = null)}
			>
				<IconX class="size-5" aria-hidden="true" />
			</button>
		</div>
	</div>
{/if}

<style>
	.guide {
		/* Headings stop below the site header and, on small screens, the contents bar. */
		--doc-offset: calc(var(--site-header, 4rem) + 4.75rem);
	}
	@media (min-width: 80rem) {
		.guide {
			--doc-offset: calc(var(--site-header, 4rem) + 1.5rem);
		}
	}
	.tool {
		display: inline-flex;
		min-width: 2.75rem;
		min-height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding-inline: 1rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--muted);
		transition:
			border-color 150ms ease,
			color 150ms ease;
	}
	.tool:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.resume {
		display: flex;
		width: fit-content;
		max-width: 100%;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.65rem;
		margin-top: 1.5rem;
		border-radius: 0.9rem;
		background: var(--accent-soft);
		padding: 0.6rem 1rem;
		font-size: 0.875rem;
		color: var(--strong);
	}
	.resume strong {
		color: var(--accent);
	}
	.resume:hover strong {
		text-decoration: underline;
	}
	/* Click-to-zoom images in the article */
	:global(.doc img[data-zoom]) {
		cursor: zoom-in;
		transition: filter 150ms ease;
	}
	:global(.doc img[data-zoom]:hover),
	:global(.doc img[data-zoom]:focus-visible) {
		filter: brightness(1.06);
	}
	.zoom-layer {
		position: fixed;
		inset: 0;
		z-index: 80;
		display: grid;
		place-items: center;
		padding: 1.25rem;
	}
	.zoom-backdrop {
		position: absolute;
		inset: 0;
		border: 0;
		cursor: zoom-out;
		background: color-mix(in srgb, var(--bg) 42%, black);
		backdrop-filter: blur(6px);
		animation: zoom-fade 200ms ease both;
	}
	.zoom-figure {
		position: relative;
		display: flex;
		max-width: min(92vw, 64rem);
		max-height: 88dvh;
		align-items: center;
		justify-content: center;
		animation: zoom-pop 340ms cubic-bezier(0.2, 1.4, 0.3, 1) both;
	}
	.zoom-figure img {
		max-width: 100%;
		max-height: 88dvh;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		box-shadow: 0 24px 80px rgb(0 0 0 / 45%);
	}
	.zoom-close {
		position: absolute;
		top: -0.85rem;
		right: -0.85rem;
		display: grid;
		place-items: center;
		width: 2.6rem;
		height: 2.6rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		color: var(--strong);
		box-shadow: 0 6px 20px rgb(0 0 0 / 25%);
		transition:
			transform 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}
	.zoom-close:hover {
		transform: rotate(90deg) scale(1.06);
		border-color: var(--accent);
		color: var(--accent);
	}
	@keyframes zoom-fade {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
	@keyframes zoom-pop {
		from {
			opacity: 0;
			transform: scale(0.92) translateY(10px);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.zoom-backdrop,
		.zoom-figure,
		.zoom-close {
			animation: none;
			transition: none;
		}
		.zoom-close:hover {
			transform: none;
		}
	}
</style>
