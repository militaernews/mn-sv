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
	<div class="line" aria-hidden="true">
		<div class="track">
			{#each line.spans as span (span.from)}
				<span
					class={['span', span.plan === 'max' && 'is-max', span.until <= now && 'is-over']}
					style:left={percent(span.left)}
					style:width={percent(span.width)}
					title="{roleLabel(span.plan)}: {formatDate(span.from)} – {formatDate(span.until)}"
				>
					<span class="name">{roleLabel(span.plan)}</span>
				</span>
			{/each}
			<span class="now" style:left={percent(line.now)}></span>
		</div>
		<div class="dates">
			<span>{formatDate(line.start)}</span>
			<!-- Close to an end it would cover the date there; the mark says enough. -->
			{#if line.now > 0.25 && line.now < 0.75}
				<span class="today" style:left={percent(line.now)}>{m.intelTalkingToday()}</span>
			{/if}
			<span>{line.end > now ? formatDate(line.end) : m.intelTalkingToday()}</span>
		</div>
	</div>
{/if}

<style>
	.track {
		position: relative;
		height: 1.75rem;
		border-radius: 0.5rem;
		background: var(--bg-2);
	}
	.span {
		position: absolute;
		inset-block: 0;
		container-type: inline-size;
		overflow: hidden;
		border-radius: 0.4rem;
		/* Two plans of one kind: the higher one is the stronger step of the same colour. */
		background: color-mix(in oklab, var(--accent) 34%, var(--card));
		padding-inline: 0.4rem;
		font-size: 0.6875rem;
		line-height: 1.75rem;
		font-weight: 700;
		white-space: nowrap;
		color: var(--strong);
		box-shadow: 0 0 0 1px var(--card);
	}
	/* A few days in a long line have no room for a name. */
	@container (max-width: 1.5rem) {
		.name {
			display: none;
		}
	}
	.is-max {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.is-over {
		opacity: 0.6;
	}
	.now {
		position: absolute;
		inset-block: -0.25rem;
		width: 2px;
		margin-left: -1px;
		border-radius: 1px;
		background: var(--strong);
		box-shadow: 0 0 0 1px var(--card);
	}
	.dates {
		position: relative;
		display: flex;
		justify-content: space-between;
		margin-top: 0.4rem;
		font-size: 0.6875rem;
		color: var(--muted);
	}
	.today {
		position: absolute;
		translate: -50%;
		font-weight: 700;
		color: var(--strong);
	}
</style>
