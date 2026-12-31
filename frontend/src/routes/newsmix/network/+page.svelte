<script lang="ts">
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import IconInfo from '~icons/lucide/info';
	import { untrack } from 'svelte';
	import { afterNavigate, refreshAll } from '$app/navigation';
	import { page } from '$app/state';
	import PageHeader from '#lib/PageHeader.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { NetworkState } from '#lib/newsmix/networkState.svelte.js';
	import NetworkExplorer from '#lib/newsmix/components/NetworkExplorer.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const locale = $derived(localeState.value);
	const view = $derived(data.view);
	let trying = $state(false);

	// It outlives a change of language, which builds the rest of the page anew.
	const net = new NetworkState(() => data.view);
	untrack(() => net.enter(page.url.searchParams));
	// A link to this page from this page: another channel, or the plain start again.
	afterNavigate(({ type, to, shallow }) => {
		if (type !== 'enter' && !shallow && to) net.enter(to.url.searchParams);
	});

	async function retry() {
		trying = true;
		await refreshAll();
		trying = false;
	}
</script>

<SeoHead title={m.nmNetworkTitle()} description={m.nmNetworkText()} path="/newsmix/network" />

<PageHeader
	class="network-head"
	title={m.nmNetworkTitle()}
	lead={view.nodes.length
		? m.nmNetworkIntro({
				channels: full(view.nodes.length, locale),
				links: full(view.edges.length - view.routes, locale)
			})
		: undefined}
>
	<a class="mn-back" href="/docs/newsmix#{m.nmEngHowAnchor()}">
		<IconInfo class="size-4" aria-hidden="true" />
		{m.nmEngHow()}
	</a>
</PageHeader>

{#if data.loadError}
	<div role="alert" class="empty">
		<IconCircleAlert class="size-6" aria-hidden="true" />
		<p>{m.nmLoadError()}</p>
		<button type="button" class="btn btn-primary" disabled={trying} onclick={retry}>
			{m.nmRetry()}
		</button>
	</div>
{:else if view.nodes.length}
	{#key locale}
		<NetworkExplorer {net} member={data.member} />
	{/key}
{:else}
	<div class="empty">
		<p>{m.nmNetworkEmpty()}</p>
		<a class="btn btn-primary" href="/newsmix">{m.nmNetworkToList()}</a>
	</div>
{/if}

<style>
	.empty {
		display: grid;
		justify-items: center;
		gap: 1rem;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
		padding: 3.5rem 1.5rem;
		text-align: center;
		color: var(--muted);
	}
	.empty p {
		max-width: 34rem;
	}
	/* On a phone every line above the map costs map. */
	@media (width < 40rem) {
		:global(.network-head) {
			margin-bottom: 0.6rem;
		}
		:global(.network-head .mn-page-lead),
		:global(.network-head a) {
			display: none;
		}
	}
</style>
