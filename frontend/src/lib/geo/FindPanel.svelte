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
	<div
		class={[
			'finder',
			'rounded-[1.1rem] border transition-[border-color] duration-150 [&+.finder]:mt-[0.55rem]',
			open ? 'border-[color-mix(in_srgb,var(--accent)_55%,var(--line))]' : 'border-line'
		]}
	>
		<h3 class="m-0 [font:inherit]">
			<button
				type="button"
				class="grid min-h-[3.9rem] w-full grid-cols-[2.4rem_1fr_1.2rem] items-center gap-3 rounded-[1.1rem] px-[0.8rem] py-[0.6rem] text-left transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--accent-soft)_60%,transparent)] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-2px]"
				aria-expanded={open}
				aria-controls="geo-finder-{id}"
				onclick={() => (stage.finder = open ? '' : id)}
			>
				<i
					class="grid size-[2.4rem] place-items-center rounded-[0.8rem] bg-accent-soft text-[1.15rem] text-strong"
					><Icon aria-hidden="true" /></i
				>
				<span class="grid leading-[1.3]"
					><strong class="text-[0.92rem]">{name()}</strong><small class="text-[0.77rem] text-muted"
						>{about()}</small
					></span
				>
				<IconDown
					class="text-muted transition-transform duration-[180ms] {open ? 'rotate-180' : ''}"
					aria-hidden="true"
				/>
			</button>
		</h3>
		<div
			id="geo-finder-{id}"
			class={[
				'inside',
				open && 'grid gap-3 px-[0.9rem] pt-1 pb-4 motion-safe:animate-[geo-arrive_180ms_ease-out]'
			]}
			hidden={!open}
		>
			{#if open}<Part />{/if}
		</div>
	</div>
{/each}

<style>
	@keyframes -global-geo-arrive {
		from {
			opacity: 0;
			transform: translateY(-4px);
		}
	}
</style>
