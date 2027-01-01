<script lang="ts">
	/** How two channels hang together: the shortest chain of citations, step by step, and other
	 *  ways that go over different channels. */
	import IconArrowDown from '~icons/lucide/arrow-down';
	import IconArrowUp from '~icons/lucide/arrow-up';
	import IconChevronLeft from '~icons/lucide/chevron-left';
	import IconChevronRight from '~icons/lucide/chevron-right';
	import IconDices from '~icons/lucide/dices';
	import IconScale from '~icons/lucide/scale';
	import IconSwap from '~icons/lucide/arrow-up-down';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import SearchSelect from '#lib/SearchSelect.svelte';
	import { compact, full } from '#lib/newsmix/format.js';
	import { NO_FILTERS } from '#lib/newsmix/networkFilter.js';
	import type { NetworkState } from '#lib/newsmix/networkState.svelte.js';
	import { regionFlag } from '#lib/newsmix/regions.js';
	import NetworkRow from './NetworkRow.svelte';

	let { net }: { net: NetworkState } = $props();

	const uid = $props.id();
	const locale = $derived(localeState.value);
	const name = (id: number | null) => (id == null ? '' : (net.byId.get(id)?.name ?? ''));
	const chain = $derived(net.chain);
	/** Our own channels cite nobody, so no chain leads there. */
	const options = $derived(
		net.nodes
			.filter((node) => !net.hubs.has(node.id))
			.toSorted((a, b) => b.influence - a.influence || a.id - b.id)
			.map((node) => ({
				value: String(node.id),
				label: node.name,
				icon: regionFlag(node.region) ?? undefined,
				hint: [
					node.username && `@${node.username}`,
					node.subscribers != null &&
						`${compact(node.subscribers, locale)} ${m.nmFigureSubscribers()}`
				]
					.filter(Boolean)
					.join(' · ')
			}))
	);
	const says = $derived.by(() => {
		if (net.from == null && net.to == null) return m.nmChainStart();
		if (net.missing) return m.nmChainSecond();
		const both = { from: name(net.from), to: name(net.to) };
		if (!chain) return m.nmChainNone(both);
		return chain.steps.length === 1
			? m.nmChainDirect(both)
			: m.nmChainSteps({ ...both, count: full(chain.steps.length, locale) });
	});
	const narrowed = $derived(net.filterCount > 0 || net.least > 1);
	/** Both have a page of their own to be compared. */
	const comparable = $derived(
		!net.missing && [net.from, net.to].every((id) => net.byId.get(id!)?.tracked)
	);

	/** Two channels from different communities: that is where a chain has something to tell. */
	function random() {
		const known = net.shown.filter((node) => node.citedBy > 0 && !net.hubs.has(node.id));
		const pick = (list: typeof known) => list[Math.floor(Math.random() * list.length)];
		const from = pick(known);
		const far = known.filter((node) => node.community !== from?.community);
		const to = pick(far.length ? far : known.filter((node) => node !== from));
		if (from && to) net.connect(from.id, to.id);
	}

	const turnButton =
		'grid size-11 place-items-center rounded-full text-accent transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1 motion-reduce:transition-none';
	const actClass =
		'inline-flex min-h-11 items-center gap-[0.45rem] rounded-full border border-line px-4 text-[0.85rem] font-[650] text-strong transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 motion-reduce:transition-none';
</script>

