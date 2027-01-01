<script lang="ts" module>
	/** Open the quick search from anywhere, optionally with a query already typed. */
	export function openPalette(query = '') {
		window.dispatchEvent(new CustomEvent('open-command-palette', { detail: query }));
	}
</script>

<script lang="ts">
	/** Quick search (Ctrl/⌘ K): pages, tools, guides, channels and a few actions. */
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import { afterNavigate } from '$app/navigation';
	import IconSearch from '~icons/lucide/search';
	import IconCornerDownLeft from '~icons/lucide/corner-down-left';
	import IconClock from '~icons/lucide/history';
	import IconSun from '~icons/lucide/sun';
	import IconMoon from '~icons/lucide/moon';
	import IconMonitor from '~icons/lucide/monitor-smartphone';
	import IconLanguages from '~icons/lucide/languages';
	import IconLink from '~icons/lucide/link';
	import IconShuffle from '~icons/lucide/shuffle';
	import IconKeyboard from '~icons/lucide/keyboard';
	import IconArrowUp from '~icons/lucide/arrow-up';
	import IconArrowUpRight from '~icons/lucide/arrow-up-right';
	import IconNewspaper from '~icons/lucide/newspaper';
	import IconLock from '~icons/lucide/lock';
	import IconX from '~icons/lucide/x';
	import DocIcon from './DocIcon.svelte';
	import { openHref } from './navigate.js';
	import { PROJECTS } from './projects.js';
	import { SITE_PAGES, type NavIcon, type SitePage } from './sitePages.js';
	import { rank, tokens, type Searchable } from './paletteSearch.js';
	import { highlightWords } from './highlight.js';
	import { shortcuts } from './shortcuts.svelte.js';
	import { copyText } from './toast.svelte.js';
	import { trail } from './trail.svelte.js';
	import { viewer } from './viewer.svelte.js';
	import { isDark, prefs, setTheme } from './prefs.svelte.js';
	import type { DocIconName, DocMeta } from './docsMeta.js';
	import { loadParts, searchParts, type DocPart } from './docsSearch.js';
	import type { ChannelSummary } from './newsmix/types.js';
	import { changeLocale, contentLang, localeState } from './locale.svelte.js';
	import { m } from './paraglide/messages.js';

	type Group = 'recent' | 'actions' | 'pages' | 'tools' | 'docs' | 'inside' | 'channels';

	interface Item extends Searchable {
		id: string;
		group: Group;
		/** Where it leads; actions have `run` instead. */
		href?: string;
		run?: () => void;
		icon?: NavIcon;
		image?: string;
		docIcon?: DocIconName;
		locked?: boolean;
	}

	/** How many entries of a group an empty search shows; typing shows more. */
	const IDLE: Record<Group, number> = {
		recent: 5,
		pages: 8,
		tools: 6,
		actions: 5,
		docs: 0,
		inside: 0,
		channels: 0
	};
	const TYPED: Record<Group, number> = {
		recent: 0,
		pages: 6,
		tools: 6,
		actions: 4,
		docs: 6,
		inside: 4,
		channels: 6
	};

	const LANGUAGES = [
		{ code: 'en', name: 'English' },
		{ code: 'de', name: 'Deutsch' },
		{ code: 'uk', name: 'Українська' }
	];

	const keyCap =
		'kbd kbd-xs h-auto min-h-0 rounded-[0.35rem] border border-line border-b-2 bg-card px-[0.35rem] py-[0.05rem] [font-family:inherit] text-[0.68rem] font-bold text-muted';

	let dialog = $state<HTMLDialogElement>();
	let inputEl = $state<HTMLInputElement>();
	let listEl = $state<HTMLElement>();
	let open = $state(false);
	let q = $state('');
	let active = $state(0);
	const lang = $derived(contentLang(localeState.value));

	// The docs list is a few kB of metadata from the server; it loads on first
	// open instead of bundling every markdown page into the browser.
	let docList = $state.raw<DocMeta[]>([]);
	let docsLoading: Promise<void> | null = null;
	function loadDocs() {
		docsLoading ??= fetch('/api/docs')
			.then((response) => (response.ok ? (response.json() as Promise<DocMeta[]>) : []))
			.then((list) => {
				docList = list;
			})
			.catch(() => {
				docsLoading = null;
			});
	}

	/** The text of the guides, for matches inside them; loaded with the first search. */
	let parts = $state.raw<{ lang: string; list: DocPart[] } | null>(null);
	$effect(() => {
		if (!open || q.trim().length < 3 || untrack(() => parts?.lang) === lang) return;
		const wanted = lang;
		loadParts(wanted)
			.then((list) => (parts = { lang: wanted, list }))
			.catch(() => {
				// Titles and summaries are still searched.
			});
	});
	const inside = $derived.by<Item[]>(() => {
		if (q.trim().length < 3 || parts?.lang !== lang) return [];
		return searchParts(parts.list, q, TYPED.inside + 2)
			.filter((hit) => hit.href.includes('#'))
			.slice(0, TYPED.inside)
			.map((hit) => {
				const doc = docList.find((entry) => entry.slug === hit.slug);
				return {
					id: `inside:${hit.href}`,
					group: 'inside',
					title: hit.title,
					text: `${doc?.text[lang].name ?? hit.slug} · ${hit.snippet}`,
					href: hit.href,
					docIcon: doc?.icon
				};
			});
	});

	/** Channels live on the server: members get matches while they type. */
	type ChannelHit = Pick<ChannelSummary, 'channelId' | 'name' | 'username' | 'avatar'>;
	let found = $state.raw<{ query: string; hits: ChannelHit[] }>({ query: '', hits: [] });
	let searching = $state(false);
	const member = $derived(viewer.can('apps'));

	$effect(() => {
		const needle = q.trim();
		if (!open || !member || needle.length < 2) {
			found = { query: '', hits: [] };
			searching = false;
			return;
		}
		const controller = new AbortController();
		searching = true;
		const timer = setTimeout(async () => {
			try {
				const response = await fetch(`/newsmix/api/channels?q=${encodeURIComponent(needle)}`, {
					signal: controller.signal
				});
				const body: { items?: ChannelHit[] } = response.ok ? await response.json() : {};
				found = { query: needle, hits: body.items ?? [] };
				searching = false;
			} catch {
				if (!controller.signal.aborted) searching = false;
			}
		}, 160);
		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	});

	/** While the next answer is on its way, only old matches that still fit stay visible. */
	const channels = $derived(
		found.query === q.trim()
			? found.hits
			: rank(
					found.hits.map((hit) => ({ hit, title: hit.name, keywords: hit.username ?? '' })),
					q
				).map((row) => row.hit)
	);

	const actions = $derived.by<Item[]>(() => {
		const dark = isDark();
		const list: Item[] = [
			dark
				? {
						id: 'theme-light',
						group: 'actions',
						title: m.cmdThemeLight(),
						keywords: 'theme light hell design тема світла',
						icon: IconSun,
						run: () => setTheme('light')
					}
				: {
						id: 'theme-dark',
						group: 'actions',
						title: m.cmdThemeDark(),
						keywords: 'theme dark dunkel design night тема темна',
						icon: IconMoon,
						run: () => setTheme('dark')
					}
		];
		if (prefs.theme !== 'system') {
			list.push({
				id: 'theme-system',
				group: 'actions',
				title: m.cmdThemeSystem(),
				keywords: 'theme system auto design тема',
				icon: IconMonitor,
				run: () => setTheme('system')
			});
		}
		list.push(
			{
				id: 'copy-link',
				group: 'actions',
				title: m.cmdCopyLink(),
				keywords: 'copy link share url teilen kopieren посилання',
				icon: IconLink,
				run: () => void copyText(location.href, m.docsLinkCopied(), m.toastCopyFailed())
			},
			{
				id: 'random-tool',
				group: 'actions',
				title: m.toolsRandom(),
				keywords: 'random tool zufall surprise випадковий',
				icon: IconShuffle,
				run: () => {
					const own = PROJECTS.filter((p) => p.href.startsWith('/') && p.href !== path);
					const pick = own[Math.floor(Math.random() * own.length)];
					if (pick) void openHref(pick.href);
				}
			},
			{
				id: 'shortcuts',
				group: 'actions',
				title: m.cmdShortcuts(),
				keywords: 'keyboard shortcuts keys tasten kürzel hilfe клавіші',
				icon: IconKeyboard,
				run: () => (shortcuts.open = true)
			}
		);
		for (const { code, name } of LANGUAGES) {
			if (code === localeState.value) continue;
			list.push({
				id: `lang-${code}`,
				group: 'actions',
				title: m.cmdLanguage({ language: name }),
				keywords: 'language sprache мова english deutsch ukrainian ukrainisch german englisch',
				icon: IconLanguages,
				run: () => changeLocale(code)
			});
		}
		list.push({
			id: 'to-top',
			group: 'actions',
			title: m.toTop(),
			keywords: 'top scroll oben anfang нагору',
			icon: IconArrowUp,
			run: () => window.scrollTo({ top: 0 })
		});
		return list;
	});

	const path = $derived(page.url.pathname);

	const reachable = $derived(
		SITE_PAGES.filter(
			(entry) =>
				entry.href !== path &&
				(entry.need !== 'session' || viewer.signedIn) &&
				(entry.need !== 'admin' || viewer.isAdmin)
		)
	);
	const pageItem = (entry: SitePage): Item => ({
		id: `page:${entry.href}`,
		group: 'pages',
		title: entry.label(),
		text: entry.hint?.(),
		keywords: entry.keywords,
		href: entry.href,
		icon: entry.icon
	});
	const pages = $derived(reachable.map(pageItem));
	/** Before anything is typed: the sections, not every sub-page. */
	const sections = $derived(reachable.filter((entry) => entry.rail === 'main').map(pageItem));
	const tools = $derived<Item[]>(
		PROJECTS.filter((p) => p.kind !== 'guide').map((p) => ({
			id: `tool:${p.id}`,
			group: 'tools',
			title: p.text[lang].name,
			text: p.text[lang].tagline,
			keywords: `${p.text[lang].audience} ${p.text[lang].description}`,
			href: p.href,
			image: p.image,
			icon: p.icon as NavIcon | undefined,
			locked: p.requiresLogin
		}))
	);
	const docs = $derived<Item[]>(
		docList.map((d) => ({
			id: `doc:${d.slug}`,
			group: 'docs',
			title: d.text[lang].name,
			text: d.text[lang].summary,
			href: `/docs/${d.slug}`,
			docIcon: d.icon
		}))
	);
	const recent = $derived<Item[]>(
		trail.entries
			.filter((entry) => entry.href.split('?')[0] !== path)
			.map((entry) => ({
				id: `recent:${entry.href}`,
				group: 'recent',
				title: entry.title,
				text: entry.href,
				href: entry.href,
				icon: IconClock
			}))
	);

	const titles: Record<Group, () => string> = {
		recent: m.cmdGroupRecent,
		pages: m.cmdGroupPages,
		tools: m.cmdGroupTools,
		docs: m.navDocs,
		inside: m.docsInside,
		channels: m.cmdGroupChannels,
		actions: m.cmdGroupActions
	};

	const typed = $derived(tokens(q).length > 0);

	/** Groups in the order they are shown; the one with the best match comes first. */
	const groups = $derived.by(() => {
		if (!typed) {
			const idle: [Group, Item[]][] = [
				['recent', recent],
				['pages', sections],
				['tools', tools],
				['actions', actions]
			];
			return idle
				.map(([id, items]) => ({ id, items: items.slice(0, IDLE[id]) }))
				.filter((group) => group.items.length);
		}
		// Rank everything together once: the position of a group's best entry orders the groups.
		const ranked = rank([...pages, ...tools, ...docs, ...actions], q);
		const order: Group[] = [];
		const byGroup = new Map<Group, Item[]>();
		// A tool and its page share an address; the tool has the picture, so it wins.
		const seen = new Set(ranked.filter((i) => i.group === 'tools').map((i) => i.href));
		for (const item of ranked) {
			if (item.group === 'pages' && seen.has(item.href)) continue;
			if (!byGroup.has(item.group)) {
				byGroup.set(item.group, []);
				order.push(item.group);
			}
			byGroup.get(item.group)?.push(item);
		}
		const list = order.map((id) => ({
			id,
			items: (byGroup.get(id) ?? []).slice(0, TYPED[id])
		}));
		if (inside.length) list.push({ id: 'inside', items: inside });
		const needle = q.trim();
		const hits: Item[] = channels.slice(0, TYPED.channels).map((channel) => ({
			id: `channel:${channel.channelId}`,
			group: 'channels',
			title: channel.name,
			text: channel.username ? `@${channel.username}` : undefined,
			href: `/newsmix/channel/${channel.channelId}`,
			image: channel.avatar ?? undefined,
			icon: IconNewspaper
		}));
		if (needle.length >= 2) {
			hits.push({
				id: 'channel-search',
				group: 'channels',
				title: m.cmdSearchChannels({ query: needle }),
				href: `/newsmix?q=${encodeURIComponent(needle)}`,
				icon: IconSearch
			});
			list.push({ id: 'channels', items: hits });
		}
		return list;
	});
	const items = $derived(groups.flatMap((group) => group.items));
	const nothing = $derived(
		typed && !groups.some((group) => group.id !== 'channels') && !channels.length
	);
	const current = $derived(items[active]);

	function show(query = '') {
		loadDocs();
		trail.ensureLoaded();
		void viewer.ensure();
		q = query;
		active = 0;
		open = true;
		if (!dialog?.open) dialog?.showModal();
		inputEl?.focus();
		inputEl?.select();
	}
	function hide() {
		if (dialog?.open) dialog.close();
	}

	function go(item: Item, newTab = false) {
		hide();
		if (item.run) return item.run();
		if (!item.href) return;
		if (newTab) window.open(item.href, '_blank', 'noopener');
		// Bots, games and code live on other sites; goto() only handles this one.
		else void openHref(item.href);
	}

	function move(step: number) {
		if (!items.length) return;
		active = (active + step + items.length) % items.length;
		queueMicrotask(() =>
			listEl?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
		);
	}

	function onWindowKeydown(event: KeyboardEvent) {
		if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) && !event.shiftKey) {
			event.preventDefault();
			if (open) hide();
			else show();
		}
	}

	function onInputKeydown(event: KeyboardEvent) {
		if (event.isComposing) return;
		if (event.key === 'ArrowDown') move(1);
		else if (event.key === 'ArrowUp') move(-1);
		else if (event.key === 'Home' && !q) active = 0;
		else if (event.key === 'End' && !q) active = Math.max(0, items.length - 1);
		else if (event.key === 'Enter') {
			if (current) go(current, event.metaKey || event.ctrlKey);
		} else return;
		event.preventDefault();
	}

	$effect(() => {
		// A shorter list must not leave the selection behind its end.
		if (active >= items.length) active = Math.max(0, items.length - 1);
	});

	$effect(() => {
		const handler = (event: Event) => show(String((event as CustomEvent).detail ?? ''));
		window.addEventListener('open-command-palette', handler);
		return () => window.removeEventListener('open-command-palette', handler);
	});

	afterNavigate(({ shallow }) => {
		// A page that keeps its filters in the address does not close the search.
		if (!shallow) hide();
	});
