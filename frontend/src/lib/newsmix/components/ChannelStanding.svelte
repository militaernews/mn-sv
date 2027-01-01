<script lang="ts">
	/** Where a channel stands: pick a figure and whom to compare with, then read the whole field
	 *  and the channels right above and below. */
	import IconScale from '~icons/lucide/scale';
	import FilterChips from '#lib/FilterChips.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { compact, full } from '#lib/newsmix/format.js';
	import { languageLabel } from '#lib/newsmix/languages.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import {
		aheadShare,
		fieldScale,
		placeAt,
		SCOPES,
		type Scope,
		type StandingKey,
		type Standings
	} from '#lib/newsmix/standing.js';
	import { versusHint, versusLabel, versusValue } from '#lib/newsmix/versusFigures.js';

	interface Props {
		channel: { channelId: number; region: string | null; language: string | null };
		standings: Standings;
		/** What is shown. The page's head sets both, too. */
		figure: StandingKey;
		scope: Scope;
	}
	let { channel, standings, figure = $bindable(), scope = $bindable() }: Props = $props();

	const locale = $derived(localeState.value);
	const field = $derived(standings[scope].length ? scope : 'all');
	const list = $derived(standings[field]);
	const shown = $derived(list.find((entry) => entry.key === figure) ?? list[0]);
	const write = $derived((value: number) => versusValue(shown.key, value, locale));

	const names: Record<Scope, () => string> = {
		all: () => m.nmStandAll(),
		region: () =>
			`${regionFlag(channel.region) ?? ''} ${regionName(channel.region, locale)}`.trim(),
		language: () => languageLabel(channel.language ?? '', locale)
	};
	const scopes = $derived(
		SCOPES.filter((id) => standings[id].length).map((id) => ({
			id,
			label: names[id](),
			count: (standings[id].find((entry) => entry.key === shown.key) ?? standings[id][0]).of
		}))
	);

	const scale = $derived(fieldScale(shown));
	const last = $derived(shown.field.length - 1);
	const x = $derived((column: number) => (column / last) * 100);
	const points = $derived(
		shown.field.map((value, i) => `${x(i) * 3},${100 - scale.y(value) * 100}`)
	);
	/** The channels it leads, with the ground below them. */
	const led = $derived(points.slice(shown.at));
	const middle = $derived((Math.floor(shown.of / 2) / (shown.of - 1)) * 100);

	/** The place under the pointer or the keyboard, else the channel's own. */
	let pointed = $state<number | null>(null);
	$effect.pre(() => {
		void shown;
		pointed = null;
	});
	const at = $derived(Math.min(pointed ?? shown.at, last));

	function point(event: PointerEvent) {
		const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
		const share = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
		pointed = Math.round(share * last);
	}
	function onkeydown(event: KeyboardEvent) {
		const steps: Record<string, number> = {
			ArrowLeft: at - 1,
			ArrowRight: at + 1,
			PageUp: at - 8,
			PageDown: at + 8,
			Home: 0,
			End: last,
			Escape: shown.at
		};
		if (!(event.key in steps)) return;
		event.preventDefault();
		pointed = Math.min(last, Math.max(0, steps[event.key]));
	}

	/** How far the next one is away; only counts can be made up for. */
	const gap = $derived.by(() => {
		if (!['cited', 'citing', 'subscribers'].includes(shown.key)) return null;
		const own = shown.ladder.findIndex((rival) => rival.channelId === channel.channelId);
		const above = shown.ladder[own - 1];
		if (above) {
			const count = full(above.value - shown.value, locale);
			return m.nmStandGap({ count, name: above.name });
		}
		const below = shown.ladder.slice(own + 1).find((rival) => rival.value < shown.value);
		if (!below) return null;
		return m.nmStandLead({ count: full(shown.value - below.value, locale), name: below.name });
	});
	const most = $derived(Math.max(...shown.ladder.map((rival) => rival.value), 1e-9));
</script>

