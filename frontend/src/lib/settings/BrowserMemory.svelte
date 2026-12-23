<script lang="ts">
	/** What this browser keeps for the site: what each entry holds, a button to clear it and the
	 *  way back. A cleared line stays in place until the page is left, so undo needs no hurry. */
	import { onMount, type Component } from 'svelte';
	import { slide } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import { beforeNavigate } from '$app/navigation';
	import IconArchive from '~icons/lucide/archive';
	import IconBookOpen from '~icons/lucide/book-open';
	import IconChevron from '~icons/lucide/chevron-right';
	import IconClock from '~icons/lucide/clock';
	import IconDownload from '~icons/lucide/download';
	import IconFlask from '~icons/lucide/flask-conical';
	import IconGlobe from '~icons/lucide/globe';
	import IconHistory from '~icons/lucide/history';
	import IconLogIn from '~icons/lucide/log-in';
	import IconScroll from '~icons/lucide/scroll-text';
	import IconSearch from '~icons/lucide/search';
	import IconStar from '~icons/lucide/star';
	import IconTrash from '~icons/lucide/trash-2';
	import IconUndo from '~icons/lucide/undo-2';
	import IconWaypoints from '~icons/lucide/waypoints';
	import IconWifiOff from '~icons/lucide/wifi-off';
	import { docProgress } from '#lib/docProgress.svelte.js';
	import { favorites } from '#lib/favorites.svelte.js';
	import { followed } from '#lib/intel/followed.svelte.js';
	import { contentLang, localeState } from '#lib/locale.svelte.js';
	import { regionName } from '#lib/newsmix/regions.js';
	import { keptPages } from '#lib/offline.js';
	import * as osintCases from '#lib/osint2/storage.js';
	import { m } from '#lib/paraglide/messages.js';
	import { PROJECTS } from '#lib/projects.js';
	import { recentTools } from '#lib/recent.svelte.js';
	import { recentDocs } from '#lib/recentDocs.svelte.js';
	import { recentSearches } from '#lib/recentSearches.svelte.js';
	import { SITE_PAGES } from '#lib/sitePages.js';
	import { trail } from '#lib/trail.svelte.js';
	import { past } from '#lib/viz/past.svelte.js';
	import {
		formatSize,
		readKept,
		RULES,
		type Kept,
		type KeptId,
		type KeptItem,
		type Names
	} from './kept.js';

	interface Props {
		/** Names of the guides and of the papers by slug. */
		guides: Record<string, string>;
		papers: Record<string, string>;
	}
	let { guides, papers }: Props = $props();

	type Id = KeptId | 'offline' | 'osint';
	type Line = Omit<Kept, 'id'> & { id: Id };

	const ABOUT: Record<Id, { name: () => string; icon?: Component; tool?: string }> = {
		favorites: { name: m.toolsFavorites, icon: IconStar },
		tools: { name: m.settingsKeptTools, icon: IconHistory },
		trail: { name: m.settingsKeptTrail, icon: IconClock },
		searches: { name: m.searchRecent, icon: IconSearch },
		guides: { name: m.settingsKeptGuides, icon: IconBookOpen },
		papers: { name: m.settingsKeptPapers, icon: IconFlask },
		countries: { name: m.settingsKeptCountries, icon: IconGlobe },
		chart: { name: m.settingsKeptChart, tool: 'chart' },
		geo: { name: m.settingsKeptGeo, tool: 'geo' },
		viz: { name: m.settingsKeptViz, tool: 'viz' },
		osint: { name: m.settingsKeptOsint, icon: IconWaypoints },
		socmed: { name: m.settingsKeptSocmed, tool: 'socmed' },
		litfass: { name: m.settingsKeptLitfass, tool: 'litfass' },
		changelog: { name: m.settingsKeptChangelog, icon: IconScroll },
		login: { name: m.settingsKeptLogin, icon: IconLogIn },
		install: { name: m.settingsKeptInstall, icon: IconDownload },
		offline: { name: m.settingsKeptOffline, icon: IconWifiOff },
		older: { name: m.settingsKeptOlder, icon: IconArchive }
	};
	const ORDER = Object.keys(ABOUT) as Id[];

	const lang = $derived(contentLang(localeState.value));
	const project = (id: string | undefined) => PROJECTS.find((item) => item.id === id);
	const names: Names = {
		tool: (id) => {
			const found = project(id);
			return found && { text: found.text[lang].name, href: found.href };
		},
		guide: (slug) => (guides[slug] ? { text: guides[slug], href: `/docs/${slug}` } : undefined),
		paper: (slug) => (papers[slug] ? { text: papers[slug], href: `/research/${slug}` } : undefined),
		country: (code) => ({ text: regionName(code, localeState.value), href: `/intel/${code}` })
	};

	let ready = $state(false);
	let kept = $state.raw<Line[]>([]);
	/** Cleared since the page was opened, with what brings it back. */
	let cleared = $state.raw<Partial<Record<Id, { line: Line; undo: () => unknown }>>>({});
	let said = $state('');

	const lines = $derived(
		ORDER.flatMap((id) => {
			const line = kept.find((item) => item.id === id);
			const gone = cleared[id];
			return line ? [{ line, gone: false }] : gone ? [{ line: gone.line, gone: true }] : [];
		})
	);
	const total = $derived(kept.reduce((sum, line) => sum + line.bytes, 0));
	const missing = $derived(
		RULES.filter((rule) => rule.list && !lines.some(({ line }) => line.id === rule.id)).map(
			(rule) => ABOUT[rule.id].name()
		)
	);

	/** Who knows the names of the pages below an address. */
	const AREAS: Record<string, Names['guide'] | undefined> = {
		docs: names.guide,
		research: names.paper,
		intel: names.country
	};
	/** A saved page under the name the site uses for it. */
	function copyName(path: string): KeptItem {
		const [, area, id] = path.split('/');
		const known = id ? AREAS[area]?.(id) : undefined;
		const page =
			path === '/legal' ? m.aboutLegal : SITE_PAGES.find(({ href }) => href === path)?.label;
		return known ?? { text: page?.() ?? path, href: path };
	}

	/** The copies the service worker keeps of public pages. */
	async function pageStore() {
		if (!('caches' in window)) return null;
		const name = (await caches.keys()).find((key) => key.endsWith('-pages'));
		return name ? caches.open(name) : null;
	}

	/** OSINT2 keeps its cases in a database of its own, which looking must not create. */
	async function hasCases() {
		const known = (await indexedDB.databases?.()) ?? [];
		return known.some(({ name }) => name === osintCases.DB_NAME);
	}

	async function look() {
		try {
			const read = (key: string) => localStorage.getItem(key);
			kept = readKept(Object.keys(localStorage), read, names);
			const copies = (await (await pageStore())?.keys()) ?? [];
			const items = keptPages(copies.map(({ url }) => url)).map(copyName);
			if (items.length) {
				kept = [...kept, { id: 'offline', keys: [], bytes: 0, count: items.length, items }];
			}
			const cases = (await hasCases()) ? await osintCases.listCases() : [];
			if (cases.length) {
				const items = cases.map(({ name }) => ({ text: name, href: '/osint2' }));
				kept = [...kept, { id: 'osint', keys: [], bytes: 0, count: items.length, items }];
			}
		} catch {
			// Storage blocked: nothing is kept, so there is nothing to show.
		}
		ready = true;
	}

	/** The rest of the site shows some of the lists right now, for example the search. */
	const reload = () => {
		const stores = [
			favorites,
			recentTools,
			trail,
			recentSearches,
			recentDocs,
			docProgress,
			followed,
			past
		];
		for (const store of stores) store.reload();
	};

	async function forget(line: Line): Promise<() => unknown> {
		if (line.id === 'offline') {
			const store = await pageStore();
			const pages = (await store?.keys()) ?? [];
			const copies = await Promise.all(
				pages.map(async (request) => [request, await store?.match(request)] as const)
			);
			await Promise.all(pages.map((request) => store?.delete(request)));
			return () =>
				Promise.all(copies.map(([request, copy]) => copy && store?.put(request, copy.clone())));
		}
		if (line.id === 'osint') {
			const cases = await osintCases.listCases();
			const copies = await Promise.all(
				cases.map(async ({ id }) => ({
					osintCase: await osintCases.readCase(id),
					evidence: await osintCases.listEvidence(id)
				}))
			);
			for (const { id } of cases) await osintCases.removeCase(id);
			return async () => {
				for (const { osintCase, evidence } of copies) {
					if (osintCase) await osintCases.writeCase(osintCase);
					await osintCases.writeEvidenceMany(evidence);
				}
			};
		}
		const before = line.keys.map((key) => [key, localStorage.getItem(key)] as const);
		for (const key of line.keys) localStorage.removeItem(key);
		return () => {
			for (const [key, value] of before) if (value !== null) localStorage.setItem(key, value);
		};
	}

	async function clear(which: Line[]) {
		const gone = { ...cleared };
		for (const line of which) gone[line.id] = { line, undo: await forget(line) };
		cleared = gone;
		reload();
		await look();
		said = `${which.length > 1 ? m.settingsMemoryTitle() : ABOUT[which[0].id].name()}: ${m.settingsCleared()}`;
	}

	async function bring(which: Id[]) {
		const rest = { ...cleared };
		for (const id of which) {
			await rest[id]?.undo();
			delete rest[id];
		}
		cleared = rest;
		reload();
		await look();
		said = '';
	}

	onMount(() => {
		void look();
		window.addEventListener('storage', look);
		return () => window.removeEventListener('storage', look);
	});

	// These pages hold their list in memory as well and would write it back. After clearing it
	// the next page starts afresh.
	const HELD: readonly Id[] = ['chart', 'geo', 'socmed', 'papers', 'osint'];
	beforeNavigate((navigation) => {
		const { to, willUnload, shallow } = navigation;
		if (willUnload || shallow || !to || !HELD.some((id) => cleared[id])) return;
		if (navigation.type === 'popstate') {
			void navigation.complete.then(() => location.reload());
		} else {
			navigation.cancel();
			location.href = to.url.href;
		}
	});

	const quick = $derived({ duration: prefersReducedMotion.current ? 0 : 220 });
