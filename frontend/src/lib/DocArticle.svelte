<script lang="ts">
	import IconArrowLeft from '~icons/lucide/arrow-left';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconChevronRight from '~icons/lucide/chevron-right';
	import IconCheck from '~icons/lucide/check';
	import IconCopy from '~icons/lucide/copy';
	import IconFileText from '~icons/lucide/file-text';
	import IconExternalLink from '~icons/lucide/external-link';
	import IconListTree from '~icons/lucide/list-tree';
	import IconMessage from '~icons/lucide/message-circle';
	import IconSend from '~icons/lucide/send';
	import IconX from '~icons/lucide/x';
	import DocIcon from './DocIcon.svelte';
	import LoadingImage from './LoadingImage.svelte';
	import SeoHead from './SeoHead.svelte';
	import SiteFooter from './SiteFooter.svelte';
	import { reveal } from './reveal.js';
	import { groupDocs, sortDocs, type DocMeta, type DocSectionId } from './docsMeta.js';
	import { docLogo } from './docLogo.js';
	import { localeState } from './locale.svelte.js';
	import { m } from './paraglide/messages.js';
	import { isDark } from './prefs.svelte.js';
	import { recentDocs } from './recentDocs.svelte.js';
	import { docFavorites } from './docFavorites.svelte.js';
	import IconStar from '~icons/lucide/star';
	import type { Doc } from './server/content/docs.js';

	let { docs, nav }: { docs: Record<'en' | 'de', Doc>; nav: DocMeta[] } = $props();

	const lang = $derived(localeState.value);
	const doc = $derived(docs[lang]);
	const groups = $derived(groupDocs(nav));
	const ordered = $derived(sortDocs(nav));
	const index = $derived(ordered.findIndex((page) => page.slug === doc.slug));
	const prev = $derived(index > 0 ? ordered[index - 1] : undefined);
	const next = $derived(index >= 0 && index < ordered.length - 1 ? ordered[index + 1] : undefined);
	const reading = $derived.by(() => {
		const text = doc.html
			.replace(/<[^>]+>/g, ' ')
			.replace(/\s+/g, ' ')
			.trim();
		const words = text ? text.split(' ').length : 0;
		const minutes = Math.max(1, Math.round(words / 220));
		const sections = (doc.html.match(/<h2[\s>]/g) || []).length;
		return { minutes, sections };
	});

	const SECTION_TITLE: Record<DocSectionId, () => string> = {
		start: m.docsSectionStart,
		tools: m.docsSectionTools,
		bots: m.docsSectionBots,
		developers: m.docsSectionDevelopers,
		help: m.docsSectionHelp
	};

	let body = $state<HTMLElement>();
	let active = $state('');
	let copied = $state(false);
	let linkCopied = $state(false);
	let mdCopied = $state(false);
	let zoomed = $state<{ src: string; alt: string } | null>(null);
	let closeButton = $state<HTMLButtonElement>();
	let zoomTrigger: HTMLElement | null = null;
	let readProgress = $state(0);
	let renders = 0;

	$effect(() => {
		if (typeof window === 'undefined') return;
		recentDocs.add(doc.slug);
		docFavorites.ensureLoaded();
	});

	async function copyForLlm() {
		try {
			await navigator.clipboard.writeText(m.docsLlmSnippet());
			copied = true;
			setTimeout(() => (copied = false), 1800);
		} catch {
			// Clipboard blocked: nothing to do, the snippet is also on the page
		}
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

	async function copyMarkdown() {
		try {
			await navigator.clipboard.writeText(
				`# ${doc.title}\n\n${doc.description}\n\n${htmlToMarkdown(doc.html)}`
			);
			mdCopied = true;
			setTimeout(() => (mdCopied = false), 1800);
		} catch {}
	}

	async function copyLink() {
		const url = window.location.href;
		try {
			await navigator.clipboard.writeText(url);
			linkCopied = true;
			setTimeout(() => (linkCopied = false), 1800);
			return;
		} catch {
			// Clipboard blocked; fall back to native share when available.
		}
		try {
			if (navigator.share) await navigator.share({ title: doc.title, url });
		} catch {
			// Share dismissed or unavailable.
		}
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

	// Quick "copy link to section" buttons for headings
	$effect(() => {
		void doc.html;
		const headings = Array.from(body?.querySelectorAll<HTMLElement>('h2[id], h3[id]') ?? []);
		for (const heading of headings) {
			if (heading.querySelector('.heading-copy')) continue;
			const button = document.createElement('button');
			button.type = 'button';
			button.className = 'heading-copy';
			button.setAttribute('aria-label', m.docsCopyLink());
			button.title = m.docsCopyLink();
			button.textContent = '#';
			button.addEventListener('click', async (e) => {
				e.preventDefault();
				const url = new URL(window.location.href);
				url.hash = heading.id;
				try {
					await navigator.clipboard.writeText(url.href);
					button.textContent = '✓';
					setTimeout(() => (button.textContent = '#'), 1400);
				} catch {
					window.location.hash = heading.id;
				}
			});
			heading.append(button);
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

	// How far the article has been read, for the ring in the table of contents
	$effect(() => {
		const el = body;
		if (!el || typeof window === 'undefined') return;
		let raf = 0;
		const update = () => {
			raf = 0;
			const rect = el.getBoundingClientRect();
			// Reading starts below the sticky header and ends when the article's
			// bottom reaches the bottom of the viewport.
			const passed = -rect.top + 96;
			const total = Math.max(rect.height - window.innerHeight + 96, 1);
			readProgress = Math.min(Math.max(passed / total, 0), 1);
		};
		const onScroll = () => {
			if (!raf) raf = requestAnimationFrame(update);
		};
		update();
		window.addEventListener('scroll', onScroll, { passive: true });
		window.addEventListener('resize', onScroll);
		return () => {
			window.removeEventListener('scroll', onScroll);
			window.removeEventListener('resize', onScroll);
			cancelAnimationFrame(raf);
		};
	});

	// Highlight the section being read in the table of contents
	$effect(() => {
		void doc.html;
		const headings = Array.from(body?.querySelectorAll<HTMLElement>('h2[id], h3[id]') ?? []);
		active = headings[0]?.id ?? '';
		if (!headings.length || !('IntersectionObserver' in window)) return;
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) if (entry.isIntersecting) active = entry.target.id;
			},
			{ rootMargin: '-96px 0px -70% 0px' }
		);
		for (const heading of headings) observer.observe(heading);
		return () => observer.disconnect();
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
</script>

{#snippet toc(compact: boolean)}
	<ul class="space-y-0.5 border-l border-[var(--line)] text-sm">
		{#each doc.toc as entry (entry.id)}
			<li>
				<a
					href="#{entry.id}"
					class="-ml-px block border-l-2 py-1 transition-colors hover:text-[var(--accent)] {entry.depth ===
					3
						? 'pl-6'
						: 'pl-3'} {!compact && active === entry.id
						? 'border-[var(--accent)] font-semibold text-[var(--strong)]'
						: 'border-transparent text-[var(--muted)]'}"
					aria-current={!compact && active === entry.id ? 'location' : undefined}
				>
					{entry.text}
				</a>
			</li>
		{/each}
	</ul>
{/snippet}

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
							{@const current = page.slug === doc.slug}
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
									{page.text[lang].name}
								</a>
							</li>
						{/each}
					</ul>
				{/each}
			</nav>
		</aside>

		<main id="main" class="mx-auto w-full max-w-3xl min-w-0 lg:mx-0 lg:max-w-none">
			<nav aria-label={m.docsBreadcrumb()}>
				<ol class="flex flex-wrap items-center gap-1 text-sm text-[var(--muted)]">
					<li><a href="/docs" class="hover:text-[var(--accent)]">{m.navDocs()}</a></li>
					<li aria-hidden="true"><IconChevronRight class="size-3.5" /></li>
					<li>{SECTION_TITLE[doc.section]()}</li>
				</ol>
			</nav>

			<article class="mt-4 max-w-3xl">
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
						<div class="flex items-start gap-3">
							<h1
								class="min-w-0 text-3xl font-extrabold tracking-tight break-words text-[var(--strong)] sm:text-4xl"
							>
								{doc.title}
							</h1>
							<button
								type="button"
								class="fav-btn mt-1 grid size-10 shrink-0 place-items-center rounded-full border border-[var(--line)] bg-[var(--card)] text-[var(--muted)] transition hover:scale-110 hover:border-[var(--accent)] hover:text-[var(--accent)] pointer-coarse:size-12 pointer-coarse:hover:scale-100"
								class:is-fav={docFavorites.has(doc.slug)}
								aria-label={docFavorites.has(doc.slug)
									? m.toolsFavoriteRemove()
									: m.toolsFavoriteAdd()}
								aria-pressed={docFavorites.has(doc.slug)}
								title={docFavorites.has(doc.slug) ? m.toolsFavoriteRemove() : m.toolsFavoriteAdd()}
								onclick={() => docFavorites.toggle(doc.slug)}
							>
								<IconStar
									class="size-5 {docFavorites.has(doc.slug) ? 'fill-current' : ''}"
									aria-hidden="true"
								/>
							</button>
						</div>
						<p class="mt-2 text-lg leading-relaxed text-[var(--muted)]">{doc.description}</p>
						<p
							class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-[var(--muted)]"
						>
							<span>{m.docsMinRead({ minutes: String(reading.minutes) })}</span>
							{#if reading.sections > 0}
								<span aria-hidden="true">·</span>
								<span>{m.docsSections({ count: String(reading.sections) })}</span>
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
							{#if doc.slug === 'mcp'}
								<button
									type="button"
									onclick={copyForLlm}
									class="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--accent)] transition hover:bg-[var(--accent-soft)]"
								>
									{#if copied}
										<IconCheck class="size-4" aria-hidden="true" />
										{m.docsCopied()}
									{:else}
										<IconCopy class="size-4" aria-hidden="true" />
										{m.docsCopyLlm()}
									{/if}
								</button>
							{/if}
							<button
								type="button"
								onclick={copyMarkdown}
								class="hidden min-h-11 items-center gap-2 rounded-full border border-[var(--line)] px-4 py-2 text-sm font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] sm:inline-flex"
							>
								{#if mdCopied}
									<IconCheck class="size-4" aria-hidden="true" />
									{m.docsCopiedMd()}
								{:else}
									<IconFileText class="size-4" aria-hidden="true" />
									{m.docsCopyMd()}
								{/if}
							</button>
							<button
								type="button"
								onclick={copyLink}
								class="hidden min-h-11 items-center gap-2 rounded-full border border-[var(--line)] px-4 py-2 text-sm font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] sm:inline-flex"
							>
								{#if linkCopied}
									<IconCheck class="size-4" aria-hidden="true" />
									{m.docsLinkCopied()}
								{:else}
									<IconCopy class="size-4" aria-hidden="true" />
									{m.docsCopyLink()}
								{/if}
							</button>
						</div>
					</div>
				</header>

				{#if doc.toc.length}
					<details
						class="group mt-8 rounded-2xl border border-[var(--line)] bg-[var(--card)] xl:hidden"
					>
						<summary
							class="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-sm font-bold text-[var(--strong)] [&::-webkit-details-marker]:hidden"
						>
							<IconListTree class="size-4 text-[var(--accent)]" aria-hidden="true" />
							{m.docsOnThisPage()}
							<IconChevronRight
								class="ml-auto size-4 transition-transform group-open:rotate-90 motion-reduce:transition-none"
								aria-hidden="true"
							/>
						</summary>
						<div class="px-4 pb-4">{@render toc(true)}</div>
					</details>
				{/if}

				<div class="doc mt-8" bind:this={body} use:reveal={{ y: 14, delay: 60 }}>
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- our own markdown, rendered at build time -->
					{@html doc.html}
				</div>

				<aside
					use:reveal={{ y: 14 }}
					class="mt-12 flex items-start gap-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 transition-colors duration-200 hover:border-[color-mix(in_srgb,var(--accent)_30%,var(--line))]"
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
					<nav aria-label={m.docsPagerLabel()} class="mt-8 grid gap-3 sm:grid-cols-2">
						{#if prev}
							<a
								href={prev.href}
								rel="prev"
								class="group flex flex-col rounded-2xl border border-[var(--line)] p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--accent)] hover:shadow-md"
							>
								<span class="flex items-center gap-1 text-xs font-semibold text-[var(--muted)]">
									<IconArrowLeft class="size-3.5" aria-hidden="true" />
									{m.docsPrev()}
								</span>
								<span class="mt-1 font-bold text-[var(--strong)] group-hover:text-[var(--accent)]">
									{prev.text[lang].name}
								</span>
							</a>
						{:else}
							<span class="hidden sm:block"></span>
						{/if}
						{#if next}
							<a
								href={next.href}
								rel="next"
								class="group flex flex-col rounded-2xl border border-[var(--line)] p-4 text-right transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--accent)] hover:shadow-md"
							>
								<span
									class="flex items-center justify-end gap-1 text-xs font-semibold text-[var(--muted)]"
								>
									{m.docsNext()}
									<IconArrowRight class="size-3.5" aria-hidden="true" />
								</span>
								<span class="mt-1 font-bold text-[var(--strong)] group-hover:text-[var(--accent)]">
									{next.text[lang].name}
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
						<svg class="size-9 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
							<circle class="ring-track" cx="18" cy="18" r="15.5" />
							<circle
								class="ring-fill"
								cx="18"
								cy="18"
								r="15.5"
								pathLength="100"
								style="stroke-dashoffset:{100 - Math.round(readProgress * 100)}"
							/>
						</svg>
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
					<div class="max-h-[calc(100dvh-8rem)] overflow-y-auto">{@render toc(false)}</div>
				</nav>
			</aside>
		{/if}
	</div>
	<div class="mx-auto w-full max-w-7xl px-4 pb-10 sm:px-6"><SiteFooter /></div>
{/key}

<svelte:window
	onkeydown={(e) => {
		if (e.key === 'Escape' && zoomed) zoomed = null;
	}}
/>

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
	.fav-btn :global(svg) {
		transition:
			transform 180ms ease,
			fill 180ms ease;
	}
	.fav-btn.is-fav {
		color: #f5b301;
		border-color: color-mix(in srgb, #f5b301 45%, var(--line));
		background: color-mix(in srgb, #f5b301 10%, var(--card));
	}
	.fav-btn.is-fav :global(svg) {
		fill: currentColor;
		animation: fav-pop 260ms cubic-bezier(0.2, 1.2, 0.4, 1);
	}
	.fav-btn:hover :global(svg) {
		transform: scale(1.12);
	}
	@keyframes fav-pop {
		0% {
			transform: scale(0.7);
		}
		60% {
			transform: scale(1.25);
		}
		100% {
			transform: scale(1);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.fav-btn,
		.fav-btn :global(svg) {
			transition: none;
			animation: none;
		}
	}

	.ring-track {
		fill: none;
		stroke: var(--line);
		stroke-width: 3;
	}
	.ring-fill {
		fill: none;
		stroke: var(--accent);
		stroke-width: 3;
		stroke-linecap: round;
		stroke-dasharray: 100;
		transition: stroke-dashoffset 120ms linear;
	}
	@media (prefers-reduced-motion: reduce) {
		.ring-fill {
			transition: none;
		}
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
