<script lang="ts">
	/** Decorative radar illustration for the error page (no external assets). */
	let { lost = false }: { lost?: boolean } = $props();
</script>

<svg viewBox="0 0 400 200" class="block h-auto w-full" aria-hidden="true">
	<rect width="400" height="200" fill="#06142a" />
	{#each [40, 72, 104, 136] as r (r)}
		<circle
			cx="200"
			cy="100"
			{r}
			fill="none"
			stroke="#2ec5ff"
			stroke-opacity="0.18"
			stroke-width="2"
		/>
	{/each}
	<line
		x1="64"
		y1="100"
		x2="336"
		y2="100"
		stroke="#2ec5ff"
		stroke-opacity="0.18"
		stroke-width="2"
	/>
	<line x1="200" y1="0" x2="200" y2="200" stroke="#2ec5ff" stroke-opacity="0.18" stroke-width="2" />
	<path d="M200 100 L200 20 A80 80 0 0 1 264 48 Z" fill="#2ec5ff" fill-opacity="0.12" />
	{#each [[120, 62, 5], [270, 74, 4], [150, 150, 3], [280, 132, 4]] as [x, y, r], index (index)}
		<circle cx={x} cy={y} {r} fill="#9be7ff" opacity="0.6" />
	{/each}
	{#if lost}
		<text
			x="200"
			y="126"
			text-anchor="middle"
			font-size="84"
			font-weight="900"
			font-family="BlackedOut, Impact, sans-serif"
			fill="#9be7ff">?</text
		>
	{:else}
		<g
			stroke="#9be7ff"
			stroke-width="7"
			stroke-linecap="round"
			fill="none"
			transform="translate(168 62)"
		>
			<path d="M10 38 L38 10 M38 38 L10 10" />
			<circle cx="24" cy="24" r="34" stroke-opacity="0.35" stroke-width="4" />
		</g>
	{/if}
</svg>