</script>

<svelte:window onkeydown={onWindowKeydown} />

{#key localeState.value}
	<dialog
		bind:this={dialog}
		class="mx-auto mt-[min(10vh,5rem)] mb-auto w-[min(42rem,calc(100vw_-_1.5rem))] max-h-none max-w-none overflow-visible overscroll-contain border-0 bg-transparent p-0 text-ink [&::backdrop]:overflow-hidden [&::backdrop]:overscroll-contain [&::backdrop]:bg-[rgb(4_10_20/0.5)] [&::backdrop]:[backdrop-filter:blur(6px)] motion-safe:[&[open]::backdrop]:animate-[cp-fade_160ms_ease-out_both] max-[40rem]:mt-2 max-[40rem]:w-[calc(100vw_-_1rem)]"
		closedby="any"
		aria-label={m.cmdPalette()}
		onclose={() => {
			open = false;
			q = '';
		}}
		onclick={(event) => {
			// Browsers without `closedby`: a click on the backdrop lands on the dialog itself.
			if (event.target === dialog) hide();
		}}
	>
		<div
			class={[
				'flex max-h-[min(38rem,78dvh)] flex-col overflow-hidden rounded-[1.25rem] border border-line bg-card shadow-[0_24px_80px_rgb(0_0_0/0.35)] max-[40rem]:max-h-[70dvh]',
				open && 'motion-safe:animate-[cp-in_200ms_cubic-bezier(0.2,1,0.3,1)_both]'
			]}
		>
			<div class="flex items-center gap-3 border-b border-line py-2 pr-[0.6rem] pl-4">
				<IconSearch class="size-5 shrink-0 text-accent" aria-hidden="true" />
				<input
					bind:this={inputEl}
					bind:value={q}
					type="text"
					role="combobox"
					aria-expanded="true"
					aria-controls="cp-list"
					aria-autocomplete="list"
					aria-activedescendant={current ? `cp-${active}` : undefined}
					aria-label={m.cmdPalettePlaceholder()}
					placeholder={m.cmdPalettePlaceholder()}
					autocomplete="off"
					autocapitalize="off"
					spellcheck="false"
					enterkeyhint="go"
					class="min-h-11 min-w-0 flex-1 bg-transparent text-[1rem] text-strong outline-none placeholder:text-muted"
					oninput={() => {
						active = 0;
						listEl?.scrollTo({ top: 0 });
					}}
					onkeydown={onInputKeydown}
				/>
				{#if searching}
					<span
						class="size-4 shrink-0 rounded-full border-2 border-t-accent border-r-line border-b-line border-l-line motion-safe:animate-spin motion-safe:[animation-duration:700ms]"
						aria-hidden="true"
					></span>
				{/if}
				{#if q}
					<button
						type="button"
						class="grid h-11 min-w-11 shrink-0 place-items-center rounded-[0.7rem] text-muted hover:bg-page-2 hover:text-strong"
						aria-label={m.searchClear()}
						onclick={() => {
							q = '';
							inputEl?.focus();
						}}
					>
						<IconX class="size-4" aria-hidden="true" />
					</button>
				{:else}
					<button
						type="button"
						class="grid h-11 min-w-11 shrink-0 place-items-center rounded-[0.7rem] text-muted hover:bg-page-2 hover:text-strong"
						onclick={hide}
						aria-label={m.uiClose()}
					>
						<kbd aria-hidden="true" class={[keyCap, 'pointer-coarse:hidden']}>Esc</kbd>
						<IconX class="hidden size-4 pointer-coarse:block" aria-hidden="true" />
					</button>
				{/if}
			</div>
			<p class="sr-only" role="status">
				{typed ? m.cmdPaletteResults({ count: items.length }) : ''}
			</p>
			<div
				class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[0.4rem] pt-0 pb-[0.4rem] [scroll-padding-block:2.25rem_0.5rem]"
				id="cp-list"
				role="listbox"
				aria-label={m.cmdPalette()}
				bind:this={listEl}
			>
				{#if nothing}
					<div class="px-4 pt-7 pb-4 text-center text-[0.9rem] text-muted">
						<p class="font-bold text-strong">{m.cmdPaletteEmpty({ query: q.trim() })}</p>
						<p>{m.cmdPaletteEmptyHint()}</p>
					</div>
				{/if}
				{#each groups as group (group.id)}
					<div role="group" aria-labelledby="cp-group-{group.id}">
						<div
							class="sticky top-0 z-[1] flex items-center justify-between bg-card px-[0.75rem] pt-[0.7rem] pb-[0.3rem] text-[0.7rem] font-extrabold tracking-[0.08em] text-muted uppercase"
						>
							<span id="cp-group-{group.id}">{titles[group.id]()}</span>
							{#if group.id === 'recent'}
								<button
									type="button"
									class="rounded-[0.4rem] px-[0.4rem] py-[0.15rem] font-bold tracking-normal normal-case text-accent hover:bg-accent-soft"
									onclick={() => trail.clear()}
								>
									{m.cmdClearRecent()}
								</button>
							{/if}
						</div>
						{#each group.items as item (item.id)}
							{const index = $derived(items.indexOf(item))}
							{const isActive = $derived(index === active)}
							<!-- Real links keep middle-click and "open in new tab"; the arrow keys stay in the field. -->
							<svelte:element
								this={item.href ? 'a' : 'button'}
								id="cp-{index}"
								role="option"
								tabindex="-1"
								type={item.href ? undefined : 'button'}
								href={item.href}
								aria-selected={isActive}
								class="flex min-h-[3.25rem] w-full cursor-pointer items-center gap-3 rounded-[0.8rem] px-3 py-[0.4rem] text-left aria-selected:bg-accent-soft"
								onpointermove={() => (active = index)}
								onclick={(event: MouseEvent) => {
									if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
									event.preventDefault();
									go(item);
								}}
							>
								<span
									class="grid size-[2.1rem] shrink-0 place-items-center overflow-hidden rounded-[0.6rem] bg-page-2 text-accent"
								>
									{#if item.image}
										<img
											src={item.image}
											alt=""
											width="32"
											height="32"
											loading="lazy"
											class="size-full object-cover"
										/>
									{:else if item.docIcon}
										<DocIcon name={item.docIcon} class="size-4" />
									{:else if item.icon}
										{const Icon = $derived(item.icon)}
										<Icon class="size-4" aria-hidden="true" />
									{/if}
								</span>
								<span class="min-w-0 flex-1">
									<span class="block truncate text-[0.92rem] font-bold text-strong">
										{#each highlightWords(item.title, item.id === 'channel-search' ? '' : q) as part, i (i)}{#if part.hit}<mark
													class="rounded-[0.2em] bg-[color-mix(in_srgb,var(--accent)_24%,transparent)] text-inherit"
													>{part.text}</mark
												>{:else}{part.text}{/if}{/each}
										{#if item.locked && !viewer.signedIn}
											<IconLock
												class="ml-[0.2rem] inline size-3 text-muted"
												role="img"
												aria-label={m.uiNeedsLogin()}
											/>
										{/if}
									</span>
									{#if item.text}<span class="block truncate text-[0.78rem] text-muted"
											>{item.text}</span
										>{/if}
								</span>
								{#if item.href && !item.href.startsWith('/')}
									<IconArrowUpRight
										class={['size-4 shrink-0 text-accent', isActive ? 'opacity-100' : 'opacity-0']}
										aria-hidden="true"
									/>
								{:else}
									<IconCornerDownLeft
										class={['size-4 shrink-0 text-accent', isActive ? 'opacity-100' : 'opacity-0']}
										aria-hidden="true"
									/>
								{/if}
							</svelte:element>
						{/each}
					</div>
				{/each}
			</div>
			<div
				class="hidden items-center gap-4 border-t border-line bg-page-2 px-4 py-[0.55rem] text-[0.72rem] text-muted [@media(min-width:40rem)_and_(pointer:fine)]:flex"
				aria-hidden="true"
			>
				<span class="inline-flex items-center gap-1"
					><kbd class={keyCap}>↑</kbd><kbd class={keyCap}>↓</kbd> {m.cmdPaletteNav()}</span
				>
				<span class="inline-flex items-center gap-1"
					><kbd class={keyCap}>↵</kbd> {m.cmdPaletteOpen()}</span
				>
				<span class="inline-flex items-center gap-1"
					><kbd class={keyCap}>Ctrl</kbd><kbd class={keyCap}>↵</kbd> {m.cmdNewTab()}</span
				>
				<span class="ml-auto inline-flex items-center gap-1"
					><kbd class={keyCap}>?</kbd> {m.toolsShortcuts()}</span
				>
			</div>
		</div>
	</dialog>
{/key}

<style>
	@keyframes -global-cp-in {
		from {
			opacity: 0;
			transform: translateY(-10px) scale(0.98);
		}
	}
	@keyframes -global-cp-fade {
		from {
			opacity: 0;
		}
	}
</style>
