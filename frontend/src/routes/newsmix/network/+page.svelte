<script lang="ts">
	import IconInfo from '~icons/lucide/info';
	import { refreshAll } from '$app/navigation';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import NetworkExplorer from '#lib/newsmix/components/NetworkExplorer.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const locale = $derived(localeState.value);
</script>

<SeoHead title={m.nmNetworkTitle()} description={m.nmNetworkText()} path="/newsmix/network" />

<header class="mb-4">
	<div class="flex flex-wrap items-end justify-between gap-3">
		<div class="min-w-0">
			<p class="n-eyebrow">Newsmix · Network</p>
			<h1 class="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
				{m.nmNetworkTitle()}
			</h1>
			<p class="mt-1.5 max-w-2xl text-sm text-base-content/60">
				{m.nmNetworkLead({
					channels: full(data.view.totals.channels, locale),
					links: full(data.view.totals.links, locale)
				})}
			</p>
		</div>
		<a
			href="/docs/newsmix#{m.nmEngHowAnchor()}"
			class="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-base-300/70 px-3 text-xs font-semibold text-base-content/60 transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
		>
			<IconInfo class="size-3.5" aria-hidden="true" />
			{m.nmEngHow()}
		</a>
	</div>
</header>

{#if data.loadError}
	<div role="alert" class="alert rounded-box alert-warning">
		<IconCircleAlert class="size-5" aria-hidden="true" />
		<span class="text-sm">{m.nmLoadError()}</span>
		<button type="button" class="btn btn-ghost btn-sm" onclick={() => refreshAll()}>
			{m.nmRetry()}
		</button>
	</div>
{:else if data.view.nodes.length}
	<NetworkExplorer view={data.view} />
{:else}
	<div class="tg-panel p-6 text-center text-sm text-base-content/70">{m.nmNetworkEmpty()}</div>
{/if}

<style>
	.n-eyebrow {
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--accent);
	}
</style>
