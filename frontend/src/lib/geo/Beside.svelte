<script lang="ts">
	/** Someone else's map, or the photo, next to one's own map. */
	import { untrack } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import IconExternal from '~icons/lucide/external-link';
	import IconFollow from '~icons/lucide/locate-fixed';
	import IconX from '~icons/lucide/x';
	import PhotoPane from './PhotoPane.svelte';
	import { photo } from './photo.svelte.js';
	import { knowsPlaces, sourceAt } from './sources.js';
	import { stage } from './stage.svelte.js';

	const beside = $derived(stage.beside);
	const site = $derived(beside?.kind === 'site' ? beside : null);
	const here = () => ({ ...stage.centre, zoom: stage.camera.zoom });
	const link =
		'grid size-11 flex-none place-items-center rounded-[0.6rem] transition-colors duration-150 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-3px]';
	let start = $state('');
	let loading = $state(true);
	/** The site opens at the place on the map; from then on both move on their own. */
	$effect.pre(() => {
		const url = site?.url;
		if (url) untrack(() => follow(url));
	});
	function follow(url: string) {
		const next = sourceAt(url, here());
		if (next === start) return;
		start = next;
		loading = true;
	}
</script>

{#if beside}
	<aside
		class="relative grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)] bg-card text-ink"
		aria-label={site ? site.name : photo.name}
	>
		<header class="flex items-center border-b border-line pl-[0.9rem]">
			<strong class="flex-1 overflow-hidden text-[0.86rem] text-ellipsis whitespace-nowrap"
				>{site ? site.name : photo.name}</strong
			>
			{#if site}
				{#if knowsPlaces(site.url)}
					<button
						type="button"
						class={link}
						aria-label={m.geoSamePlace()}
						title={m.geoSamePlace()}
						onclick={() => follow(site.url)}
					>
						<IconFollow aria-hidden="true" />
					</button>
				{/if}
				<a
					class={link}
					href={start}
					target="_blank"
					rel="noopener noreferrer"
					aria-label={m.geoNewTab()}
					title={m.geoNewTab()}
				>
					<IconExternal aria-hidden="true" />
				</a>
			{/if}
			<button
				type="button"
				class={link}
				aria-label={m.uiClose()}
				title={m.uiClose()}
				onclick={() => (stage.beside = null)}
			>
				<IconX aria-hidden="true" />
			</button>
		</header>
		{#if site}
			{#key start}
				<iframe
					class="h-full w-full border-0 bg-[#e8ecf1]"
					src={start}
					title={site.name}
					allow="fullscreen"
					referrerpolicy="strict-origin-when-cross-origin"
					sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms"
					onload={() => (loading = false)}
				></iframe>
			{/key}
			{#if loading}
				<span
					class="loading loading-spinner absolute top-1/2 left-1/2 text-[#1f6ae8]"
					role="status"
					aria-label={m.geoLoading()}
				></span>
			{/if}
		{:else}
			<PhotoPane />
		{/if}
	</aside>
{/if}
