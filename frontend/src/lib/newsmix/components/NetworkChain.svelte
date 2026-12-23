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
</script>

<div class="lead" data-lead>
	{#if net.chains.length > 1}
		<div class="turn" role="group" aria-label={m.nmChainOther()}>
			<button
				type="button"
				aria-label={m.nmChainPrevious()}
				title="{m.nmChainPrevious()} (←)"
				onclick={() => net.walk(-1)}
			>
				<IconChevronLeft class="size-5" aria-hidden="true" />
			</button>
			<button
				type="button"
				aria-label={m.nmChainNext()}
				title="{m.nmChainNext()} (→)"
				onclick={() => net.walk(1)}
			>
				<IconChevronRight class="size-5" aria-hidden="true" />
			</button>
		</div>
	{/if}
	<div aria-live="polite">
		<h2>{m.nmChainTitle()}</h2>
		<p>{says}</p>
	</div>
</div>

<div class="ends">
	<div class="pickers">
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
		class="exchange"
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
		<p class="which">
			{m.nmChainWhich({
				number: full(Math.min(net.way, net.chains.length - 1) + 1, locale),
				total: full(net.chains.length, locale)
			})}
		</p>
	{/if}
	{#key chain}
		<ol class="chain">
			{#each chain.ids as id, i (id)}
				{const step = $derived(chain.steps[i])}
				<NetworkRow
					{net}
					node={net.byId.get(id)!}
					place={i + 1}
					note={net.groupName(net.byId.get(id)!.community, 40)}
				/>
				{#if step}
					<li class="hop" style:--step={i}>
						{#if step.forth}
							<span class="cites">
								<IconArrowDown class="size-3.5" aria-hidden="true" />
								{m.nmChainCites({ name: name(step.from), count: full(step.forth, locale) })}
							</span>
						{/if}
						{#if step.back}
							<span class="cites">
								<IconArrowUp class="size-3.5" aria-hidden="true" />
								{m.nmChainCites({ name: name(step.to), count: full(step.back, locale) })}
							</span>
						{/if}
					</li>
				{/if}
			{/each}
		</ol>
	{/key}
	<p class="how">{m.nmChainHow()}</p>
{:else if !net.missing && narrowed}
	<button
		type="button"
		class="act"
		onclick={() => {
			net.filters = { ...NO_FILTERS };
			net.least = 1;
			net.connect(net.from, net.to);
		}}>{m.nmChainWiden()}</button
	>
{/if}

<div class="acts">
	<button type="button" class="act" onclick={random}>
		<IconDices class="size-4" aria-hidden="true" />
		{m.nmChainRandom()}
	</button>
	{#if comparable}
		<a class="act" href="/newsmix/compare?a={net.from}&b={net.to}">
			<IconScale class="size-4" aria-hidden="true" />
			{m.nmChainCompare()}
		</a>
	{/if}
</div>

<style>
	.ends {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.75rem 0.5rem 0.25rem;
	}
	.pickers {
		display: grid;
		min-width: 0;
		flex: 1;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.5rem;
	}
	.exchange {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		flex: none;
		place-items: center;
		border: 1px solid var(--line);
		border-radius: 999px;
		color: var(--strong);
		transition:
			border-color 150ms ease,
			rotate 200ms ease;
	}
	.exchange:hover:not(:disabled) {
		border-color: var(--accent);
	}
	.exchange:active:not(:disabled) {
		rotate: 180deg;
	}
	.exchange:disabled {
		opacity: 0.45;
	}
	.which,
	.how {
		padding: 0.5rem 0.5rem 0;
		font-size: 0.78rem;
		line-height: 1.45;
		color: var(--muted);
	}
	.chain {
		padding-top: 0.25rem;
	}
	.hop {
		display: grid;
		gap: 0.1rem;
		margin-left: 1.15rem;
		border-left: 2px solid var(--strong);
		padding: 0.35rem 0.5rem 0.35rem 1.4rem;
		font-size: 0.8rem;
		line-height: 1.4;
		color: var(--ink);
	}
	.cites {
		display: flex;
		align-items: center;
		gap: 0.35rem;
	}
	.cites :global(svg) {
		flex: none;
		color: var(--accent);
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		padding: 0.9rem 0.5rem 0;
	}
	.act {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0 1rem;
		font-size: 0.85rem;
		font-weight: 650;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	.act:hover {
		border-color: var(--accent);
	}
	.act:focus-visible,
	.exchange:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	@media (prefers-reduced-motion: no-preference) {
		.hop {
			animation: down 320ms ease backwards;
			animation-delay: calc(var(--step) * 380ms + 250ms);
		}
	}
	@keyframes down {
		from {
			opacity: 0;
			translate: 0 -0.5rem;
		}
	}
</style>
