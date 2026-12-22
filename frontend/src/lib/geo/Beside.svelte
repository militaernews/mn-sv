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
	<aside aria-label={site ? site.name : photo.name}>
		<header>
			<strong>{site ? site.name : photo.name}</strong>
			{#if site}
				{#if knowsPlaces(site.url)}
					<button
						type="button"
						aria-label={m.geoSamePlace()}
						title={m.geoSamePlace()}
						onclick={() => follow(site.url)}
					>
						<IconFollow aria-hidden="true" />
					</button>
				{/if}
				<a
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
					src={start}
					title={site.name}
					allow="fullscreen"
					referrerpolicy="strict-origin-when-cross-origin"
					sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms"
					onload={() => (loading = false)}
				></iframe>
			{/key}
			{#if loading}
				<span class="loading loading-spinner" role="status" aria-label={m.geoLoading()}></span>
			{/if}
		{:else}
			<PhotoPane />
		{/if}
	</aside>
{/if}

<style>
	aside {
		position: relative;
		display: grid;
		height: 100%;
		min-height: 0;
		grid-template-rows: auto minmax(0, 1fr);
		background: var(--card);
		color: var(--ink);
	}
	header {
		display: flex;
		align-items: center;
		padding-left: 0.9rem;
		border-bottom: 1px solid var(--line);
	}
	strong {
		overflow: hidden;
		flex: 1;
		font-size: 0.86rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	header :is(a, button) {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		flex: none;
		place-items: center;
		border-radius: 0.6rem;
		transition: background-color 150ms;
	}
	header :is(a, button):hover {
		background: var(--accent-soft);
	}
	header :is(a, button):focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -3px;
	}
	iframe {
		width: 100%;
		height: 100%;
		border: 0;
		background: #e8ecf1;
	}
	.loading {
		position: absolute;
		top: 50%;
		left: 50%;
		color: #1f6ae8;
	}
</style>
