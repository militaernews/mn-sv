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
</script>

<div class="lead" data-lead>
	{#if current && net.communities.length > 1}
		<div class="turn" role="group" aria-label={m.nmNetCommunities()}>
			<button
				type="button"
				aria-label={m.nmGroupPrevious()}
				title="{m.nmGroupPrevious()} (←)"
				onclick={() => net.walk(-1)}
			>
				<IconChevronLeft class="size-5" aria-hidden="true" />
			</button>
			<button
				type="button"
				aria-label={m.nmGroupNext()}
				title="{m.nmGroupNext()} (→)"
				onclick={() => net.walk(1)}
			>
				<IconChevronRight class="size-5" aria-hidden="true" />
			</button>
		</div>
	{/if}
	<div aria-live="polite">
		<h2>
			{#if current}<span class="dot" style:--c={net.groupColor(current.id)} aria-hidden="true"
				></span>{/if}{current ? net.groupName(current.id, 60) : m.nmNetCommunities()}
		</h2>
		<p>{says}</p>
	</div>
</div>

{#if current}
	<div class="crumbs">
		<button type="button" onclick={() => net.community(null)}>
			<IconChevronLeft class="size-4" aria-hidden="true" />
			{m.nmGroupsAll()}
		</button>
		<span>{m.nmGroupWhich({ number: n(place), total: n(net.communities.length) })}</span>
	</div>
	<dl class="facts">
		<div>
			<dt>{m.nmNetStatChannels()}</dt>
			<dd>{n(current.members.length)}</dd>
		</div>
		{#if inside != null}
			<div>
				<dt>{m.nmGroupInside()}</dt>
				<dd>{percent.format(inside)}</dd>
			</div>
		{/if}
		{#if current.regions.length}
			<div class="wide">
				<dt>{m.nmGroupCountries()}</dt>
				<dd class="text">
					{current.regions.map((entry) => `${land(entry.value)} ${n(entry.count)}`).join(' · ')}
				</dd>
			</div>
		{/if}
		{#if current.languages.length}
			<div class="wide">
				<dt>{m.nmGroupLanguages()}</dt>
				<dd class="text">
					{current.languages
						.map((entry) => `${languageLabel(entry.value, locale)} ${n(entry.count)}`)
						.join(' · ')}
				</dd>
			</div>
		{/if}
	</dl>
	{#if current.linkedWith.length}
		<h3>{m.nmNetLinkedWith()}</h3>
		<ul>
			{#each current.linkedWith as entry (entry.id)}
				<li>
					<button type="button" class="circle" onclick={() => net.community(entry.id)}>
						<span class="dot" style:--c={net.groupColor(entry.id)} aria-hidden="true"></span>
						<span class="title">{net.groupName(entry.id, 60)}</span>
						<span class="count">{n(entry.weight)}</span>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
	<h3>{m.nmGroupMembers()}</h3>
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
			class="unfold"
			aria-expanded={opened === current.id}
			onclick={() => (opened = opened === current.id ? null : current.id)}
		>
			{opened === current.id
				? m.nmNetLess()
				: m.nmNetMore({ count: n(current.members.length - LIMIT) })}
		</button>
	{/if}
	<p class="how">{m.nmGroupHow()}</p>
{:else}
	<ul class="circles">
		{#each net.communities as summary (summary.id)}
			<li>
				<button type="button" class="circle" onclick={() => net.community(summary.id)}>
					<span class="dot" style:--c={net.groupColor(summary.id)} aria-hidden="true"></span>
					<span class="title">
						{net.groupName(summary.id, 60)}
						<small>
							{summary.regions.map((entry) => land(entry.value)).join(', ')}
						</small>
					</span>
					<span class="count">{n(summary.members.length)}</span>
				</button>
			</li>
		{/each}
	</ul>
	{#if real.length > 1}
		<button type="button" class="walk" onclick={() => net.community(real[0].id)}>
			<IconFootprints class="size-4" aria-hidden="true" />
			{m.nmGroupsWalk()}
		</button>
	{/if}
	<p class="how">{m.nmNetCommunitiesLead()}</p>
{/if}

<style>
	.dot {
		display: inline-block;
		width: 0.7rem;
		height: 0.7rem;
		flex: none;
		border-radius: 999px;
		background: var(--c);
	}
	h2 .dot {
		margin-right: 0.45rem;
	}
	.crumbs {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.25rem 0.5rem 0.25rem 0.1rem;
		font-size: 0.78rem;
		color: var(--muted);
	}
	.crumbs button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.2rem;
		border-radius: 0.5rem;
		padding-right: 0.5rem;
		font-weight: 650;
		color: var(--accent);
	}
	.crumbs button:hover {
		text-decoration: underline;
	}
	.facts {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.5rem;
		padding: 0 0.5rem;
	}
	.facts > div {
		border-radius: 0.7rem;
		background: color-mix(in srgb, var(--bg-2) 60%, transparent);
		padding: 0.5rem 0.65rem;
	}
	.wide {
		grid-column: 1 / -1;
	}
	dt {
		font-size: 0.75rem;
		color: var(--muted);
	}
	dd {
		font-size: 1.1rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	dd.text {
		font-size: 0.85rem;
		font-weight: 600;
		line-height: 1.5;
	}
	h3 {
		padding: 1rem 0.5rem 0.25rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
	}
	.circle {
		display: flex;
		width: 100%;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.65rem;
		border-radius: 0.7rem;
		padding: 0.45rem 0.5rem;
		text-align: left;
		transition: background-color 150ms ease;
	}
	.circle:hover {
		background: var(--accent-soft);
	}
	.title {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		font-size: 0.9rem;
		font-weight: 650;
		line-height: 1.35;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--strong);
	}
	small {
		display: block;
		overflow: hidden;
		font-size: 0.75rem;
		font-weight: 400;
		text-overflow: ellipsis;
		color: var(--muted);
	}
	.count {
		font-size: 0.95rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.circles {
		padding-top: 0.5rem;
	}
	.walk,
	.unfold {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		margin: 0.6rem 0.5rem 0;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0 1rem;
		font-size: 0.85rem;
		font-weight: 650;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	.walk {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
	.unfold:hover {
		border-color: var(--accent);
	}
	button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.how {
		padding: 0.7rem 0.5rem 0;
		font-size: 0.78rem;
		line-height: 1.45;
		color: var(--muted);
	}
</style>
