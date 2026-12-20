<script lang="ts">
	import SiteFooter from '#lib/SiteFooter.svelte';
	import IconHistory from '~icons/lucide/history';
	import IconChevronDown from '~icons/lucide/chevron-down';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import IconSearch from '~icons/lucide/search';
	import IconX from '~icons/lucide/x';
	import SeoHead from '#lib/SeoHead.svelte';
	import { reveal } from '#lib/reveal.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { formatDate } from '#lib/date.js';
	import { goto } from '$app/navigation';
	import { onMount, tick } from 'svelte';
	import type { PageData } from './$types';

	type Kind = 'all' | 'added' | 'fixed';

	let { data }: { data: PageData } = $props();
	const title = $derived(m.changelogTitle());
	const description = $derived(m.changelogText());
	let copied = $state(false);
	let copiedDate = $state('');
	async function copyLink() {
		try {
			await navigator.clipboard.writeText(window.location.href);
			copied = true;
			setTimeout(() => (copied = false), 1800);
		} catch {
			// Clipboard unavailable.
		}
	}

	const SCOPE_NAMES: Record<string, string> = {
		newsmix: 'Newsmix',
		viz: 'Viz',
		chart: 'Chart',
		geo: 'Geo',
		fwd: 'Fwd'
	};
	const scopeLabel = (name: string) =>
		name === 'general'
			? m.changelogScopeGeneral()
			: name === 'bots'
				? m.changelogScopeBots()
				: (SCOPE_NAMES[name] ?? name);

	let allOpen = $state(false);
	/** Opens or closes every visible day at once. */
	function toggleAll() {
		allOpen = !allOpen;
		for (const day of document.querySelectorAll<HTMLDetailsElement>('details.release')) {
			day.open = allOpen;
		}
	}

	// Filters: scope, kind and a text query, applied to the whole log and kept
	// in the URL so a filtered view can be shared like a day link.
	let query = $state('');
	let scope = $state('all');
	let kind = $state<Kind>('all');
	const filterActive = $derived(query.trim() !== '' || scope !== 'all' || kind !== 'all');
	const scopeCounts = $derived.by(() => {
		const counts = new Map<string, number>();
		for (const release of data.releases) {
			for (const group of release.scopes)
				counts.set(group.scope, (counts.get(group.scope) ?? 0) + 1);
		}
		return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
	});
	const matching = $derived.by(() => {
		if (!filterActive) return [] as typeof data.releases;
		const q = query.trim().toLowerCase();
		return data.releases.filter((release) =>
			release.scopes.some(
				(group) =>
					(scope === 'all' || group.scope === scope) &&
					group.kinds.some(
						(k) =>
							(kind === 'all' || k.kind === kind) &&
							(q === '' || k.changes.some((change) => change.text.toLowerCase().includes(q)))
					)
			)
		);
	});

	// The full log is a hundred days and grows every day; render it in chunks so
	// the page stays light. A deep link to an older day renders up to it.
	const PAGE = 24;
	let shown = $state(PAGE);
	const visible = $derived(data.releases.slice(0, shown));
	const list = $derived(filterActive ? matching : visible);

	/** The visible releases grouped by month, newest first. */
	const months = $derived.by(() => {
		const groups: { month: string; releases: (typeof data.releases)[number][] }[] = [];
		for (const release of list) {
			const month = formatDate(release.date).split(' ').slice(1).join(' ');
			const last = groups.at(-1);
			if (last?.month === month) last.releases.push(release);
			else groups.push({ month, releases: [release] });
		}
		return groups;
	});

	function syncUrl() {
		const url = new URL(window.location.href);
		const set = (key: string, value: string, all: string) =>
			value === all ? url.searchParams.delete(key) : url.searchParams.set(key, value);
		set('scope', scope, 'all');
		set('kind', kind, 'all');
		set('q', query.trim(), '');
		url.hash = '';
		void goto(url, { replaceState: true });
	}
	function pickScope(value: string) {
		scope = value;
		syncUrl();
	}
	function pickKind(value: Kind) {
		kind = value;
		syncUrl();
	}
	function clearFilters() {
		query = '';
		scope = 'all';
		kind = 'all';
		syncUrl();
	}

	// A copied link such as #release-2026-11-30 should open that day, and
	// ?scope=viz&q=... should restore a filtered view.
	onMount(async () => {
		const params = new URLSearchParams(window.location.search);
		const scopeParam = params.get('scope');
		if (scopeParam && scopeCounts.some(([name]) => name === scopeParam)) scope = scopeParam;
		const kindParam = params.get('kind');
		if (kindParam === 'added' || kindParam === 'fixed') kind = kindParam;
		query = params.get('q') ?? '';
		const match = /^#release-(\d{4}-\d{2}-\d{2})$/.exec(window.location.hash);
		if (!match) return;
		const index = data.releases.findIndex((release) => release.date === match[1]);
		if (index >= shown) shown = index + 1;
		await tick();
		const el = document.getElementById(`release-${match[1]}`);
		if (el instanceof HTMLDetailsElement) el.open = true;
	});