<section class="mn-panel nm-panel standing" aria-labelledby="nm-standing">
	<div class="nm-panel-head">
		<h2 id="nm-standing">{m.nmStandTitle()}</h2>
		{#if scopes.length > 1}
			<FilterChips label={m.nmStandAmong()} options={scopes} small bind:value={scope} />
		{/if}
	</div>

	<div class="board">
		<div class="figures" role="group" aria-label={m.nmFigures()}>
			{#each list as entry (entry.key)}
				<button
					type="button"
					aria-pressed={entry.key === shown.key}
					onclick={() => (figure = entry.key)}
				>
					<span class="what">{versusLabel(entry.key)}</span>
					<span class="place" aria-hidden="true">#{full(entry.place, locale)}</span>
					<strong>{versusValue(entry.key, entry.value, locale)}</strong>
					<span class="course" aria-hidden="true">
						<i style:left="{(1 - (entry.place - 1) / (entry.of - 1)) * 100}%"></i>
					</span>
					<span class="sr-only">
						{m.nmStandPlaceOf({ place: full(entry.place, locale), count: full(entry.of, locale) })}
					</span>
				</button>
			{/each}
		</div>

		<div class="race">
			<p class="readout" aria-live="off">
				<b>
					{m.nmStandPlaceOf({
						place: full(placeAt(shown, at), locale),
						count: full(shown.of, locale)
					})}
				</b>
				<strong>{write(shown.field[at])}</strong>
				<span>
					{at === shown.at
						? m.nmStandAhead({ percent: aheadShare(shown), count: full(shown.of, locale) })
						: m.nmStandTypical({ value: write(shown.typical) })}
				</span>
			</p>
			{#key `${field}-${shown.key}`}
				<div class="frame">
					<div class="scale" aria-hidden="true">
						{#each scale.ticks as tick (tick)}
							<span style:top="{(1 - scale.y(tick)) * 100}%">
								{shown.key === 'err' || shown.key === 'er' ? write(tick) : compact(tick, locale)}
							</span>
						{/each}
					</div>
					<div
						class="plot"
						role="slider"
						tabindex="0"
						aria-label="{m.nmStandTitle()}: {versusLabel(shown.key)}"
						aria-valuemin={0}
						aria-valuemax={last}
						aria-valuenow={at}
						aria-valuetext="{m.nmStandPlaceOf({
							place: full(placeAt(shown, at), locale),
							count: full(shown.of, locale)
						})}: {write(shown.field[at])}"
						onpointermove={point}
						onpointerdown={point}
						onpointerleave={(event) => event.pointerType === 'mouse' && (pointed = null)}
						onblur={() => (pointed = null)}
						{onkeydown}
					>
						<svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">
							{#each scale.ticks as tick (tick)}
								{const y = $derived(100 - scale.y(tick) * 100)}
								<line x1="0" x2="300" y1={y} y2={y} />
							{/each}
							<path class="ground" d="M{x(shown.at) * 3},100 L{led.join(' L')} L300,100 Z" />
							<polyline class="lead" points={points.slice(0, shown.at + 1).join(' ')} />
							<polyline points={led.join(' ')} />
						</svg>
						{#if Math.abs(middle - x(shown.at)) > 6}
							<span
								class="middle"
								style:left="{middle}%"
								style:top="{(1 - scale.y(shown.typical)) * 100}%"
								aria-hidden="true"
							>
								{#if Math.abs(middle - x(shown.at)) > 22}
									<small>{m.nmStandTypical({ value: write(shown.typical) })}</small>
								{/if}
							</span>
						{/if}
						{#if at !== shown.at}
							<span class="cross" style:left="{x(at)}%" aria-hidden="true"></span>
							<span
								class="spot"
								style:left="{x(at)}%"
								style:top="{(1 - scale.y(shown.field[at])) * 100}%"
								aria-hidden="true"
							></span>
						{/if}
						<span
							class="own"
							style:left="{x(shown.at)}%"
							style:top="{(1 - scale.y(shown.value)) * 100}%"
							aria-hidden="true"
						></span>
					</div>
					<p class="ends" aria-hidden="true">
						<span>#1</span><span>#{full(shown.of, locale)}</span>
					</p>
				</div>
				<ol class="ladder">
					{#if shown.leader}
						{@render rung(shown.leader, 0)}
						<li class="dots" aria-hidden="true"></li>
					{/if}
					{#each shown.ladder as rival, i (rival.channelId)}
						{@render rung(rival, i + 1)}
					{/each}
				</ol>
			{/key}
			<p class="hint">
				{#if gap}<b>{gap}</b>{/if}
				{versusHint(shown.key)}
			</p>
		</div>
	</div>
</section>

{#snippet rung(rival: (typeof shown.ladder)[number], i: number)}
	{const own = $derived(rival.channelId === channel.channelId)}
	<li class={['rung', own && 'is-own']} style:--i={i} aria-current={own || undefined}>
		<svelte:element
			this={own ? 'span' : 'a'}
			class="who"
			href={own ? undefined : `/newsmix/channel/${rival.channelId}`}
		>
			<span class="nth">{full(rival.place, locale)}</span>
			<span class="name">
				{#if rival.flag}<span aria-hidden="true">{rival.flag}</span>{/if}
				{rival.name}
			</span>
			<span class="amount">{write(rival.value)}</span>
			<i style:width="{(Math.min(rival.value, most) / most) * 100}%" aria-hidden="true"></i>
		</svelte:element>
		{#if !own}
			<a
				class="versus"
				href="/newsmix/compare?a={channel.channelId}&b={rival.channelId}"
				aria-label={m.nmStandCompare({ name: rival.name })}
				title={m.nmStandCompare({ name: rival.name })}
			>
				<IconScale class="size-4" aria-hidden="true" />
			</a>
		{/if}
	</li>
{/snippet}

<style>
	.standing {
		container-type: inline-size;
	}
	.board {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.1rem;
		margin-top: 0.9rem;
	}
	.figures {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(7.25rem, 45%), 1fr));
		align-content: start;
		gap: 0.45rem;
	}
	.figures button {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.1rem 0.6rem;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		padding: 0.5rem 0.7rem;
		text-align: left;
		transition:
			border-color 150ms ease,
			background-color 150ms ease;
	}
	.figures button:hover {
		border-color: var(--accent);
	}
	.figures button[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.what {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.8rem;
		color: var(--muted);
	}
	[aria-pressed='true'] .what {
		color: var(--ink);
	}
	.place {
		font-size: 0.8rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--accent);
	}
	.figures strong {
		font-size: 1.1rem;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	/* From the last place on the left to the first on the right. */
	.course {
		position: relative;
		width: 2.75rem;
		height: 0.25rem;
		border-radius: 999px;
		background: var(--line);
	}
	.course i {
		position: absolute;
		top: 50%;
		width: 0.6rem;
		height: 0.6rem;
		translate: -50% -50%;
		border: 2px solid var(--card);
		border-radius: 999px;
		background: var(--accent);
		transition: left 300ms ease;
	}

	.race {
		min-width: 0;
	}
	.readout {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.1rem 0.75rem;
		min-height: 2.9rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.readout b {
		color: var(--strong);
	}
	.readout strong {
		font-size: 1.25rem;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.readout span {
		flex-basis: 100%;
	}
	.frame {
		display: grid;
		grid-template-columns: 2.6rem minmax(0, 1fr);
		margin-top: 0.9rem;
	}
	.scale {
		position: relative;
	}
	.scale span {
		position: absolute;
		left: 0;
		transform: translateY(-50%);
		font-size: 0.72rem;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		color: var(--muted);
	}
	.plot {
		position: relative;
		height: 8.5rem;
		cursor: crosshair;
		border-radius: 0.3rem;
		touch-action: pan-y;
	}
	.plot:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 6px;
	}
	svg {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	line {
		stroke: var(--line);
		vector-effect: non-scaling-stroke;
	}
	polyline {
		fill: none;
		stroke: var(--accent);
		stroke-width: 2px;
		stroke-linejoin: round;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}
	.lead {
		stroke: var(--nm-other);
	}
	.ground {
		fill: color-mix(in oklab, var(--accent) 14%, transparent);
	}
	.plot > span {
		position: absolute;
		pointer-events: none;
	}
	.own,
	.spot,
	.middle {
		width: 0.7rem;
		height: 0.7rem;
		translate: -50% -50%;
		border: 2px solid var(--card);
		border-radius: 999px;
		background: var(--accent);
	}
	.own {
		width: 1.1rem;
		height: 1.1rem;
		border-width: 3px;
		box-shadow: 0 0 0 2px var(--accent);
	}
	.spot {
		background: var(--strong);
	}
	.middle {
		border-color: var(--muted);
		background: var(--card);
	}
	.middle small {
		position: absolute;
		bottom: 0.65rem;
		left: 0.5rem;
		font-size: 0.72rem;
		white-space: nowrap;
		color: var(--muted);
	}
	.cross {
		inset-block: 0;
		width: 1px;
		background: var(--muted);
		opacity: 0.6;
	}
	.ends {
		display: flex;
		grid-column: 2;
		justify-content: space-between;
		margin-top: 0.4rem;
		font-size: 0.72rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}

	.ladder {
		display: grid;
		gap: 0.25rem;
		margin-top: 0.9rem;
	}
	.rung {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 2.75rem;
		align-items: center;
		gap: 0.25rem;
	}
	.dots {
		width: 0.2rem;
		height: 0.85rem;
		margin-left: 1.1rem;
		background: radial-gradient(circle, var(--muted) 0.09rem, transparent 0.1rem) 0 0 / 100% 0.28rem;
	}
	.who {
		position: relative;
		display: grid;
		min-height: 2.75rem;
		grid-template-columns: 2.4rem minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.5rem;
		overflow: hidden;
		border-radius: 0.7rem;
		padding-inline: 0.5rem 0.75rem;
		font-size: 0.9rem;
		transition: background-color 150ms ease;
	}
	a.who:hover {
		background: var(--accent-soft);
	}
	.is-own .who {
		background: var(--accent-soft);
		box-shadow: inset 0 0 0 1.5px var(--accent);
		font-weight: 800;
	}
	.nth {
		text-align: right;
		font-size: 0.8rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.is-own .nth {
		color: var(--accent);
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--strong);
	}
	.amount {
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.who i {
		position: absolute;
		bottom: 0.2rem;
		left: 3.4rem;
		max-width: calc(100% - 4.15rem);
		height: 0.18rem;
		border-radius: 999px;
		background: var(--nm-other);
	}
	.is-own .who i {
		background: var(--accent);
	}
	.versus {
		display: grid;
		height: 2.75rem;
		place-items: center;
		border-radius: 999px;
		color: var(--muted);
		transition:
			background-color 150ms ease,
			color 150ms ease;
	}
	.versus:hover {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.hint {
		margin-top: 0.7rem;
		font-size: 0.85rem;
		color: var(--muted);
	}
	.hint b {
		color: var(--ink);
	}
	/* Narrow tiles give the name a line of its own, so that none is cut off. */
	@container (width < 46rem) {
		.what,
		.course {
			grid-column: 1 / -1;
			width: auto;
		}
		.what {
			overflow: visible;
			white-space: normal;
			line-height: 1.25;
		}
		.figures button {
			grid-template-rows: 1fr auto auto;
		}
		.place {
			grid-area: 2 / 2;
		}
		.figures strong {
			grid-area: 2 / 1;
		}
		.course {
			margin-top: 0.25rem;
		}
		.who {
			grid-template-columns: 1.7rem minmax(0, 1fr) auto;
			padding-inline: 0.25rem 0.6rem;
		}
		.who i {
			left: 2.45rem;
			max-width: calc(100% - 3.05rem);
		}
		.dots {
			margin-left: 0.95rem;
		}
	}
	@container (width >= 46rem) {
		.board {
			grid-template-columns: 15rem minmax(0, 1fr);
			gap: 1.75rem;
		}
		.figures {
			grid-template-columns: minmax(0, 1fr);
		}
		.plot {
			height: 10rem;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		svg {
			animation: draw 700ms ease-out;
		}
		.own {
			animation: land 420ms 380ms cubic-bezier(0.3, 1.5, 0.5, 1) backwards;
		}
		.rung {
			animation: rise 260ms calc(var(--i) * 35ms) ease-out backwards;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.course i,
		.figures button,
		.who,
		.versus {
			transition: none;
		}
	}
	@keyframes draw {
		from {
			clip-path: inset(-10px 100% -10px -10px);
		}
		to {
			clip-path: inset(-10px);
		}
	}
	@keyframes land {
		from {
			opacity: 0;
			transform: scale(0.3);
		}
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
</style>
