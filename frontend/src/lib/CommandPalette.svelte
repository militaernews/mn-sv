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
		class="cp"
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
		<div class="cp-box">
			<div class="cp-input-row">
				<IconSearch class="size-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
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
					class="cp-input"
					oninput={() => {
						active = 0;
						listEl?.scrollTo({ top: 0 });
					}}
					onkeydown={onInputKeydown}
				/>
				{#if searching}
					<span class="cp-spin" aria-hidden="true"></span>
				{/if}
				{#if q}
					<button
						type="button"
						class="cp-clear"
						aria-label={m.searchClear()}
						onclick={() => {
							q = '';
							inputEl?.focus();
						}}
					>
						<IconX class="size-4" aria-hidden="true" />
					</button>
				{:else}
					<button type="button" class="cp-esc" onclick={hide} aria-label={m.uiClose()}>
						<kbd aria-hidden="true">Esc</kbd>
						<IconX class="cp-esc-icon size-4" aria-hidden="true" />
					</button>
				{/if}
			</div>
			<p class="sr-only" role="status">
				{typed ? m.cmdPaletteResults({ count: items.length }) : ''}
			</p>
			<div
				class="cp-list"
				id="cp-list"
				role="listbox"
				aria-label={m.cmdPalette()}
				bind:this={listEl}
			>
				{#if nothing}
					<div class="cp-empty">
						<p class="font-bold text-[var(--strong)]">{m.cmdPaletteEmpty({ query: q.trim() })}</p>
						<p>{m.cmdPaletteEmptyHint()}</p>
					</div>
				{/if}
				{#each groups as group (group.id)}
					<div role="group" aria-labelledby="cp-group-{group.id}" class="cp-group">
						<div class="cp-group-head">
							<span id="cp-group-{group.id}">{titles[group.id]()}</span>
							{#if group.id === 'recent'}
								<button type="button" class="cp-group-clear" onclick={() => trail.clear()}>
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
								class="cp-item"
								onpointermove={() => (active = index)}
								onclick={(event: MouseEvent) => {
									if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
									event.preventDefault();
									go(item);
								}}
							>
								<span class="cp-icon">
									{#if item.image}
										<img src={item.image} alt="" width="32" height="32" loading="lazy" />
									{:else if item.docIcon}
										<DocIcon name={item.docIcon} class="size-4" />
									{:else if item.icon}
										{const Icon = $derived(item.icon)}
										<Icon class="size-4" aria-hidden="true" />
									{/if}
								</span>
								<span class="cp-body">
									<span class="cp-title">
										{#each highlightWords(item.title, item.id === 'channel-search' ? '' : q) as part, i (i)}{#if part.hit}<mark
													>{part.text}</mark
												>{:else}{part.text}{/if}{/each}
										{#if item.locked && !viewer.signedIn}
											<IconLock class="cp-lock" role="img" aria-label={m.uiNeedsLogin()} />
										{/if}
									</span>
									{#if item.text}<span class="cp-text">{item.text}</span>{/if}
								</span>
								{#if item.href && !item.href.startsWith('/')}
									<IconArrowUpRight class="cp-go" aria-hidden="true" />
								{:else}
									<IconCornerDownLeft class="cp-go" aria-hidden="true" />
								{/if}
							</svelte:element>
						{/each}
					</div>
				{/each}
			</div>
			<div class="cp-foot" aria-hidden="true">
				<span><kbd>↑</kbd><kbd>↓</kbd> {m.cmdPaletteNav()}</span>
				<span><kbd>↵</kbd> {m.cmdPaletteOpen()}</span>
				<span><kbd>Ctrl</kbd><kbd>↵</kbd> {m.cmdNewTab()}</span>
				<span class="ml-auto"><kbd>?</kbd> {m.toolsShortcuts()}</span>
			</div>
		</div>
	</dialog>
{/key}

<style>
	.cp {
		width: min(42rem, calc(100vw - 1.5rem));
		max-width: none;
		max-height: none;
		margin: min(10vh, 5rem) auto auto;
		overflow: visible;
		overscroll-behavior: contain;
		border: 0;
		background: transparent;
		padding: 0;
		color: var(--ink);
	}
	.cp::backdrop {
		overflow: hidden;
		overscroll-behavior: contain;
		background: rgb(4 10 20 / 0.5);
		backdrop-filter: blur(6px);
	}
	.cp-box {
		display: flex;
		max-height: min(38rem, 78dvh);
		flex-direction: column;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
		box-shadow: 0 24px 80px rgb(0 0 0 / 0.35);
	}
	@media (prefers-reduced-motion: no-preference) {
		.cp[open] .cp-box {
			animation: cp-in 200ms cubic-bezier(0.2, 1, 0.3, 1) both;
		}
		.cp[open]::backdrop {
			animation: cp-fade 160ms ease-out both;
		}
		.cp-spin {
			animation: cp-spin 700ms linear infinite;
		}
	}
	@keyframes cp-in {
		from {
			opacity: 0;
			transform: translateY(-10px) scale(0.98);
		}
	}
	@keyframes cp-fade {
		from {
			opacity: 0;
		}
	}
	@keyframes cp-spin {
		to {
			transform: rotate(1turn);
		}
	}
	.cp-input-row {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		border-bottom: 1px solid var(--line);
		padding: 0.5rem 0.6rem 0.5rem 1rem;
	}
	.cp-input {
		flex: 1;
		min-width: 0;
		min-height: 2.75rem;
		background: transparent;
		color: var(--strong);
		/* 16px keeps phones from zooming into the field. */
		font-size: 1rem;
		outline: none;
	}
	.cp-input::placeholder {
		color: var(--muted);
	}
	.cp-spin {
		width: 1rem;
		height: 1rem;
		flex-shrink: 0;
		border: 2px solid var(--line);
		border-top-color: var(--accent);
		border-radius: 999px;
	}
	.cp-clear,
	.cp-esc {
		display: grid;
		place-items: center;
		min-width: 2.75rem;
		height: 2.75rem;
		flex-shrink: 0;
		border-radius: 0.7rem;
		color: var(--muted);
	}
	.cp-clear:hover,
	.cp-esc:hover {
		background: var(--bg-2);
		color: var(--strong);
	}
	.cp-esc :global(.cp-esc-icon) {
		display: none;
	}
	@media (pointer: coarse) {
		.cp-esc kbd {
			display: none;
		}
		.cp-esc :global(.cp-esc-icon) {
			display: block;
		}
	}
	kbd {
		border: 1px solid var(--line);
		border-bottom-width: 2px;
		border-radius: 0.35rem;
		background: var(--card);
		padding: 0.05rem 0.35rem;
		font-family: inherit;
		font-size: 0.68rem;
		font-weight: 700;
		color: var(--muted);
	}
	.cp-list {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		scroll-padding-block: 2.25rem 0.5rem;
		padding: 0 0.4rem 0.4rem;
	}
	.cp-empty {
		padding: 1.75rem 1rem 1rem;
		text-align: center;
		font-size: 0.9rem;
		color: var(--muted);
	}
	.cp-group-head {
		position: sticky;
		top: 0;
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: space-between;
		background: var(--card);
		padding: 0.7rem 0.75rem 0.3rem;
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.cp-group-clear {
		border-radius: 0.4rem;
		padding: 0.15rem 0.4rem;
		font-weight: 700;
		letter-spacing: 0;
		text-transform: none;
		color: var(--accent);
	}
	.cp-group-clear:hover {
		background: var(--accent-soft);
	}
	.cp-item {
		display: flex;
		width: 100%;
		min-height: 3.25rem;
		align-items: center;
		gap: 0.75rem;
		border-radius: 0.8rem;
		padding: 0.4rem 0.75rem;
		text-align: left;
		cursor: pointer;
	}
	.cp-item[aria-selected='true'] {
		background: var(--accent-soft);
	}
	.cp-icon {
		display: grid;
		place-items: center;
		width: 2.1rem;
		height: 2.1rem;
		flex-shrink: 0;
		overflow: hidden;
		border-radius: 0.6rem;
		background: var(--bg-2);
		color: var(--accent);
	}
	.cp-icon img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.cp-body {
		min-width: 0;
		flex: 1;
	}
	.cp-title {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.92rem;
		font-weight: 700;
		color: var(--strong);
	}
	.cp-title mark {
		border-radius: 0.2em;
		background: color-mix(in srgb, var(--accent) 24%, transparent);
		color: inherit;
	}
	.cp-title :global(.cp-lock) {
		display: inline;
		width: 0.75rem;
		height: 0.75rem;
		margin-left: 0.2rem;
		color: var(--muted);
	}
	.cp-text {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.78rem;
		color: var(--muted);
	}
	.cp-item :global(.cp-go) {
		width: 1rem;
		height: 1rem;
		flex-shrink: 0;
		color: var(--accent);
		opacity: 0;
	}
	.cp-item[aria-selected='true'] :global(.cp-go) {
		opacity: 1;
	}
	.cp-foot {
		display: none;
		align-items: center;
		gap: 1rem;
		border-top: 1px solid var(--line);
		background: var(--bg-2);
		padding: 0.55rem 1rem;
		font-size: 0.72rem;
		color: var(--muted);
	}
	.cp-foot span {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
	}
	@media (min-width: 40rem) and (pointer: fine) {
		.cp-foot {
			display: flex;
		}
	}
	@media (max-width: 40rem) {
		/* Phones: the whole width, close to the top, so the keyboard covers nothing. */
		.cp {
			width: calc(100vw - 1rem);
			margin-top: 0.5rem;
		}
		.cp-box {
			max-height: 70dvh;
		}
	}
</style>
