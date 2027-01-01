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
		<img
			src={tool.image}
			alt=""
			width="36"
			height="36"
			class={[
				'grid size-9 flex-none place-items-center rounded-[0.7rem] transition-[filter] duration-200',
				gone && 'opacity-55 grayscale'
			]}
		/>
	{:else if about.icon}
		<span
			class={[
				'grid size-9 flex-none place-items-center rounded-[0.7rem] bg-accent-soft text-accent transition-[filter] duration-200',
				gone && 'opacity-55 grayscale'
			]}
		>
			<about.icon class="size-4.5" aria-hidden="true" />
		</span>
	{/if}
	<span class="min-w-0 flex-1">
		<strong
			class={[
				'block text-[0.9375rem] font-bold leading-[1.3] max-[32rem]:hyphens-auto',
				gone ? 'text-muted line-through' : 'text-strong'
			]}>{about.name()}</strong
		>
		<small class="text-[0.8125rem] text-muted">
			{#if gone}
				{m.settingsCleared()}
			{:else}
				{#if tool}{tool.text[lang].name} ·{/if}
				{line.bytes ? formatSize(line.bytes, localeState.value) : ''}
			{/if}
		</small>
	</span>
	{#if line.count && !gone}
		<span class="text-xl font-extrabold tabular-nums text-strong"
			>{line.count.toLocaleString(localeState.value)}</span
		>
	{/if}
{/snippet}

<div class="overflow-hidden rounded-[1.25rem] border border-line bg-card">
	{#if lines.length}
		<ul>
			{#each lines as { line, gone } (line.id)}
				<li class="relative border-b border-line [anchor-scope:--head]" transition:slide={quick}>
					{#if line.items.length && !gone}
						<details class="group">
							<summary
								class="flex min-h-16 cursor-pointer list-none items-center gap-[0.8rem] py-[0.6rem] pr-[4.25rem] pl-4 transition-colors duration-200 hover:bg-[color-mix(in_srgb,var(--accent-soft)_60%,transparent)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent max-[32rem]:gap-[0.65rem] max-[32rem]:pr-[3.4rem] max-[32rem]:pl-[0.8rem] [&::-webkit-details-marker]:hidden"
							>
								{@render head(line, gone)}
								<IconChevron
									class="size-4.5 shrink-0 text-muted transition-transform duration-200 group-open:rotate-90 motion-reduce:transition-none"
									aria-hidden="true"
								/>
							</summary>
							<ul
								class="flex max-h-[17rem] flex-wrap gap-[0.4rem] overflow-y-auto px-4 pt-[0.15rem] pb-4 pl-[4.05rem] [&_a+small]:-ml-[0.6rem] [&_a+small]:pr-[0.8rem] motion-safe:animate-[memory-open_200ms_ease] max-[32rem]:pl-4 motion-reduce:animate-none"
							>
								{#each line.items as item, i (i)}
									<li
										class="inline-flex max-w-full min-h-8 items-center gap-[0.4rem] rounded-[0.7rem] bg-page-2 px-[0.7rem] py-1 text-sm text-ink [overflow-wrap:anywhere] has-[a]:p-0"
									>
										{#if item.href}<a
												class="inline-flex min-h-11 min-w-11 items-center justify-center px-[0.8rem] font-bold text-accent hover:underline hover:underline-offset-[3px]"
												href={item.href}>{item.text}</a
											>{:else}{item.text}{/if}
										{#if item.note}<small class="tabular-nums whitespace-nowrap text-muted"
												>{item.note}</small
											>{/if}
									</li>
								{/each}
							</ul>
						</details>
					{:else}
						<div
							class={[
								'flex min-h-16 list-none items-center gap-[0.8rem] py-[0.6rem] pl-4 [anchor-name:--head] max-[32rem]:gap-[0.65rem] max-[32rem]:pl-[0.8rem]',
								gone ? 'pr-36' : 'pr-[4.25rem] max-[32rem]:pr-[3.4rem]'
							]}
						>
							{@render head(line, gone)}
						</div>
					{/if}
					<button
						type="button"
						class={[
							'absolute top-[0.625rem] right-3 inline-flex min-h-11 min-w-11 items-center justify-center gap-[0.4rem] rounded-full text-sm font-bold text-muted transition-[background-color,color,scale] duration-200 hover:bg-accent-soft hover:text-accent active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100 supports-[anchor-scope:all]:[position-anchor:--head] supports-[anchor-scope:all]:top-[calc(anchor(center)_-_1.375rem)] max-[32rem]:right-[0.35rem]',
							gone && 'px-[0.9rem] text-accent'
						]}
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
		<div class="flex items-center justify-between gap-4 px-3 py-2 pl-4 text-sm text-muted">
			<p>{total ? m.settingsMemoryTotal({ size: formatSize(total, localeState.value) }) : ''}</p>
			{#if kept.length}
				<button
					type="button"
					class="inline-flex min-h-11 flex-none items-center gap-[0.45rem] rounded-full px-[0.9rem] font-bold text-strong transition-[background-color,color,scale] duration-200 hover:bg-accent-soft hover:text-accent active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100"
					onclick={() => void clear(kept)}
				>
					<IconTrash class="size-4.5" aria-hidden="true" />
					{m.settingsClearAll()}
				</button>
			{:else}
				<button
					type="button"
					class="inline-flex min-h-11 flex-none items-center gap-[0.45rem] rounded-full px-[0.9rem] font-bold text-strong transition-[background-color,color,scale] duration-200 hover:bg-accent-soft hover:text-accent active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100"
					onclick={() => void bring(Object.keys(cleared) as Id[])}
				>
					<IconUndo class="size-4.5" aria-hidden="true" />
					{m.settingsBringAll()}
				</button>
			{/if}
		</div>
	{:else if ready}
		<p class="px-5 py-8 text-center text-muted">{m.settingsMemoryEmpty()}</p>
	{:else}
		<div class="skeleton h-64 rounded-none" aria-hidden="true"></div>
	{/if}
</div>
<p class="sr-only" role="status">{said}</p>
<p class="mt-[0.6rem] text-[0.8125rem] leading-normal text-muted">
	{#if ready && lines.length && missing.length}
		{m.settingsMemoryNone({ list: new Intl.ListFormat(localeState.value).format(missing) })}.
	{/if}
	{m.settingsMemoryTab()}
</p>

<style>
	@keyframes -global-memory-open {
		from {
			opacity: 0;
			transform: translateY(-4px);
		}
	}
</style>
