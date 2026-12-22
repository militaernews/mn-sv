<script lang="ts">
	/** The viewer's links: search them, copy one, see how often each was clicked. */
	import { flip } from 'svelte/animate';
	import { prefersReducedMotion } from 'svelte/motion';
	import IconCopy from '~icons/lucide/copy';
	import IconExternalLink from '~icons/lucide/external-link';
	import IconShare from '~icons/lucide/share-2';
	import IconTrash2 from '~icons/lucide/trash-2';
	import FilterChips from '#lib/FilterChips.svelte';
	import SearchField from '#lib/SearchField.svelte';
	import { ago } from '#lib/convert/time.js';
	import { formatDateTime } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import RowMenu from '#lib/litfass/RowMenu.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { httpUrl } from '#lib/safeUrl.js';
	import { canShare, shareLink } from '#lib/tool/clipboard.js';
	import { copyText } from '#lib/toast.svelte.js';
	import { clicksOf, filterLinks, plainAddress } from './links.js';
	import type { LinkStats, ShortLink } from './types.js';

	let {
		links,
		stats,
		onremove
	}: {
		links?: readonly ShortLink[];
		stats?: LinkStats;
		onremove: (link: ShortLink) => void;
	} = $props();

	const STEP = 20;
	const now = Date.now();
	let query = $state('');
	let sort = $state<'new' | 'clicks'>('new');
	let limit = $state(STEP);
	const locale = $derived(localeState.value);
	const number = $derived(new Intl.NumberFormat(locale));
	const clicks = $derived(clicksOf(links ?? [], stats?.top ?? []));
	const most = $derived(Math.max(1, ...clicks.values()));
	const idle = $derived(stats ? [...clicks.values()].filter((count) => !count).length : 0);
	const found = $derived.by(() => {
		const list = filterLinks([...(links ?? [])], query);
		return sort === 'new'
			? list
			: list.toSorted((a, b) => (clicks.get(b.id) ?? -1) - (clicks.get(a.id) ?? -1));
	});

	let shareable = $state(false);
	$effect(() => {
		shareable = canShare();
	});
</script>

<section aria-labelledby="fwd-own-title">
	<h2 id="fwd-own-title" tabindex="-1">
		{m.fwdLinks()}
		{#if links?.length}<span>{number.format(links.length)}</span>{/if}
	</h2>
	{#if idle}<p class="idle">{m.fwdNeverClicked({ count: number.format(idle) })}</p>{/if}
	{#if links && links.length > 3}
		<div class="tools">
			<SearchField
				bind:value={query}
				label={m.fwdFilter()}
				found="{number.format(found.length)} / {number.format(links.length)}"
			/>
			{#if stats?.top.length}
				<FilterChips
					small
					label={m.litfassSortBy()}
					options={[
						{ id: 'new', label: m.fwdSortNew() },
						{ id: 'clicks', label: m.fwdTopLinks() }
					]}
					bind:value={sort}
				/>
			{/if}
		</div>
	{/if}

	{#if !links}
		<ul aria-busy="true" aria-label={m.fwdLoading()}>
			{#each [0, 1, 2] as row (row)}<li class="ghost"></li>{/each}
		</ul>
	{:else if !links.length}
		<p class="nothing">{m.fwdNoLinks()}</p>
	{:else if !found.length}
		<p class="nothing">
			{m.fwdNoMatch()}
			<button type="button" class="lf-button is-small" onclick={() => (query = '')}>
				{m.fwdClearFilter()}
			</button>
		</p>
	{:else}
		<ul>
			{#each found.slice(0, limit) as link (link.id)}
				{const count = $derived(clicks.get(link.id))}
				<li animate:flip={{ duration: prefersReducedMotion.current ? 0 : 220 }}>
					<div class="what">
						<h3>{link.title}</h3>
						<p class="short">{plainAddress(link.short)}</p>
						<p class="where">
							{plainAddress(link.target)} ·
							<time
								datetime={new Date(link.createdAt).toISOString()}
								title={formatDateTime(link.createdAt)}>{ago(link.createdAt, now, locale)}</time
							>
						</p>
					</div>
					{#if stats && count !== undefined}
						<p class="count" style:--share={count / most}>
							{count ? m.fwdClickCount({ count: number.format(count) }) : m.fwdNoClicks()}
						</p>
					{/if}
					<div class="do">
						<button
							type="button"
							class="lf-button is-small"
							aria-label="{m.fwdCopy()}: {link.title}"
							onclick={() => copyText(link.short, m.fwdCopied(), m.toastCopyFailed())}
						>
							<IconCopy class="size-4" aria-hidden="true" />{m.fwdCopy()}
						</button>
						<RowMenu
							label="{m.litfassMoreActions()}: {link.title}"
							items={[
								{
									icon: IconExternalLink,
									label: m.litfassOpenLink(),
									href: httpUrl(link.target)
								},
								...(shareable
									? [
											{
												icon: IconShare,
												label: m.fwdShare(),
												run: () => void shareLink(link.short, link.title)
											}
										]
									: []),
								{ icon: IconTrash2, label: m.fwdDelete(), bad: true, run: () => onremove(link) }
							]}
						/>
					</div>
				</li>
			{/each}
		</ul>
		{#if found.length > limit}
			<button type="button" class="lf-link" onclick={() => (limit += STEP)}>
				{m.litfassHintMore({ count: number.format(found.length - limit) })}
			</button>
		{/if}
	{/if}
</section>

<style>
	h2 {
		font-size: 1.15rem;
		font-weight: 800;
		color: var(--strong);
	}
	h2 span {
		margin-left: 0.3rem;
		font-size: 0.9rem;
		color: var(--muted);
	}
	.idle {
		font-size: 0.8rem;
		color: var(--muted);
	}
	.tools {
		display: grid;
		gap: 0.6rem;
		margin-top: 0.6rem;
	}
	ul {
		margin-top: 0.6rem;
	}
	li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 7.5rem auto;
		align-items: center;
		gap: 0.5rem 1rem;
		padding: 0.75rem 0;
	}
	li + li {
		border-top: 1px solid var(--line);
	}
	.what {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	h3 {
		font-size: 0.975rem;
		line-height: 1.35;
		font-weight: 700;
		color: var(--strong);
	}
	.short {
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--accent);
	}
	.where {
		font-size: 0.8rem;
		color: var(--muted);
	}
	.count {
		font-size: 0.85rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--ink);
	}
	.count::after {
		content: '';
		display: block;
		height: 0.35rem;
		margin-top: 0.3rem;
		border-radius: 999px;
		background: linear-gradient(
			to right,
			var(--accent) calc(var(--share) * 100%),
			var(--bg-2) calc(var(--share) * 100%)
		);
	}
	.do {
		display: flex;
		align-items: center;
		grid-column: 3;
		gap: 0.25rem;
	}
	.nothing {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		margin-top: 0.75rem;
		border: 1px dashed var(--line);
		border-radius: 1.125rem;
		padding: 1rem;
		font-size: 0.9rem;
	}
	.ghost {
		height: 5rem;
		margin-top: 0.6rem;
		border-radius: 1rem;
		background: var(--bg-2);
	}
	@media (max-width: 34rem) {
		li {
			grid-template-columns: minmax(0, 1fr) auto;
		}
		.what {
			grid-column: 1 / -1;
		}
		.do {
			grid-column: 2;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.ghost {
			animation: breathe 1.4s ease-in-out infinite alternate;
		}
	}
	@keyframes breathe {
		to {
			opacity: 0.45;
		}
	}
</style>
