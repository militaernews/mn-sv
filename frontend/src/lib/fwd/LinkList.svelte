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
	<h2 id="fwd-own-title" class="text-[1.15rem] font-extrabold text-strong" tabindex="-1">
		{m.fwdLinks()}
		{#if links?.length}<span class="ml-[0.3rem] text-[0.9rem] text-muted"
				>{number.format(links.length)}</span
			>{/if}
	</h2>
	{#if idle}<p class="text-[0.8rem] text-muted">
			{m.fwdNeverClicked({ count: number.format(idle) })}
		</p>{/if}
	{#if links && links.length > 3}
		<div class="mt-[0.6rem] grid gap-[0.6rem]">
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
		<ul class="mt-[0.6rem]" aria-busy="true" aria-label={m.fwdLoading()}>
			{#each [0, 1, 2] as row (row)}<li
					class="mt-[0.6rem] h-20 animate-pulse rounded-[0.6rem] bg-page-2 motion-reduce:animate-none"
				></li>{/each}
		</ul>
	{:else if !links.length}
		<p
			class="mt-3 flex flex-wrap items-center gap-3 rounded-card border border-dashed border-line p-4 text-[0.9rem]"
		>
			{m.fwdNoLinks()}
		</p>
	{:else if !found.length}
		<p
			class="mt-3 flex flex-wrap items-center gap-3 rounded-card border border-dashed border-line p-4 text-[0.9rem]"
		>
			{m.fwdNoMatch()}
			<button
				type="button"
				class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 min-h-9 relative px-3.5 text-[0.825rem] after:absolute after:inset-x-0 after:-inset-y-1.5"
				onclick={() => (query = '')}
			>
				{m.fwdClearFilter()}
			</button>
		</p>
	{:else}
		<ul class="mt-[0.6rem] [&>li+li]:border-t [&>li+li]:border-line">
			{#each found.slice(0, limit) as link (link.id)}
				{const count = $derived(clicks.get(link.id))}
				<li
					class="grid grid-cols-[minmax(0,1fr)_7.5rem_auto] items-center gap-x-4 gap-y-2 py-3 max-[34rem]:grid-cols-[minmax(0,1fr)_auto]"
					animate:flip={{ duration: prefersReducedMotion.current ? 0 : 220 }}
				>
					<div class="min-w-0 [overflow-wrap:anywhere] max-[34rem]:col-span-full">
						<h3 class="text-[0.975rem] leading-[1.35] font-bold text-strong">{link.title}</h3>
						<p class="text-sm font-semibold text-accent">{plainAddress(link.short)}</p>
						<p class="text-[0.8rem] text-muted">
							{plainAddress(link.target)} ·
							<time
								datetime={new Date(link.createdAt).toISOString()}
								title={formatDateTime(link.createdAt)}>{ago(link.createdAt, now, locale)}</time
							>
						</p>
					</div>
					{#if stats && count !== undefined}
						<p
							class="text-[0.85rem] font-semibold tabular-nums text-ink after:mt-[0.3rem] after:block after:h-[0.35rem] after:rounded-full after:content-[''] after:[background:linear-gradient(to_right,var(--accent)_calc(var(--share)_*_100%),var(--bg-2)_calc(var(--share)_*_100%))]"
							style:--share={count / most}
						>
							{count ? m.fwdClickCount({ count: number.format(count) }) : m.fwdNoClicks()}
						</p>
					{/if}
					<div class="col-start-3 flex items-center gap-1 max-[34rem]:col-start-2">
						<button
							type="button"
							class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 min-h-9 relative px-3.5 text-[0.825rem] after:absolute after:inset-x-0 after:-inset-y-1.5"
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
			<button
				type="button"
				class="inline-flex min-h-11 items-center justify-center gap-[0.45rem] text-[0.9rem] font-bold text-accent hover:underline"
				onclick={() => (limit += STEP)}
			>
				{m.litfassHintMore({ count: number.format(found.length - limit) })}
			</button>
		{/if}
	{/if}
</section>
