<script lang="ts">
	/** The communities of the network as text: a list to choose from, and each of them on its own
	 *  page with what holds it together. The map shows the same one. */
	import IconChevronLeft from '~icons/lucide/chevron-left';
	import IconChevronRight from '~icons/lucide/chevron-right';
	import IconFootprints from '~icons/lucide/footprints';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { languageLabel } from '#lib/newsmix/languages.js';
	import type { NetworkState } from '#lib/newsmix/networkState.svelte.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import NetworkRow from './NetworkRow.svelte';

	let { net }: { net: NetworkState } = $props();

	const locale = $derived(localeState.value);
	const n = (value: number) => full(value, locale);
	const percent = $derived(new Intl.NumberFormat(locale, { style: 'percent' }));
	const LIMIT = 12;
	/** The community whose whole list is open. */
	let opened = $state<number | null>(null);

	const real = $derived(net.communities.filter((summary) => summary.id >= 0));
	const current = $derived(net.communities.find((summary) => summary.id === net.group) ?? null);
	const place = $derived(current ? net.communities.indexOf(current) + 1 : 0);
	/** Share of what its channels cite and are cited for that stays among them. */
	const inside = $derived.by(() => {
		const figures = current && net.figures.get(current.id);
		const sum = figures ? figures.inside + figures.across : 0;
		return sum ? figures!.inside / sum : null;
	});
	const says = $derived.by(() => {
		if (!current) return m.nmGroupsSays({ count: n(real.length), total: n(net.shown.length) });
		if (inside == null) return m.nmGroupLooseSays();
		const near = current.linkedWith[0];
		return near
			? m.nmGroupSays({ share: percent.format(inside), name: net.groupName(near.id, 40) })
			: m.nmGroupAlone({ share: percent.format(inside) });
	});
	const land = (value: string) => `${regionFlag(value) ?? ''} ${regionName(value, locale)}`.trim();
	const members = $derived(
		current ? (opened === current.id ? current.members : current.members.slice(0, LIMIT)) : []
	);
	const most = $derived(Math.max(1, ...(current?.members.map((node) => node.citedBy) ?? [])));

	const turnButton =
		'grid size-11 place-items-center rounded-full text-accent transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1 motion-reduce:transition-none';
	const circleClass =
		'flex min-h-11 w-full items-center gap-[0.65rem] rounded-[0.7rem] px-2 py-[0.45rem] text-left transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1 motion-reduce:transition-none';
</script>