</script>

{#snippet head(line: Line, gone: boolean)}
	{const about = $derived(ABOUT[line.id])}
	{const tool = $derived(project(about.tool))}
	{#if tool?.image}
		<img src={tool.image} alt="" width="36" height="36" class="sign" />
	{:else if about.icon}
		<span class="sign"><about.icon class="size-4.5" aria-hidden="true" /></span>
	{/if}
	<span class="what">
		<strong>{about.name()}</strong>
		<small>
			{#if gone}
				{m.settingsCleared()}
			{:else}
				{#if tool}{tool.text[lang].name} ·{/if}
				{line.bytes ? formatSize(line.bytes, localeState.value) : ''}
			{/if}
		</small>
	</span>
	{#if line.count}<span class="count">{line.count.toLocaleString(localeState.value)}</span>{/if}
{/snippet}

<div class="memory">
	{#if lines.length}
		<ul>
			{#each lines as { line, gone } (line.id)}
				<li class={gone ? 'is-gone' : undefined} transition:slide={quick}>
					{#if line.items.length && !gone}
						<details>
							<summary>
								{@render head(line, gone)}
								<IconChevron class="turn size-4.5 shrink-0" aria-hidden="true" />
							</summary>
							<ul class="items">
								{#each line.items as item, i (i)}
									<li>
										{#if item.href}<a href={item.href}>{item.text}</a>{:else}{item.text}{/if}
										{#if item.note}<small>{item.note}</small>{/if}
									</li>
								{/each}
							</ul>
						</details>
					{:else}
						<div class="plain">{@render head(line, gone)}</div>
					{/if}
					<button
						type="button"
						class="act"
						onclick={() => void (gone ? bring([line.id]) : clear([line]))}
					>
						{#if gone}
							<IconUndo class="size-4.5" aria-hidden="true" />
							{m.toastUndo()}<span class="sr-only">: {ABOUT[line.id].name()}</span>
						{:else}
							<IconTrash class="size-4.5" aria-hidden="true" />
							<span class="sr-only">
								{m.settingsClearName({ name: ABOUT[line.id].name() })}
							</span>
						{/if}
					</button>
				</li>
			{/each}
		</ul>
		<div class="sum">
			<p>{total ? m.settingsMemoryTotal({ size: formatSize(total, localeState.value) }) : ''}</p>
			{#if kept.length}
				<button type="button" class="all" onclick={() => void clear(kept)}>
					<IconTrash class="size-4.5" aria-hidden="true" />
					{m.settingsClearAll()}
				</button>
			{:else}
				<button type="button" class="all" onclick={() => void bring(Object.keys(cleared) as Id[])}>
					<IconUndo class="size-4.5" aria-hidden="true" />
					{m.settingsBringAll()}
				</button>
			{/if}
		</div>
	{:else if ready}
		<p class="nothing">{m.settingsMemoryEmpty()}</p>
	{:else}
		<div class="skeleton h-64 rounded-none" aria-hidden="true"></div>
	{/if}
</div>
<p class="sr-only" role="status">{said}</p>
<p class="note">
	{#if ready && lines.length && missing.length}
		{m.settingsMemoryNone({ list: new Intl.ListFormat(localeState.value).format(missing) })}.
	{/if}
	{m.settingsMemoryTab()}
</p>

<style>
	.memory {
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
	}
	.memory > ul > li {
		position: relative;
		border-bottom: 1px solid var(--line);
		anchor-scope: --head;
	}
	summary,
	.plain {
		anchor-name: --head;
		display: flex;
		align-items: center;
		gap: 0.8rem;
		min-height: 4rem;
		/* Room for the button at the end of the line. */
		padding: 0.6rem 4.25rem 0.6rem 1rem;
		list-style: none;
	}
	summary {
		cursor: pointer;
		transition: background-color 180ms ease;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary:hover {
		background: color-mix(in srgb, var(--accent-soft) 60%, transparent);
	}
	summary:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	.sign {
		display: grid;
		flex: none;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 0.7rem;
		transition: filter 200ms ease;
	}
	span.sign {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.what {
		min-width: 0;
		flex: 1;
	}
	.what strong {
		display: block;
		font-size: 0.9375rem;
		font-weight: 700;
		line-height: 1.3;
		color: var(--strong);
	}
	.what small {
		font-size: 0.8125rem;
		color: var(--muted);
	}
	.count {
		font-size: 1.25rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	summary :global(.turn) {
		color: var(--muted);
		transition: rotate 200ms ease;
	}
	details[open] :global(.turn) {
		rotate: 90deg;
	}
	.is-gone .sign {
		filter: grayscale(1);
		opacity: 0.55;
	}
	.is-gone strong {
		color: var(--muted);
		text-decoration: line-through;
	}
	.is-gone .count {
		display: none;
	}
	.is-gone .plain {
		padding-right: 9rem;
	}

	.act {
		position: absolute;
		top: 0.625rem;
		right: 0.75rem;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		min-width: 2.75rem;
		min-height: 2.75rem;
		border-radius: 999px;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--muted);
		transition:
			background-color 180ms ease,
			color 180ms ease,
			transform 180ms ease;
	}
	/* Level with the head of the line, however many rows its name takes. */
	@supports (anchor-scope: all) {
		.act {
			position-anchor: --head;
			top: calc(anchor(center) - 1.375rem);
		}
	}
	.is-gone .act {
		padding-inline: 0.9rem;
		color: var(--accent);
	}
	.act:hover,
	.all:hover {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.act:active,
	.all:active {
		transform: scale(0.96);
	}

	.items {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		max-height: 17rem;
		overflow-y: auto;
		padding: 0.15rem 1rem 1rem 4.05rem;
		animation: open 200ms ease;
	}
	.items li {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		max-width: 100%;
		min-height: 2rem;
		border-radius: 0.7rem;
		background: var(--bg-2);
		padding: 0.25rem 0.7rem;
		font-size: 0.875rem;
		color: var(--ink);
		overflow-wrap: anywhere;
	}
	.items li:has(a) {
		padding: 0;
	}
	.items a {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 2.75rem;
		min-height: 2.75rem;
		padding-inline: 0.8rem;
		font-weight: 700;
		color: var(--accent);
	}
	.items a:hover {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.items small {
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		color: var(--muted);
	}
	.items a + small {
		margin-left: -0.6rem;
		padding-right: 0.8rem;
	}
	@keyframes open {
		from {
			opacity: 0;
			transform: translateY(-4px);
		}
	}

	.sum {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.5rem 0.75rem 0.5rem 1rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.all {
		display: inline-flex;
		flex: none;
		align-items: center;
		gap: 0.45rem;
		min-height: 2.75rem;
		border-radius: 999px;
		padding-inline: 0.9rem;
		font-weight: 700;
		color: var(--strong);
		transition:
			background-color 180ms ease,
			color 180ms ease,
			transform 180ms ease;
	}
	.nothing {
		padding: 2rem 1.25rem;
		text-align: center;
		color: var(--muted);
	}
	.note {
		margin-top: 0.6rem;
		font-size: 0.8125rem;
		line-height: 1.5;
		color: var(--muted);
	}
	@media (width < 32rem) {
		.items {
			padding-left: 1rem;
		}
		/* The names need the room more than the gaps do. */
		summary,
		.plain {
			gap: 0.65rem;
			padding-inline: 0.8rem 3.4rem;
		}
		.act {
			right: 0.35rem;
		}
		.what strong {
			hyphens: auto;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.items {
			animation: none;
		}
		.act:active,
		.all:active {
			transform: none;
		}
		summary :global(.turn) {
			transition: none;
		}
	}
</style>
