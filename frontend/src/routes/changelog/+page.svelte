<script lang="ts">
	import SiteFooter from '#lib/SiteFooter.svelte';
	import IconHistory from '~icons/lucide/history';
	import IconSearch from '~icons/lucide/search';
	import IconChevronDown from '~icons/lucide/chevron-down';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import SeoHead from '#lib/SeoHead.svelte';
	import { reveal } from '#lib/reveal.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { formatDate } from '#lib/date.js';
	import { highlight } from '#lib/highlight.js';
	import { onMount } from 'svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
	const title = $derived(s('changelogTitle'));
	const description = $derived(s('changelogText'));
	let copied = $state(false);
	let copiedDate = $state('');
	let scope = $state('all');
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
			? s('changelogScopeGeneral')
			: name === 'bots'
				? s('changelogScopeBots')
				: (SCOPE_NAMES[name] ?? name);

	const allScopes = $derived.by(() => {
		const seen = new Set<string>();
		for (const r of data.releases) for (const g of r.scopes) seen.add(g.scope);
		return [...seen];
	});
	let query = $state('');
	let searchInput = $state<HTMLInputElement | null>(null);
	/** `/` jumps to the search, like on the tools and docs pages. */
	function onWindowKeydown(event: KeyboardEvent) {
		if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
		const tag = (event.target as HTMLElement | null)?.tagName?.toLowerCase();
		if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
		if ((event.target as HTMLElement | null)?.isContentEditable) return;
		event.preventDefault();
		searchInput?.focus();
	}
	let allOpen = $state(false);
	/** Opens or closes every visible day at once. */
	function toggleAll() {
		allOpen = !allOpen;
		for (const day of document.querySelectorAll<HTMLDetailsElement>('details.release')) {
			day.open = allOpen;
		}
	}
	const needle = $derived(query.trim().toLowerCase());
	/** Matches the day's title or any of its entries. */
	const matches = (release: PageData['releases'][number]) =>
		!needle ||
		(release.title ?? release.first).toLowerCase().includes(needle) ||
		release.scopes.some((group) =>
			group.kinds.some((kind) =>
				kind.changes.some((change) => change.text.toLowerCase().includes(needle))
			)
		);
	const filteredReleases = $derived(
		(scope === 'all'
			? data.releases
			: data.releases
					.map((r) => ({ ...r, scopes: r.scopes.filter((g) => g.scope === scope) }))
					.filter((r) => r.scopes.length > 0)
		).filter(matches)
	);

	// A copied link such as #release-2026-11-30 should open that day.
	onMount(() => {
		const match = /^#release-(\d{4}-\d{2}-\d{2})$/.exec(window.location.hash);
		if (!match) return;
		const el = document.getElementById(`release-${match[1]}`);
		if (el instanceof HTMLDetailsElement) el.open = true;
	});
</script>

<svelte:window onkeydown={onWindowKeydown} />

{#snippet hi(value: string)}
	{#each highlight(value, query) as seg, i (i)}{#if seg.hit}<mark class="hl">{seg.text}</mark
			>{:else}{seg.text}{/if}{/each}
{/snippet}

{#key localeState.value}
	<SeoHead {title} {description} path="/changelog" />

	<main class="mx-auto max-w-3xl px-4 py-12 sm:px-6">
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

		<label
			class="mt-6 flex max-w-sm items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 transition-colors focus-within:border-[var(--accent)]"
		>
			<IconSearch class="size-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
			<input
				bind:this={searchInput}
				bind:value={query}
				onkeydown={(event) => {
					if (event.key === 'Escape') {
						query = '';
						(event.currentTarget as HTMLInputElement).blur();
					}
				}}
				type="search"
				placeholder={m.changelogSearch()}
				class="w-full bg-transparent text-sm text-[var(--strong)] outline-none placeholder:text-[var(--muted)]"
			/>
		</label>

		<div class="mt-4 flex flex-wrap items-center gap-2">
			<button
				type="button"
				class="admin-button-quiet inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--card)] px-3 text-xs font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
				aria-expanded={allOpen}
				onclick={toggleAll}
			>
				{allOpen ? s('changelogCollapseAll') : s('changelogExpandAll')}
			</button>
		</div>

		<div class="filters mt-4" role="group" aria-label={s('changelogFilterLabel') || 'Filter'}>
			<button type="button" aria-pressed={scope === 'all'} onclick={() => (scope = 'all')}>
				{m.toolsFilterAll()}
			</button>
			{#each allScopes as name (name)}
				<button type="button" aria-pressed={scope === name} onclick={() => (scope = name)}>
					{scopeLabel(name)}
				</button>
			{/each}
		</div>

		<div class="mt-8 space-y-5">
			{#each filteredReleases as release, i (release.date)}
				<details
					id="release-{release.date}"
					use:reveal={{ y: 18, delay: Math.min(i * 50, 200) }}
					open={scope !== 'all' || !!needle || i === 0}
					class="release group rounded-2xl border border-[var(--line)] bg-[var(--card)] transition-colors duration-200 hover:border-[color-mix(in_srgb,var(--accent)_35%,var(--line))]"
				>
					<summary
						class="flex cursor-pointer list-none items-center justify-between gap-3 p-5 sm:p-6"
					>
						<h2 class="min-w-0">
							<span class="block text-xs font-bold tracking-widest text-[var(--accent)] uppercase">
								{formatDate(release.date)}
							</span>
							<span class="mt-0.5 line-clamp-2 block text-base font-extrabold text-[var(--strong)]">
								{@render hi(release.title ?? release.first)}
							</span>
						</h2>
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
							{#each release.scopes as group (group.scope)}
								<section id="{release.date}-{group.scope}" data-scope={group.scope}>
									<h3 class="text-base font-extrabold text-[var(--strong)]">
										{scopeLabel(group.scope)}
									</h3>
									<div class="mt-2 space-y-3">
										{#each group.kinds as kindGroup (kindGroup.kind)}
											<div>
												<h4
													class="badge badge-sm {kindGroup.kind === 'added'
														? 'badge-success'
														: 'badge-warning'} font-bold"
												>
													{kindGroup.kind === 'added' ? s('changelogAdded') : s('changelogFixed')}
												</h4>
												<ul
													class="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-relaxed text-[var(--muted)] marker:text-[var(--accent)]"
												>
													{#each kindGroup.changes as change (change.text)}
														<li>{@render hi(change.text)}</li>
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
			{#if filteredReleases.length === 0}
				<p
					class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 text-sm text-[var(--muted)]"
				>
					{m.toolsNoResults()}
				</p>
			{/if}
		</div>

		<SiteFooter />
	</main>
{/key}

<style>
	/* Days ease open and closed where ::details-content is supported;
	   elsewhere the native instant toggle stays. */
	.release {
		interpolate-size: allow-keywords;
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
	.hl {
		border-radius: 0.3em;
		padding: 0 0.12em;
		background: color-mix(in srgb, var(--accent) 24%, transparent);
		color: inherit;
	}
	.release summary::-webkit-details-marker {
		display: none;
	}
	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.filters button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0 1rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			background-color 150ms ease,
			color 150ms ease;
	}
	.filters button:hover {
		border-color: var(--accent);
	}
	.filters button[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
	@media (prefers-reduced-motion: reduce) {
		.filters button {
			transition: none;
		}
	}
</style>
