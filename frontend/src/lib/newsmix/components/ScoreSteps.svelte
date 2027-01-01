<script lang="ts">
	/** A score from 1 to 5 as five steps, with its word. */
	import { score, scoreColor } from '#lib/newsmix/reliability.js';

	let { value, word }: { value: number; word: string } = $props();
</script>

<p class="flex flex-wrap items-center gap-x-[0.8rem] gap-y-[0.3rem]">
	<span class="flex gap-[3px]" aria-hidden="true">
		{#each [1, 2, 3, 4, 5] as step (step)}
			<i
				class="block h-[0.6rem] w-[1.6rem] rounded-[0.2rem] bg-line motion-safe:animate-[nm-step-fill_260ms_calc(var(--i)*70ms)_ease-out_backwards]"
				style:--i={step}
				style:background={step <= value ? scoreColor(score(value)) : undefined}
			></i>
		{/each}
	</span>
	<b class="text-[1.05rem] font-extrabold text-strong">{value}/5 · {word}</b>
</p>

<style>
	@keyframes -global-nm-step-fill {
		from {
			background: var(--line);
		}
	}
</style>
