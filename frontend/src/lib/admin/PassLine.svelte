<script lang="ts">
	/** When somebody had a pass, as a line in time. The list below it has every date. */
	import { formatDate } from '#lib/date.js';
	import { m } from '#lib/paraglide/messages.js';
	import { passLine, type ActivePass, type Pass } from './passes.js';
	import { roleLabel } from './roles.js';

	let { passes, active, now }: { passes: readonly Pass[]; active: ActivePass | null; now: number } =
		$props();

	const line = $derived(passLine(passes, active, now));
	const percent = (share: number) => `${share * 100}%`;
</script>

{#if line}
	<div aria-hidden="true">
		<div class="relative h-7 rounded-lg bg-page-2">
			{#each line.spans as span (span.from)}
				<span
					class={[
						'absolute inset-y-0 [container-type:inline-size] overflow-hidden rounded-[0.4rem] px-[0.4rem] text-[0.6875rem] leading-7 font-bold whitespace-nowrap shadow-[0_0_0_1px_var(--card)]',
						span.plan === 'max'
							? 'bg-accent text-accent-ink'
							: 'bg-[color-mix(in_oklab,var(--accent)_34%,var(--card))] text-strong',
						span.until <= now && 'opacity-60'
					]}
					style:left={percent(span.left)}
					style:width={percent(span.width)}
					title="{roleLabel(span.plan)}: {formatDate(span.from)} – {formatDate(span.until)}"
				>
					<span class="@max-[1.5rem]:hidden">{roleLabel(span.plan)}</span>
				</span>
			{/each}
			<span
				class="absolute inset-y-[-0.25rem] -ml-px w-0.5 rounded-[1px] bg-strong shadow-[0_0_0_1px_var(--card)]"
				style:left={percent(line.now)}
			></span>
		</div>
		<div class="relative mt-[0.4rem] flex justify-between text-[0.6875rem] text-muted">
			<span>{formatDate(line.start)}</span>
			<!-- Close to an end it would cover the date there; the mark says enough. -->
			{#if line.now > 0.25 && line.now < 0.75}
				<span class="absolute -translate-x-1/2 font-bold text-strong" style:left={percent(line.now)}
					>{m.intelTalkingToday()}</span
				>
			{/if}
			<span>{line.end > now ? formatDate(line.end) : m.intelTalkingToday()}</span>
		</div>
	</div>
{/if}
