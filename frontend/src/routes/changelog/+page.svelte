<script lang="ts">
	import SiteFooter from '#lib/SiteFooter.svelte';
	import IconHistory from '~icons/lucide/history';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import SeoHead from '#lib/SeoHead.svelte';
	import { reveal } from '#lib/reveal.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { formatDate } from '#lib/date.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
	const title = $derived(s('changelogTitle'));
	const description = $derived(s('changelogText'));
	let copied = $state(false);
	let copiedDate = $state('');
	let scope = $state('all');
	let showAll = $state(false);
	const PAGE = 5;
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
	const filteredReleases = $derived(
		scope === 'all'
			? data.releases
			: data.releases
					.map((r) => ({ ...r, scopes: r.scopes.filter((g) => g.scope === scope) }))
					.filter((r) => r.scopes.length > 0)
	);
	const visibleReleases = $derived(showAll ? filteredReleases : filteredReleases.slice(0, PAGE));
	const hasMore = $derived(filteredReleases.length > PAGE);
</script>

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
				class="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--card)] px-4 py-2 text-sm font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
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

		<div class="filters mt-6" role="group" aria-label={s('changelogFilterLabel') || 'Filter'}>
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
			{#each visibleReleases as release, i (release.date)}
				<section
					id="release-{release.date}"
					use:reveal={{ y: 18, delay: Math.min(i * 50, 200) }}
					class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 transition-colors duration-200 hover:border-[color-mix(in_srgb,var(--accent)_35%,var(--line))] sm:p-6"
				>
					<div class="flex flex-wrap items-center justify-between gap-2">
						<h2 class="text-lg font-extrabold text-[var(--accent)]">
							{formatDate(release.date)}
						</h2>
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
					<div class="mt-4 space-y-6">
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
													<li>{change.text}</li>
												{/each}
											</ul>
										</div>
									{/each}
								</div>
							</section>
						{/each}
					</div>
				</section>
			{/each}
			{#if filteredReleases.length === 0}
				<p
					class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 text-sm text-[var(--muted)]"
				>
					{m.toolsNoResults()}
				</p>
			{/if}
		</div>
		{#if hasMore}
			<div class="mt-6 flex justify-center">
				<button
					type="button"
					class="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--card)] px-5 py-2.5 text-sm font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
					onclick={() => (showAll = !showAll)}
				>
					{showAll ? s('changelogShowLess') : s('changelogShowMore')}
					<span class="rounded-full bg-[var(--bg-2)] px-2 py-0.5 text-xs tabular-nums"
						>{filteredReleases.length}</span
					>
				</button>
			</div>
		{/if}

		<SiteFooter />
	</main>
{/key}

<style>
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
