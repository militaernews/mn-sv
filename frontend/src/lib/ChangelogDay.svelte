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
	{#each highlightWords(value, query) as seg, i (i)}{#if seg.hit}<mark class="hl">{seg.text}</mark
			>{:else}{seg.text}{/if}{/each}
{/snippet}

<article
	id="release-{day.date}"
	class={['day', fresh && 'is-fresh', landed && 'is-landed']}
	aria-labelledby="day-{day.date}"
>
	<div class="when">
		<div class="date">
			<h3 id="day-{day.date}"><time datetime={day.date}>{date}</time></h3>
			{#if fresh || ago}
				<p>
					{#if fresh}<span class="mark">{m.changelogFreshMark()}</span>{/if}
					{#if ago}<span>{ago}</span>{/if}
				</p>
			{/if}
		</div>
		<button
			type="button"
			class="copy"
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
		class="log"
		{open}
		ontoggle={(event) => {
			if (event.currentTarget.open !== open) onopen(event.currentTarget.open);
		}}
	>
		<summary>
			<IconChevronDown class="turn size-5" aria-hidden="true" />
			<span class="sum">
				<span class="kinds">
					{#if counts.added}
						<span class="kind is-added">
							<IconPlus class="size-3.5" aria-hidden="true" />
							{m.homeUpdateNew({ count: counts.added })}
						</span>
					{/if}
					{#if counts.fixed}
						<span class="kind is-fixed">
							<IconWrench class="size-3.5" aria-hidden="true" />
							{m.homeUpdateFixed({ count: counts.fixed })}
						</span>
					{/if}
				</span>
				<span class="areas">
					{#each groups as { scope, changes } (scope)}
						<span>{CHANGE_AREAS[scope].label()} <b>{changes.length}</b></span>
					{/each}
				</span>
				{#if !open}
					<span class="teaser" lang="en">{day.changes[0]?.text}</span>
				{/if}
			</span>
		</summary>
		<div class="body">
			{#each groups as { scope, changes } (scope)}
				{const area = $derived(CHANGE_AREAS[scope])}
				<section id="{day.date}-{scope}" class="area">
					<h4>
						<img src={area.image} alt="" width="22" height="22" loading="lazy" />
						{#if area.href}
							<a href={area.href}>
								{area.label()}
								<IconArrowRight class="size-3.5" aria-hidden="true" />
							</a>
						{:else}
							{area.label()}
						{/if}
					</h4>
					<ul lang="en">
						{#each changes as change, i (i)}
							{const kind = $derived(
								change.kind === 'added' ? m.changelogAdded() : m.changelogFixed()
							)}
							<li>
								<span class={['sign', `is-${change.kind}`]} title={kind}>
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
				<button type="button" class="whole" onclick={onwhole}>
					{m.changelogWholeDay({ count: rest })}
				</button>
			{/if}
		</div>
	</details>
</article>

<style>
	.day {
		position: relative;
		display: grid;
		gap: 0.5rem 1.5rem;
		scroll-margin-top: var(--log-offset);
	}
	.when {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.date {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.1rem 0.75rem;
	}
	h3 {
		font-size: 1.0625rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		letter-spacing: -0.01em;
		white-space: nowrap;
		color: var(--strong);
	}
	.date p {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.5rem;
		font-size: 0.8125rem;
		color: var(--muted);
	}
	.mark {
		border-radius: 999px;
		background: var(--accent);
		padding: 0.05rem 0.55rem;
		font-size: 0.75rem;
		font-weight: 700;
		white-space: nowrap;
		color: var(--accent-ink);
	}
	.copy {
		display: grid;
		flex: none;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		margin-right: -0.5rem;
		border-radius: 999px;
		color: var(--muted);
		transition:
			background-color 150ms ease,
			color 150ms ease,
			opacity 150ms ease,
			transform 150ms ease;
	}
	.copy:hover {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.copy:active {
		transform: scale(0.94);
	}

	.log {
		min-width: 0;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		transition: border-color 150ms ease;
		interpolate-size: allow-keywords;
	}
	.log:hover {
		border-color: color-mix(in srgb, var(--accent) 40%, var(--line));
	}
	.is-fresh .log {
		border-color: color-mix(in srgb, var(--accent) 55%, var(--line));
	}
	summary {
		display: flex;
		min-height: 3.25rem;
		gap: 0.6rem;
		border-radius: 1.1rem;
		padding: 0.85rem 1rem;
		list-style: none;
		cursor: pointer;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary > :global(.turn) {
		flex: none;
		margin-top: 0.05rem;
		color: var(--muted);
		rotate: -90deg;
	}
	.log[open] summary > :global(.turn) {
		rotate: 0deg;
	}
	summary:hover > :global(.turn) {
		color: var(--accent);
	}
	.sum {
		display: flex;
		min-width: 0;
		flex: 1;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.3rem 1rem;
		font-size: 0.875rem;
	}
	.kinds,
	.areas {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 0.15rem 0.85rem;
	}
	.kind {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		font-weight: 700;
		color: var(--strong);
	}
	.kind.is-added > :global(svg),
	.sign.is-added {
		color: light-dark(var(--color-success), color-mix(in oklab, var(--color-success) 55%, white));
	}
	.kind.is-fixed > :global(svg),
	.sign.is-fixed {
		color: light-dark(var(--color-warning), color-mix(in oklab, var(--color-warning) 55%, white));
	}
	.areas {
		font-size: 0.8125rem;
		color: var(--muted);
	}
	.areas b {
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--ink);
	}
	.teaser {
		display: -webkit-box;
		overflow: hidden;
		flex-basis: 100%;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		font-size: 0.9375rem;
		line-height: 1.5;
		color: var(--ink);
	}
	.log::details-content {
		overflow: clip;
		contain: layout;
	}
	.log:not([open])::details-content {
		block-size: 0;
	}

	.body {
		display: grid;
		gap: 1.25rem;
		padding: 0.35rem 1rem 1.15rem;
	}
	.area {
		display: grid;
		gap: 0.5rem 1.25rem;
		scroll-margin-top: var(--log-offset);
	}
	h4 {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.9375rem;
		font-weight: 800;
		color: var(--strong);
	}
	h4 img {
		flex: none;
		width: 1.375rem;
		height: 1.375rem;
		border-radius: 999px;
	}
	h4 a {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
	}
	h4 a::after {
		content: '';
		position: absolute;
		inset: -0.7rem -0.5rem;
	}
	h4 a:hover {
		color: var(--accent);
	}
	h4 a > :global(svg) {
		color: var(--accent);
		transition: transform 150ms ease;
	}
	h4 a:hover > :global(svg) {
		transform: translateX(3px);
	}
	ul {
		display: grid;
		gap: 0.6rem;
	}
	li {
		display: flex;
		gap: 0.6rem;
		font-size: 0.9375rem;
		line-height: 1.55;
		color: var(--ink);
		overflow-wrap: anywhere;
	}
	.sign {
		display: grid;
		flex: none;
		place-items: center;
		width: 1.375rem;
		height: 1.375rem;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 14%, transparent);
	}
	.hl {
		border-radius: 0.25rem;
		background: color-mix(in srgb, var(--accent) 22%, transparent);
		color: inherit;
	}
	.whole {
		justify-self: start;
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding-inline: 1rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	.whole:hover {
		border-color: var(--accent);
		color: var(--accent);
	}

	@media (min-width: 768px) {
		.day {
			grid-template-columns: 9rem minmax(0, 1fr);
		}
		.when {
			position: sticky;
			top: var(--log-offset);
			align-items: flex-start;
			align-self: start;
			padding-top: 0.7rem;
		}
		.date {
			flex-direction: column;
			gap: 0.2rem;
		}
		.copy {
			margin-top: -0.55rem;
		}
		.area {
			grid-template-columns: 7.5rem minmax(0, 1fr);
			align-items: start;
		}
		.body {
			padding-inline: 1.15rem;
		}
		/* A mouse finds the link by pointing at the day; touch and keyboard always see it. */
		@media (hover: hover) {
			.copy {
				opacity: 0;
			}
			.day:hover .copy,
			.copy:focus-visible {
				opacity: 1;
			}
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		summary > :global(.turn) {
			transition:
				rotate 200ms ease,
				color 150ms ease;
		}
		.log::details-content {
			transition:
				block-size 280ms cubic-bezier(0.22, 1, 0.36, 1),
				content-visibility 280ms allow-discrete;
		}
		.is-landed .log {
			animation: landed 1100ms ease-out;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.copy,
		.log,
		.whole,
		h4 a > :global(svg) {
			transition: none;
		}
		.copy:active,
		h4 a:hover > :global(svg) {
			transform: none;
		}
	}
	@keyframes landed {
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
