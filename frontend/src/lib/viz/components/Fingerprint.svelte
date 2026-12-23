<script lang="ts" module>
	/** Light and dark of a landscape with a vehicle, reduced to 8 by 8 points. */
	const PICTURE = [
		7, 7, 7, 8, 8, 8, 7, 7, 7, 7, 8, 9, 9, 8, 7, 7, 6, 7, 8, 9, 9, 8, 7, 6, 5, 5, 6, 7, 6, 6, 5, 5,
		3, 4, 4, 5, 3, 3, 4, 3, 2, 3, 1, 1, 1, 1, 3, 2, 2, 2, 0, 1, 0, 1, 2, 2, 3, 2, 2, 3, 3, 2, 2, 3
	];
	/** The points in an order that looks random but is the same every time. */
	const MIXED = PICTURE.map((_, index) => (index * 37 + 11) % 64);
</script>

<script lang="ts">
	/** 64 points: how a picture is compared, or how many of them agree with another one. */
	interface Props {
		/** So many of the 64 points agree. Without it the points show the example picture. */
		agree?: number;
		/** Lets a wave run over the points while something is compared. */
		busy?: boolean;
		/** Describes it; left out when the text beside it says the same. */
		label?: string;
	}
	let { agree, busy = false, label }: Props = $props();

	const shade = (index: number) => {
		if (agree === undefined) return PICTURE[index] / 9;
		return MIXED[index] < agree ? 1 : 0;
	};
</script>

<span
	class={['points', busy && 'busy', agree !== undefined && 'counted']}
	role={label ? 'img' : undefined}
	aria-label={label}
	aria-hidden={label ? undefined : 'true'}
>
	{#each PICTURE as _, index (index)}
		<i style:--shade={shade(index)} style:--at={(index % 8) + Math.floor(index / 8)}></i>
	{/each}
</span>

<style>
	.points {
		display: grid;
		aspect-ratio: 1;
		grid-template-columns: repeat(8, minmax(0, 1fr));
		gap: 0.2rem;
	}
	i {
		border-radius: 28%;
		background: color-mix(in srgb, var(--accent) calc(12% + var(--shade) * 88%), var(--bg-2));
		transition: background-color 250ms ease;
		transition-delay: calc(var(--at) * 12ms);
	}
	.counted i {
		background: color-mix(in srgb, var(--accent) calc(var(--shade) * 100%), var(--line));
	}
	@media (prefers-reduced-motion: no-preference) {
		.busy i {
			animation: scan 1.5s ease-in-out infinite;
			animation-delay: calc(var(--at) * 70ms);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		i {
			transition: none;
		}
	}
	@keyframes scan {
		0%,
		60%,
		100% {
			opacity: 1;
			transform: none;
		}
		30% {
			opacity: 0.35;
			transform: scale(0.72);
		}
	}
</style>
