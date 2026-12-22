<script lang="ts">
	/** Four ways to find out where a photo or video was taken. One is open at a time, and what it
	 *  draws on the map stays until it is closed. */
	import type { Component } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import IconAi from '~icons/lucide/sparkles';
	import IconDown from '~icons/lucide/chevron-down';
	import IconLandmark from '~icons/lucide/church';
	import IconPhoto from '~icons/lucide/images';
	import IconSun from '~icons/lucide/sun';
	import AiTool from './AiTool.svelte';
	import LandmarkTool from './LandmarkTool.svelte';
	import PhotoTool from './PhotoTool.svelte';
	import { stage, type Finder } from './stage.svelte.js';
	import SunTool from './SunTool.svelte';

	const TOOLS: {
		id: Finder;
		icon: typeof IconSun;
		name: () => string;
		about: () => string;
		part: Component;
	}[] = [
		{ id: 'photo', icon: IconPhoto, name: m.geoPhoto, about: m.geoPhotoAbout, part: PhotoTool },
		{ id: 'sun', icon: IconSun, name: m.geoSun, about: m.geoSunAbout, part: SunTool },
		{ id: 'landmarks', icon: IconLandmark, name: m.geoLm, about: m.geoLmAbout, part: LandmarkTool },
		{ id: 'ai', icon: IconAi, name: m.geoAi, about: m.geoAiAbout, part: AiTool }
	];
</script>

{#each TOOLS as { id, icon: Icon, name, about, part: Part } (id)}
	{const open = $derived(stage.finder === id)}
	<div class={['finder', open && 'open']}>
		<h3>
			<button
				type="button"
				aria-expanded={open}
				aria-controls="geo-finder-{id}"
				onclick={() => (stage.finder = open ? '' : id)}
			>
				<i><Icon aria-hidden="true" /></i>
				<span><strong>{name()}</strong><small>{about()}</small></span>
				<IconDown aria-hidden="true" />
			</button>
		</h3>
		<div id="geo-finder-{id}" class="inside" hidden={!open}>
			{#if open}<Part />{/if}
		</div>
	</div>
{/each}

<style>
	.finder {
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		transition: border-color 150ms;
	}
	.finder + .finder {
		margin-top: 0.55rem;
	}
	.finder.open {
		border-color: color-mix(in srgb, var(--accent) 55%, var(--line));
	}
	h3 {
		margin: 0;
		font: inherit;
	}
	h3 button {
		display: grid;
		width: 100%;
		min-height: 3.9rem;
		grid-template-columns: 2.4rem 1fr 1.2rem;
		align-items: center;
		gap: 0.75rem;
		padding: 0.6rem 0.8rem;
		border-radius: 1.1rem;
		text-align: left;
		transition: background-color 150ms;
	}
	h3 button:hover {
		background: color-mix(in srgb, var(--accent-soft) 60%, transparent);
	}
	h3 button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	i {
		display: grid;
		width: 2.4rem;
		height: 2.4rem;
		place-items: center;
		border-radius: 0.8rem;
		background: var(--accent-soft);
		color: var(--strong);
		font-size: 1.15rem;
	}
	span {
		display: grid;
		line-height: 1.3;
	}
	strong {
		font-size: 0.92rem;
	}
	small {
		color: var(--muted);
		font-size: 0.77rem;
	}
	h3 :global(button > svg) {
		color: var(--muted);
		transition: transform 180ms;
	}
	.open h3 :global(button > svg) {
		transform: rotate(180deg);
	}
	.inside:not([hidden]) {
		display: grid;
		gap: 0.75rem;
		padding: 0.25rem 0.9rem 1rem;
		animation: arrive 180ms ease-out;
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(-4px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.inside:not([hidden]) {
			animation: none;
		}
	}
</style>
