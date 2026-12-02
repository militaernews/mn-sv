<script lang="ts">
	import { invalidateAll } from '$app/navigation';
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

<header class="mb-3 sm:mb-4">
	<h1 class="text-2xl font-extrabold tracking-tight sm:text-3xl">{m.nmNetworkTitle()}</h1>
	<p class="mt-1 text-sm text-base-content/60">
		{m.nmNetworkLead({
			channels: full(data.view.totals.channels, locale),
			links: full(data.view.totals.links, locale)
		})}
	</p>
	<p class="mt-1 hidden text-xs text-base-content/50 sm:block">{m.nmNetworkMethod()}</p>
	<!-- Phones fold the method note away to bring the map up. -->
	<details class="mt-1 text-xs text-base-content/50 sm:hidden">
		<summary class="cursor-pointer py-1 text-base-content/70">{m.nmEngHow()}</summary>
		<p>{m.nmNetworkMethod()}</p>
	</details>
</header>

{#if data.loadError}
	<div role="alert" class="alert rounded-box alert-warning">
		<IconCircleAlert class="size-5" aria-hidden="true" />
		<span class="text-sm">{m.nmLoadError()}</span>
		<button type="button" class="btn btn-ghost btn-sm" onclick={() => invalidateAll()}>
			{m.nmRetry()}
		</button>
	</div>
{:else if data.view.nodes.length}
	<NetworkExplorer view={data.view} />
{:else}
	<div class="tg-panel p-6 text-center text-sm text-base-content/70">{m.nmNetworkEmpty()}</div>
{/if}
