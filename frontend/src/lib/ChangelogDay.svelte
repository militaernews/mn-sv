<script lang="ts">
	/** One day of the changelog: the date stays at the side while its changes scroll by. */
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconChevronDown from '~icons/lucide/chevron-down';
	import IconLink from '~icons/lucide/link';
	import IconPlus from '~icons/lucide/plus';
	import IconWrench from '~icons/lucide/wrench';
	import { CHANGE_AREAS } from './changelogAreas.js';
	import { byScope, tally, type LogDay } from './changelogView.js';
	import { formatDate } from './date.js';
	import { highlightWords } from './highlight.js';
	import { m } from './paraglide/messages.js';

	let {
		day,
		rest = 0,
		query = '',
		ago,
		fresh = false,
		landed = false,
		open = false,
		onopen,
		oncopy,
		onwhole
	}: {
		day: LogDay;
		/** How many changes of the day the filters hide. */
		rest?: number;
		/** Search words to mark in the texts. */
		query?: string;
		/** "yesterday", for the last few days. */
		ago?: string;
		/** Newer than the reader's last visit. */
		fresh?: boolean;
		/** The reader just jumped here. */
		landed?: boolean;
		open?: boolean;
		onopen: (open: boolean) => void;
		oncopy: () => void;
		onwhole: () => void;
	} = $props();

	const groups = $derived(byScope(day.changes));
	const counts = $derived(tally([day]));
	const date = $derived(formatDate(day.date));
</script>

