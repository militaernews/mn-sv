<script lang="ts">
	/** The four base maps as small pictures of the same place. */
	import { m } from '#lib/paraglide/messages.js';
	import { BASES, type BaseId } from './bases.js';
	import { stage } from './stage.svelte.js';

	const NAMES: Record<BaseId, () => string> = {
		dark: m.geoBaseDark,
		streets: m.geoBaseStreets,
		satellite: m.geoBaseSatellite,
		topo: m.geoBaseTopo
	};
	/** Ground, wood, water, road and houses. */
	const LOOK: Record<BaseId, [string, string, string, string, string]> = {
		dark: ['#101f36', '#143049', '#081223', '#4d6b94', '#24405f'],
		streets: ['#f4f1ea', '#cfe6bf', '#a9cff0', '#fbd77a', '#ddd6ca'],
		satellite: ['#5d6b45', '#33472d', '#24465a', '#b9b09a', '#94907f'],
		topo: ['#f3efdc', '#c3dfae', '#9ccbe8', '#e0703f', '#8d7b6a']
	};
</script>

<div class="grid grid-cols-4 gap-[0.45rem]" role="group" aria-label={m.geoBase()}>
	{#each BASES as base (base)}
		{const [ground, wood, water, road, house] = LOOK[base]}
		<button
			type="button"
			class="group grid gap-[0.3rem] rounded-[0.85rem] border-2 border-transparent px-[3px] pt-[3px] pb-[0.35rem] text-center text-[0.75rem] text-ink transition-[border-color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 aria-pressed:border-accent aria-pressed:font-bold"
			aria-pressed={stage.base === base}
			onclick={() => (stage.base = base)}
		>
			<svg
				class="aspect-[3/2] w-full rounded-[0.6rem] transition-transform duration-[180ms] group-hover:scale-[1.03]"
				viewBox="0 0 72 48"
				aria-hidden="true"
				preserveAspectRatio="xMidYMid slice"
			>
				<path fill={ground} d="M0 0h72v48H0Z" />
				<path fill={wood} d="M0 0h30c2 8-6 10-8 17S8 24 0 26ZM50 48c0-8 8-12 22-13v13Z" />
				<path fill="none" stroke={water} stroke-width="7" d="M-2 40c14-2 16-14 28-16S50 18 76 6" />
				{#if base === 'topo'}
					<path
						fill="none"
						stroke="#c79a6b"
						stroke-width="0.8"
						d="M34 0c2 6-4 8-3 14M40 0c3 7-4 9-2 13M52 48c1-5 5-8 20-9M58 48c2-3 6-4 14-5"
					/>
				{/if}
				<path fill="none" stroke={road} stroke-width="2.6" d="M30 -2c2 16 12 28 18 52" />
				<path fill={house} d="M42 27h6v5h-6ZM50 24h5v7h-5ZM45 35h7v5h-7ZM34 38h6v6h-6Z" />
			</svg>
			<span class="[overflow-wrap:anywhere]">{NAMES[base]()}</span>
		</button>
	{/each}
</div>
