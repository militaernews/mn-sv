<script lang="ts">
	/** Decorative radar illustration for the error page (no external assets). */
	let { lost = false }: { lost?: boolean } = $props();
</script>

<svg viewBox="0 0 400 200" class="block h-auto w-full" aria-hidden="true">
	<rect width="400" height="200" fill="var(--bg-2)" />
	{#each [40, 72, 104, 136] as r (r)}
		<circle
			cx="200"
			cy="100"
			{r}
			fill="none"
			stroke="var(--accent)"
			stroke-opacity="0.22"
			stroke-width="2"
		/>
	{/each}
	<line
		x1="64"
		y1="100"
		x2="336"
		y2="100"
		stroke="var(--accent)"
		stroke-opacity="0.22"
		stroke-width="2"
	/>
	<line
		x1="200"
		y1="0"
		x2="200"
		y2="200"
		stroke="var(--accent)"
		stroke-opacity="0.22"
		stroke-width="2"
	/>
	<path d="M200 100 L200 20 A80 80 0 0 1 264 48 Z" fill="var(--accent)" fill-opacity="0.12" />
	{#each [[120, 62, 5], [270, 74, 4], [150, 150, 3], [280, 132, 4]] as [x, y, r], index (index)}
		<circle cx={x} cy={y} {r} fill="var(--accent)" opacity="0.7" />
	{/each}
	{#if lost}
		<text
			x="200"
			y="126"
			text-anchor="middle"
			font-size="84"
			font-weight="900"
			font-family="BlackedOut, Impact, sans-serif"
			fill="var(--strong)">?</text
		>
	{:else}
		<g
			stroke="var(--strong)"
			stroke-width="7"
			stroke-linecap="round"
			fill="none"
			transform="translate(168 62)"
		>
			<path d="M10 38 L38 10 M38 38 L10 10" />
			<circle cx="24" cy="24" r="34" stroke="var(--accent)" stroke-opacity="0.4" stroke-width="4" />
		</g>
	{/if}
</svg>