<div class="flow-root p-[0.7rem_0.5rem_0.4rem]" data-lead>
	{#if net.chains.length > 1}
		<div
			class="flex float-right mt-[-0.65rem] mr-[-0.4rem] mb-[-0.35rem] ml-[0.25rem]"
			role="group"
			aria-label={m.nmChainOther()}
		>
			<button
				type="button"
				class={turnButton}
				aria-label={m.nmChainPrevious()}
				title="{m.nmChainPrevious()} (←)"
				onclick={() => net.walk(-1)}
			>
				<IconChevronLeft class="size-5" aria-hidden="true" />
			</button>
			<button
				type="button"
				class="{turnButton} -ml-[0.35rem]"
				aria-label={m.nmChainNext()}
				title="{m.nmChainNext()} (→)"
				onclick={() => net.walk(1)}
			>
				<IconChevronRight class="size-5" aria-hidden="true" />
			</button>
		</div>
	{/if}
	<div aria-live="polite">
		<h2 class="text-[1.05rem] leading-[1.25] font-extrabold text-strong">{m.nmChainTitle()}</h2>
		<p class="mt-[0.2rem] text-sm leading-[1.4] text-ink">{says}</p>
	</div>
</div>

<div class="flex items-center gap-2 px-2 pt-3 pb-1">
	<div class="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] gap-2">
		<label for="{uid}-from" class="sr-only">{m.nmChainFrom()}</label>
		<SearchSelect
			id="{uid}-from"
			label={m.nmChainFrom()}
			placeholder={m.nmChainFrom()}
			{options}
			value={net.from == null ? '' : String(net.from)}
			onchange={(value) => net.connect(value ? Number(value) : null, net.to)}
		/>
		<label for="{uid}-to" class="sr-only">{m.nmChainTo()}</label>
		<SearchSelect
			id="{uid}-to"
			label={m.nmChainTo()}
			placeholder={m.nmChainTo()}
			{options}
			value={net.to == null ? '' : String(net.to)}
			onchange={(value) => net.connect(net.from, value ? Number(value) : null)}
		/>
	</div>
	<button
		type="button"
		class="grid size-11 flex-none place-items-center rounded-full border border-line text-strong [transition:border-color_150ms_ease,rotate_200ms_ease] enabled:hover:border-accent enabled:active:[rotate:180deg] disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2"
		aria-label={m.nmChainSwap()}
		title={m.nmChainSwap()}
		disabled={net.from == null && net.to == null}
		onclick={() => net.connect(net.to, net.from)}
	>
		<IconSwap class="size-4" aria-hidden="true" />
	</button>
</div>

{#if chain}
	{#if net.chains.length > 1}
		<p class="px-2 pt-2 text-[0.78rem] leading-[1.45] text-muted">
			{m.nmChainWhich({
				number: full(Math.min(net.way, net.chains.length - 1) + 1, locale),
				total: full(net.chains.length, locale)
			})}
		</p>
	{/if}
	{#key chain}
		<ol class="pt-1">
			{#each chain.ids as id, i (id)}
				{const step = $derived(chain.steps[i])}
				<NetworkRow
					{net}
					node={net.byId.get(id)!}
					place={i + 1}
					note={net.groupName(net.byId.get(id)!.community, 40)}
				/>
				{#if step}
					<li
						class="ml-[1.15rem] grid gap-[0.1rem] border-l-2 border-strong py-[0.35rem] pr-2 pl-[1.4rem] text-[0.8rem] leading-[1.4] text-ink motion-safe:animate-[nm-chain-down_320ms_ease_backwards] motion-safe:[animation-delay:calc(var(--step)*380ms_+_250ms)]"
						style:--step={i}
					>
						{#if step.forth}
							<span class="flex items-center gap-[0.35rem] [&_svg]:flex-none [&_svg]:text-accent">
								<IconArrowDown class="size-3.5" aria-hidden="true" />
								{m.nmChainCites({ name: name(step.from), count: full(step.forth, locale) })}
							</span>
						{/if}
						{#if step.back}
							<span class="flex items-center gap-[0.35rem] [&_svg]:flex-none [&_svg]:text-accent">
								<IconArrowUp class="size-3.5" aria-hidden="true" />
								{m.nmChainCites({ name: name(step.to), count: full(step.back, locale) })}
							</span>
						{/if}
					</li>
				{/if}
			{/each}
		</ol>
	{/key}
	<p class="px-2 pt-2 text-[0.78rem] leading-[1.45] text-muted">{m.nmChainHow()}</p>
{:else if !net.missing && narrowed}
	<button
		type="button"
		class={actClass}
		onclick={() => {
			net.filters = { ...NO_FILTERS };
			net.least = 1;
			net.connect(net.from, net.to);
		}}>{m.nmChainWiden()}</button
	>
{/if}

<div class="flex flex-wrap gap-2 px-2 pt-[0.9rem]">
	<button type="button" class={actClass} onclick={random}>
		<IconDices class="size-4" aria-hidden="true" />
		{m.nmChainRandom()}
	</button>
	{#if comparable}
		<a class={actClass} href="/newsmix/compare?a={net.from}&b={net.to}">
			<IconScale class="size-4" aria-hidden="true" />
			{m.nmChainCompare()}
		</a>
	{/if}
</div>

<style>
	@keyframes -global-nm-chain-down {
		from {
			opacity: 0;
			translate: 0 -0.5rem;
		}
	}
</style>