<div class="flow-root p-[0.7rem_0.5rem_0.4rem]" data-lead>
	{#if current && net.communities.length > 1}
		<div
			class="flex float-right mt-[-0.65rem] mr-[-0.4rem] mb-[-0.35rem] ml-[0.25rem]"
			role="group"
			aria-label={m.nmNetCommunities()}
		>
			<button
				type="button"
				class={turnButton}
				aria-label={m.nmGroupPrevious()}
				title="{m.nmGroupPrevious()} (←)"
				onclick={() => net.walk(-1)}
			>
				<IconChevronLeft class="size-5" aria-hidden="true" />
			</button>
			<button
				type="button"
				class="{turnButton} -ml-[0.35rem]"
				aria-label={m.nmGroupNext()}
				title="{m.nmGroupNext()} (→)"
				onclick={() => net.walk(1)}
			>
				<IconChevronRight class="size-5" aria-hidden="true" />
			</button>
		</div>
	{/if}
	<div aria-live="polite">
		<h2 class="text-[1.05rem] leading-[1.25] font-extrabold text-strong">
			{#if current}<span
					class="mr-[0.45rem] inline-block size-[0.7rem] flex-none rounded-full bg-[var(--c)]"
					style:--c={net.groupColor(current.id)}
					aria-hidden="true"
				></span>{/if}{current ? net.groupName(current.id, 60) : m.nmNetCommunities()}
		</h2>
		<p class="mt-[0.2rem] text-sm leading-[1.4] text-ink">{says}</p>
	</div>
</div>

{#if current}
	<div
		class="flex items-center justify-between gap-3 py-1 pr-2 pl-[0.1rem] text-[0.78rem] text-muted"
	>
		<button
			type="button"
			class="inline-flex min-h-11 items-center gap-[0.2rem] rounded-[0.5rem] pr-2 font-[650] text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1"
			onclick={() => net.community(null)}
		>
			<IconChevronLeft class="size-4" aria-hidden="true" />
			{m.nmGroupsAll()}
		</button>
		<span>{m.nmGroupWhich({ number: n(place), total: n(net.communities.length) })}</span>
	</div>
	<dl class="grid grid-cols-2 gap-2 px-2">
		<div
			class="rounded-[0.7rem] bg-[color-mix(in_srgb,var(--bg-2)_60%,transparent)] px-[0.65rem] py-2"
		>
			<dt class="text-xs text-muted">{m.nmNetStatChannels()}</dt>
			<dd class="text-[1.1rem] font-extrabold tabular-nums text-strong">
				{n(current.members.length)}
			</dd>
		</div>
		{#if inside != null}
			<div
				class="rounded-[0.7rem] bg-[color-mix(in_srgb,var(--bg-2)_60%,transparent)] px-[0.65rem] py-2"
			>
				<dt class="text-xs text-muted">{m.nmGroupInside()}</dt>
				<dd class="text-[1.1rem] font-extrabold tabular-nums text-strong">
					{percent.format(inside)}
				</dd>
			</div>
		{/if}
		{#if current.regions.length}
			<div
				class="col-span-full rounded-[0.7rem] bg-[color-mix(in_srgb,var(--bg-2)_60%,transparent)] px-[0.65rem] py-2"
			>
				<dt class="text-xs text-muted">{m.nmGroupCountries()}</dt>
				<dd class="text-[0.85rem] leading-[1.5] font-semibold tabular-nums text-strong">
					{current.regions.map((entry) => `${land(entry.value)} ${n(entry.count)}`).join(' · ')}
				</dd>
			</div>
		{/if}
		{#if current.languages.length}
			<div
				class="col-span-full rounded-[0.7rem] bg-[color-mix(in_srgb,var(--bg-2)_60%,transparent)] px-[0.65rem] py-2"
			>
				<dt class="text-xs text-muted">{m.nmGroupLanguages()}</dt>
				<dd class="text-[0.85rem] leading-[1.5] font-semibold tabular-nums text-strong">
					{current.languages
						.map((entry) => `${languageLabel(entry.value, locale)} ${n(entry.count)}`)
						.join(' · ')}
				</dd>
			</div>
		{/if}
	</dl>
	{#if current.linkedWith.length}
		<h3 class="px-2 pt-4 pb-1 text-[0.8rem] font-bold text-muted">{m.nmNetLinkedWith()}</h3>
		<ul>
			{#each current.linkedWith as entry (entry.id)}
				<li>
					<button type="button" class={circleClass} onclick={() => net.community(entry.id)}>
						<span
							class="inline-block size-[0.7rem] flex-none rounded-full bg-[var(--c)]"
							style:--c={net.groupColor(entry.id)}
							aria-hidden="true"
						></span>
						<span
							class="min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap text-[0.9rem] leading-[1.35] font-[650] text-strong"
							>{net.groupName(entry.id, 60)}</span
						>
						<span class="text-[0.95rem] font-extrabold tabular-nums text-strong"
							>{n(entry.weight)}</span
						>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
	<h3 class="px-2 pt-4 pb-1 text-[0.8rem] font-bold text-muted">{m.nmGroupMembers()}</h3>
	{#key current.id}
		<ol>
			{#each members as node (node.id)}
				<NetworkRow
					{net}
					{node}
					value={n(node.citedBy)}
					note={node.region ? land(node.region) : undefined}
					share={node.citedBy / most}
				/>
			{/each}
		</ol>
	{/key}
	{#if current.members.length > LIMIT}
		<button
			type="button"
			class="mx-2 mt-[0.6rem] inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-[0.85rem] font-[650] text-strong transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1 motion-reduce:transition-none"
			aria-expanded={opened === current.id}
			onclick={() => (opened = opened === current.id ? null : current.id)}
		>
			{opened === current.id
				? m.nmNetLess()
				: m.nmNetMore({ count: n(current.members.length - LIMIT) })}
		</button>
	{/if}
	<p class="px-2 pt-[0.7rem] text-[0.78rem] leading-[1.45] text-muted">{m.nmGroupHow()}</p>
{:else}
	<ul class="pt-2">
		{#each net.communities as summary (summary.id)}
			<li>
				<button type="button" class={circleClass} onclick={() => net.community(summary.id)}>
					<span
						class="inline-block size-[0.7rem] flex-none rounded-full bg-[var(--c)]"
						style:--c={net.groupColor(summary.id)}
						aria-hidden="true"
					></span>
					<span
						class="min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap text-[0.9rem] leading-[1.35] font-[650] text-strong"
					>
						{net.groupName(summary.id, 60)}
						<small class="block overflow-hidden text-ellipsis text-xs font-normal text-muted">
							{summary.regions.map((entry) => land(entry.value)).join(', ')}
						</small>
					</span>
					<span class="text-[0.95rem] font-extrabold tabular-nums text-strong"
						>{n(summary.members.length)}</span
					>
				</button>
			</li>
		{/each}
	</ul>
	{#if real.length > 1}
		<button
			type="button"
			class="mx-2 mt-[0.6rem] inline-flex min-h-11 items-center gap-2 rounded-full border border-accent bg-accent px-4 text-[0.85rem] font-[650] text-accent-ink transition-colors focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1 motion-reduce:transition-none"
			onclick={() => net.community(real[0].id)}
		>
			<IconFootprints class="size-4" aria-hidden="true" />
			{m.nmGroupsWalk()}
		</button>
	{/if}
	<p class="px-2 pt-[0.7rem] text-[0.78rem] leading-[1.45] text-muted">
		{m.nmNetCommunitiesLead()}
	</p>
{/if}