</script>

{#key localeState.value}
	<SeoHead {title} {description} path="/changelog" />

	<main class="mx-auto max-w-5xl px-4 py-12 sm:px-6">
		<div use:reveal={{ y: 18 }} class="flex flex-wrap items-start justify-between gap-4">
			<div>
				<h1
					class="mt-5 flex items-center gap-3 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl"
				>
					<IconHistory class="size-8 text-[var(--accent)]" />
					{title}
				</h1>
				<p class="mt-2 text-[var(--muted)]">{description}</p>
			</div>
			<button
				type="button"
				onclick={copyLink}
				class="mt-5 hidden min-h-11 items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--card)] px-4 py-2 text-sm font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] sm:inline-flex"
			>
				{#if copied}
					<IconCheck class="size-4" aria-hidden="true" />
					{m.docsLinkCopied()}
				{:else}
					<IconCopy class="size-4" aria-hidden="true" />
					{m.docsCopyLink()}
				{/if}
			</button>
		</div>

		<div
			class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-3 sm:p-4"
			role="group"
			aria-label={m.changelogFilterLabel()}
			use:reveal={{ y: 18, delay: 60 }}
		>
			<div class="flex flex-wrap items-center gap-2">
				<label class="relative min-w-0 flex-1 basis-52">
					<span class="sr-only">{m.changelogSearch()}</span>
					<IconSearch
						class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--muted)]"
						aria-hidden="true"
					/>
					<input
						type="search"
						bind:value={query}
						oninput={syncUrl}
						placeholder={m.changelogSearch()}
						class="w-full rounded-full border border-[var(--line)] bg-[var(--bg)] py-1.5 pr-9 pl-9 text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
					/>
					{#if query}
						<button
							type="button"
							class="absolute top-1/2 right-1 grid size-7 -translate-y-1/2 place-items-center rounded-full text-[var(--muted)] hover:text-[var(--strong)]"
							aria-label={m.changelogClear()}
							onclick={() => {
								query = '';
								syncUrl();
							}}
						>
							<IconX class="size-3.5" aria-hidden="true" />
						</button>
					{/if}
				</label>
				{#if filterActive}
					<button
						type="button"
						class="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--line)] px-3 text-xs font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
						onclick={clearFilters}
					>
						<IconX class="size-3.5" aria-hidden="true" />
						{m.changelogClear()}
					</button>
				{/if}
			</div>
			<div class="mt-3 flex flex-wrap items-center gap-1.5">
				<button
					type="button"
					class="chip"
					class:is-on={scope === 'all'}
					aria-pressed={scope === 'all'}
					onclick={() => pickScope('all')}>{m.changelogAll()}</button
				>
				{#each scopeCounts as [name, count] (name)}
					<button
						type="button"
						class="chip"
						class:is-on={scope === name}
						aria-pressed={scope === name}
						onclick={() => pickScope(name)}
					>
						{scopeLabel(name)}
						<span class="chip-count">{count}</span>
					</button>
				{/each}
			</div>
			<div class="mt-2 flex flex-wrap items-center gap-1.5">
				{#each [['all', m.changelogAll()], ['added', m.changelogAdded()], ['fixed', m.changelogFixed()]] as entry (entry[0])}
					<button
						type="button"
						class="chip"
						class:is-on={kind === entry[0]}
						aria-pressed={kind === entry[0]}
						onclick={() => pickKind(entry[0] as Kind)}>{entry[1]}</button
					>
				{/each}
				<span class="ml-auto text-xs text-[var(--muted)] tabular-nums">
					{m.changelogMatches({ count: list.length })}
				</span>
			</div>
		</div>

		<div class="mt-4 flex flex-wrap items-center gap-2">
			<button
				type="button"
				class="admin-button-quiet inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--card)] px-3 text-xs font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
				aria-expanded={allOpen}
				onclick={toggleAll}
			>
				{allOpen ? m.changelogCollapseAll() : m.changelogExpandAll()}
			</button>
		</div>

		{#if list.length === 0}
			<p
				class="mt-8 rounded-2xl border border-dashed border-[var(--line)] p-6 text-center text-sm text-[var(--muted)]"
			>
				{m.changelogNoMatches()}
			</p>
		{/if}

		<div class="mt-6 space-y-8">
			{#each months as group (group.month)}
				<section aria-label={group.month}>
					<h2 class="mb-3 text-xs font-extrabold tracking-[0.14em] text-[var(--muted)] uppercase">
						{group.month}
					</h2>
					<div class="space-y-5">
						{#each group.releases as release (release.date)}
							<details
								id="release-{release.date}"
								use:reveal={{ y: 18 }}
								open={filterActive || release.date === list[0]?.date}
								class="release group scroll-mt-24 rounded-2xl border border-[var(--line)] bg-[var(--card)] transition-colors duration-200 hover:border-[color-mix(in_srgb,var(--accent)_35%,var(--line))]"
							>
								<summary
									class="flex cursor-pointer list-none items-center justify-between gap-3 p-5 sm:p-6"
								>
									<h3 class="min-w-0">
										<span
											class="block text-xs font-bold tracking-widest text-[var(--accent)] uppercase"
										>
											{formatDate(release.date)}
										</span>
										<span
											class="mt-0.5 line-clamp-2 block text-base font-extrabold text-[var(--strong)]"
										>
											{release.title ?? release.first}
										</span>
									</h3>
									<IconChevronDown
										class="size-5 shrink-0 text-[var(--muted)] transition-transform duration-300 ease-out group-open:rotate-180"
										aria-hidden="true"
									/>
								</summary>
								<div class="px-5 pb-5 sm:px-6 sm:pb-6">
									<div class="hidden justify-end sm:flex">
										<button
											type="button"
											class="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--bg-2)] px-3 py-1 text-xs font-semibold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
											onclick={async () => {
												try {
													const url = new URL(window.location.href);
													url.hash = `release-${release.date}`;
													await navigator.clipboard.writeText(url.toString());
													copiedDate = release.date;
													setTimeout(() => {
														if (copiedDate === release.date) copiedDate = '';
													}, 1800);
												} catch {}
											}}
										>
											{#if copiedDate === release.date}
												<IconCheck class="size-3.5" aria-hidden="true" />
												{m.docsLinkCopied()}
											{:else}
												<IconCopy class="size-3.5" aria-hidden="true" />
												{m.docsCopyLink()}
											{/if}
										</button>
									</div>
									<div class="mt-2 space-y-6">
										{#each release.scopes as scopeGroup (scopeGroup.scope)}
											<section id="{release.date}-{scopeGroup.scope}" data-scope={scopeGroup.scope}>
												<h4 class="text-base font-extrabold text-[var(--strong)]">
													{scopeLabel(scopeGroup.scope)}
												</h4>
												<div class="mt-2 space-y-3">
													{#each scopeGroup.kinds as kindGroup (kindGroup.kind)}
														<div>
															<h5
																class="badge badge-sm {kindGroup.kind === 'added'
																	? 'badge-success'
																	: 'badge-warning'} font-bold"
															>
																{kindGroup.kind === 'added'
																	? m.changelogAdded()
																	: m.changelogFixed()}
															</h5>
															<ul
																class="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-relaxed text-[var(--muted)] marker:text-[var(--accent)]"
															>
																{#each kindGroup.changes as change (change.text)}
																	<li>{change.text}</li>
																{/each}
															</ul>
														</div>
													{/each}
												</div>
											</section>
										{/each}
									</div>
								</div>
							</details>
						{/each}
					</div>
				</section>
			{/each}
			{#if !filterActive && shown < data.releases.length}
				<div class="flex justify-center pt-2">
					<button
						type="button"
						class="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--card)] px-5 text-sm font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
						onclick={() => (shown += PAGE)}
					>
						{m.changelogShowOlder()}
					</button>
				</div>
			{/if}
		</div>

		<SiteFooter />
	</main>
{/key}

<style>
	.chip {
		display: inline-flex;
		min-height: 2rem;
		align-items: center;
		gap: 0.35rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0 0.7rem;
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--muted);
		transition:
			border-color 150ms ease,
			background-color 150ms ease,
			color 150ms ease;
	}
	.chip:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.chip.is-on {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--strong);
	}
	.chip-count {
		font-variant-numeric: tabular-nums;
		font-weight: 600;
		opacity: 0.7;
	}
	/* Days ease open and closed where ::details-content is supported;
	   elsewhere the native instant toggle stays. */
	.release {
		interpolate-size: allow-keywords;
		/* Ninety-odd releases, mostly closed: skip layout and paint for the ones
		   off screen, remembering each one's real size once measured. */
		content-visibility: auto;
		contain-intrinsic-size: auto 6rem;
	}
	.release::details-content {
		block-size: 0;
		overflow-y: clip;
		transition:
			block-size 320ms cubic-bezier(0.22, 1, 0.36, 1),
			content-visibility 320ms allow-discrete;
	}
	.release[open]::details-content {
		block-size: auto;
	}
	@media (prefers-reduced-motion: reduce) {
		.release::details-content {
			transition: none;
		}
	}
	.release summary::-webkit-details-marker {
		display: none;
	}
</style>
