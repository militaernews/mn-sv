<script lang="ts">
	import IconInfo from '~icons/lucide/info';
	import { untrack } from 'svelte';
	import { afterNavigate, refreshAll } from '$app/navigation';
	import { page } from '$app/state';
	import EmptyState from '#lib/EmptyState.svelte';
	import Notice from '#lib/Notice.svelte';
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
	class="max-sm:mb-[0.6rem] max-sm:[&_p]:hidden max-sm:[&_a]:hidden"
	title={m.nmNetworkTitle()}
	lead={view.nodes.length
		? m.nmNetworkIntro({
				channels: full(view.nodes.length, locale),
				links: full(view.edges.length - view.routes, locale)
			})
		: undefined}
>
	<a
		class="mb-2.5 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-accent hover:underline"
		href="/docs/newsmix#{m.nmEngHowAnchor()}"
	>
		<IconInfo class="size-4" aria-hidden="true" />
		{m.nmEngHow()}
	</a>
</PageHeader>

{#if data.loadError}
	<Notice text={m.nmLoadError()}>
		<button
			type="button"
			class="btn btn-primary h-auto min-h-11 flex-none rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5 mt-2"
			disabled={trying}
			onclick={retry}
		>
			{m.nmRetry()}
		</button>
	</Notice>
{:else if view.nodes.length}
	{#key locale}
		<NetworkExplorer {net} member={data.member} />
	{/key}
{:else}
	<div>
		<EmptyState title={m.nmNetworkEmpty()}>
			<a
				class="btn btn-primary h-auto min-h-11 flex-none rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
				href="/newsmix">{m.nmNetworkToList()}</a
			>
		</EmptyState>
	</div>
{/if}
