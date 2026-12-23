<script lang="ts">
	/** A score from 1 to 5 as five steps, with its word. */
	import { score, scoreColor } from '#lib/newsmix/reliability.js';

	let { value, word }: { value: number; word: string } = $props();
</script>

<p class="score">
	<span class="five" aria-hidden="true">
		{#each [1, 2, 3, 4, 5] as step (step)}
			<i style:--i={step} style:background={step <= value ? scoreColor(score(value)) : undefined}
			></i>
		{/each}
	</span>
	<b>{value}/5 · {word}</b>
</p>

<style>
	.score {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.3rem 0.8rem;
	}
	.five {
		display: flex;
		gap: 3px;
	}
	i {
		width: 1.6rem;
		height: 0.6rem;
		border-radius: 0.2rem;
		background: var(--line);
	}
	b {
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--strong);
	}
	@media (prefers-reduced-motion: no-preference) {
		i {
			animation: fill 260ms calc(var(--i) * 70ms) ease-out backwards;
		}
	}
	@keyframes fill {
		from {
			background: var(--line);
		}
	}
</style>