{#snippet hi(value: string)}
	{#each highlightWords(value, query) as seg, i (i)}{#if seg.hit}<mark
				class="rounded-[0.3em] bg-accent/25 px-[0.12em] text-inherit">{seg.text}</mark
			>{:else}{seg.text}{/if}{/each}
{/snippet}

<article
	id="release-{day.date}"
	class="group/day relative grid gap-x-6 gap-y-2 [scroll-margin-top:var(--log-offset)] md:grid-cols-[9rem_minmax(0,1fr)]"
	aria-labelledby="day-{day.date}"
>
	<div
		class="flex items-center justify-between gap-2 md:sticky md:top-[var(--log-offset)] md:items-start md:self-start md:pt-[0.7rem]"
	>
		<div class="flex flex-wrap items-baseline gap-x-3 gap-y-[0.1rem] md:flex-col md:gap-[0.2rem]">
			<h3
				id="day-{day.date}"
				class="text-[1.0625rem] font-extrabold tabular-nums tracking-[-0.01em] whitespace-nowrap text-strong"
			>
				<time datetime={day.date}>{date}</time>
			</h3>
			{#if fresh || ago}
				<p class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.8125rem] text-muted">
					{#if fresh}<span
							class="rounded-full bg-accent px-[0.55rem] py-[0.05rem] text-xs font-bold whitespace-nowrap text-accent-ink"
							>{m.changelogFreshMark()}</span
						>{/if}
					{#if ago}<span>{ago}</span>{/if}
				</p>
			{/if}
		</div>
		<button
			type="button"
			class="-mr-2 grid size-11 flex-none place-items-center rounded-full text-muted transition-[background-color,color,opacity,scale] duration-150 hover:bg-accent-soft hover:text-accent active:scale-[0.94] motion-reduce:transition-none motion-reduce:active:scale-100 md:mt-[-0.55rem] [@media(min-width:48rem)_and_(hover:hover)]:opacity-0 md:group-hover/day:opacity-100 md:focus-visible:opacity-100"
			aria-label={m.changelogCopyDay({ date })}
			title={m.changelogCopyDay({ date })}
			onclick={oncopy}
		>
			<IconLink class="size-4" aria-hidden="true" />
		</button>
	</div>

	<!-- Not bound: a binding opens the day only after it is on the page, and the opening motion
	     would move everything below it while the page scrolls there. -->
	<details
		class={[
			'group min-w-0 rounded-[1.1rem] border border-line bg-card transition-colors duration-150 [interpolate-size:allow-keywords] hover:border-[color-mix(in_srgb,var(--accent)_40%,var(--line))] motion-reduce:transition-none [&::details-content]:overflow-clip [&::details-content]:contain-layout [&:not([open])::details-content]:[block-size:0] motion-safe:[&::details-content]:[transition:block-size_280ms_cubic-bezier(0.22,1,0.36,1),content-visibility_280ms_allow-discrete]',
			fresh &&
				'border-[color-mix(in_srgb,var(--accent)_55%,var(--line))] hover:border-[color-mix(in_srgb,var(--accent)_55%,var(--line))]',
			landed && 'motion-safe:animate-[landed_1100ms_ease-out]'
		]}
		{open}
		ontoggle={(event) => {
			if (event.currentTarget.open !== open) onopen(event.currentTarget.open);
		}}
	>
		<summary
			class="group/summary flex min-h-[3.25rem] cursor-pointer list-none gap-[0.6rem] rounded-[1.1rem] px-4 py-[0.85rem] [&::-webkit-details-marker]:hidden"
		>
			<IconChevronDown
				class="mt-[0.05rem] flex-none -rotate-90 text-muted transition-[rotate,color] duration-200 group-open:rotate-0 group-hover/summary:text-accent motion-reduce:transition-none"
				aria-hidden="true"
			/>
			<span class="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-[0.3rem] text-sm">
				<span class="inline-flex flex-wrap gap-x-[0.85rem] gap-y-[0.15rem]">
					{#if counts.added}
						<span class="inline-flex items-center gap-[0.3rem] font-bold text-strong">
							<IconPlus
								class="size-3.5 text-[light-dark(var(--color-success),color-mix(in_oklab,var(--color-success)_55%,white))]"
								aria-hidden="true"
							/>
							{m.homeUpdateNew({ count: counts.added })}
						</span>
					{/if}
					{#if counts.fixed}
						<span class="inline-flex items-center gap-[0.3rem] font-bold text-strong">
							<IconWrench
								class="size-3.5 text-[light-dark(var(--color-warning),color-mix(in_oklab,var(--color-warning)_55%,white))]"
								aria-hidden="true"
							/>
							{m.homeUpdateFixed({ count: counts.fixed })}
						</span>
					{/if}
				</span>
				<span
					class="inline-flex flex-wrap gap-x-[0.85rem] gap-y-[0.15rem] text-[0.8125rem] text-muted"
				>
					{#each groups as { scope, changes } (scope)}
						<span
							>{CHANGE_AREAS[scope].label()}
							<b class="font-bold tabular-nums text-ink">{changes.length}</b></span
						>
					{/each}
				</span>
				{#if !open}
					<span class="line-clamp-2 basis-full text-[0.9375rem] leading-[1.5] text-ink" lang="en"
						>{day.changes[0]?.text}</span
					>
				{/if}
			</span>
		</summary>
		<div class="grid gap-5 px-4 pt-[0.35rem] pb-[1.15rem] md:px-[1.15rem]">
			{#each groups as { scope, changes } (scope)}
				{const area = $derived(CHANGE_AREAS[scope])}
				<section
					id="{day.date}-{scope}"
					class="grid gap-x-5 gap-y-2 [scroll-margin-top:var(--log-offset)] md:grid-cols-[7.5rem_minmax(0,1fr)] md:items-start"
				>
					<h4 class="flex items-center gap-2 text-[0.9375rem] font-extrabold text-strong">
						<img
							src={area.image}
							alt=""
							width="22"
							height="22"
							loading="lazy"
							class="size-[1.375rem] flex-none rounded-full"
						/>
						{#if area.href}
							<a
								class="group/a relative inline-flex items-center gap-[0.3rem] after:absolute after:inset-[-0.7rem_-0.5rem] hover:text-accent"
								href={area.href}
							>
								{area.label()}
								<IconArrowRight
									class="size-3.5 text-accent transition-transform duration-150 group-hover/a:translate-x-[3px] motion-reduce:transition-none motion-reduce:group-hover/a:translate-x-0"
									aria-hidden="true"
								/>
							</a>
						{:else}
							{area.label()}
						{/if}
					</h4>
					<ul lang="en" class="grid gap-[0.6rem]">
						{#each changes as change, i (i)}
							{const kind = $derived(
								change.kind === 'added' ? m.changelogAdded() : m.changelogFixed()
							)}
							<li
								class="flex gap-[0.6rem] text-[0.9375rem] leading-[1.55] text-ink [overflow-wrap:anywhere]"
							>
								<span
									class={[
										'grid size-[1.375rem] flex-none place-items-center rounded-full bg-[color-mix(in_srgb,currentColor_14%,transparent)]',
										change.kind === 'added'
											? 'text-[light-dark(var(--color-success),color-mix(in_oklab,var(--color-success)_55%,white))]'
											: 'text-[light-dark(var(--color-warning),color-mix(in_oklab,var(--color-warning)_55%,white))]'
									]}
									title={kind}
								>
									{#if change.kind === 'added'}
										<IconPlus class="size-3.5" aria-hidden="true" />
									{:else}
										<IconWrench class="size-3.5" aria-hidden="true" />
									{/if}
									<span class="sr-only">{kind}:</span>
								</span>
								<span>{@render hi(change.text)}</span>
							</li>
						{/each}
					</ul>
				</section>
			{/each}
			{#if rest}
				<button
					type="button"
					class="justify-self-start min-h-11 rounded-full border border-line px-4 text-sm font-bold text-strong transition-colors duration-150 hover:border-accent hover:text-accent motion-reduce:transition-none"
					onclick={onwhole}
				>
					{m.changelogWholeDay({ count: rest })}
				</button>
			{/if}
		</div>
	</details>
</article>

<style>
	@keyframes -global-landed {
		from {
			border-color: var(--accent);
			box-shadow: 0 0 0 5px var(--ring);
		}
		60% {
			border-color: var(--accent);
			box-shadow: 0 0 0 5px var(--ring);
		}
	}
</style>
