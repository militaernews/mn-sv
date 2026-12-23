<script lang="ts">
	/** Subscribers of our own channels over the last month. All lines share one scale and one day,
	 *  so a small channel that grows fast can be told from a large one that stands still. */
	import { flip } from 'svelte/animate';
	import { prefersReducedMotion } from 'svelte/motion';
	import FilterChips from '#lib/FilterChips.svelte';
	import LoadingImage from '#lib/LoadingImage.svelte';
	import Slider from '#lib/Slider.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { Channel } from '#lib/projects.js';
	import { full } from '../format.js';
	import { languageLabel } from '../languages.js';
	import type { Growth, Line } from './figures.js';
	import Panel from './Panel.svelte';

	interface Props {
		id: string;
		growth: Growth;
		channels: readonly Channel[];
	}
	let { id, growth, channels }: Props = $props();

	const locale = $derived(localeState.value);
	const byName = $derived(new Map(channels.map((channel) => [channel.username, channel])));
	const nameOf = (username: string) => {
		const language = byName.get(username)?.language;
		if (!language) return `@${username}`;
		return locale === 'de' ? language.de : languageLabel(language.en, locale);
	};
	const signed = $derived(
		new Intl.NumberFormat(locale, { signDisplay: 'exceptZero', maximumFractionDigits: 0 })
	);
	const fine = $derived(
		new Intl.NumberFormat(locale, { signDisplay: 'exceptZero', maximumFractionDigits: 1 })
	);
	const percent = $derived(
		new Intl.NumberFormat(locale, {
			style: 'percent',
			signDisplay: 'exceptZero',
			maximumFractionDigits: 1
		})
	);
	const date = $derived(
		new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' })
	);

	let order = $state<'largest' | 'fastest'>('largest');
	const lines = $derived(
		growth.lines.toSorted((a, b) =>
			order === 'largest' ? b.last - a.last : b.percent - a.percent || b.last - a.last
		)
	);
	const best = $derived(growth.lines.toSorted((a, b) => b.change - a.change)[0]);
	const says = $derived(
		growth.days.length < 2
			? null
			: best && best.change > 0
				? m.statsGrowthSays({
						name: nameOf(best.username),
						change: signed.format(best.change),
						percent: percent.format(best.percent / 100)
					})
				: m.statsGrowthNone()
	);
	const together = $derived({
		count: growth.lines.reduce((sum, line) => sum + line.last, 0),
		change: growth.lines.reduce((sum, line) => sum + line.change, 0)
	});

	/** The day all rows show; the latest without a choice. */
	let day = $state<number | null>(null);
	const latest = $derived(growth.days.length - 1);
	const at = $derived(Math.min(day ?? latest, latest));

	const span = $derived(growth.high - growth.low || 1);
	const x = (i: number) => (latest ? (i / latest) * 100 : 50);
	const y = (value: number) => 100 - ((value - growth.low) / span) * 100;
	const path = (line: Line) =>
		line.growth
			.map((value, i) => (value === null ? null : `${x(i).toFixed(2)},${y(value).toFixed(2)}`))
			.filter(Boolean)
			.join(' ');

	function point(event: PointerEvent & { currentTarget: HTMLElement }) {
		const { left, width } = event.currentTarget.getBoundingClientRect();
		day = Math.round(Math.min(1, Math.max(0, (event.clientX - left) / width)) * latest);
	}
</script>

{#snippet choices()}
	<FilterChips
		label={m.statsSortBy()}
		options={[
			{ id: 'largest', label: m.statsGrowthLargest() },
			{ id: 'fastest', label: m.statsGrowthFastest() }
		]}
		small
		bind:value={order}
	/>
	{#if latest > 0}
		<label class="scrub">
			<span>{date.format(growth.days[at] * 1000)}</span>
			<Slider
				bind:value={() => at, (next) => (day = next)}
				max={latest}
				label={m.statsGrowthDay()}
				valuetext={date.format(growth.days[at] * 1000)}
			/>
		</label>
	{/if}
{/snippet}

<Panel {id} title={m.statsAudience()} {says} {choices}>
	<ul>
		{#each lines as line (line.username)}
			{const channel = $derived(byName.get(line.username))}
			{const count = $derived(line.counts[at])}
			{const grown = $derived(line.growth[at])}
			<li animate:flip={{ duration: prefersReducedMotion.current ? 0 : 260 }}>
				<a
					href={channel?.url ?? `https://t.me/${line.username}`}
					target="_blank"
					rel="noopener noreferrer"
				>
					<LoadingImage
						src="/img/channels/{line.username}.webp"
						alt=""
						width="36"
						height="36"
						loading="lazy"
						class="size-9 shrink-0 rounded-full object-cover"
					/>
					<span class="who">
						<b class="truncate"
							>{#if channel}<span aria-hidden="true">{channel.flag}</span>{/if}
							{nameOf(line.username)}</b
						>
						<span class="truncate">@{line.username}</span>
					</span>
				</a>
				<!-- The slider above does the same for the keyboard. -->
				<div
					class="plot"
					role="presentation"
					onpointermove={point}
					onpointerdown={point}
					onpointerleave={(event) => event.pointerType === 'mouse' && (day = null)}
				>
					{#if latest > 0}
						<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
							<line x1="0" x2="100" y1={y(0)} y2={y(0)} />
							<polyline points={path(line)} />
						</svg>
						<span class="cross" style:left="{x(at)}%"></span>
						{#if grown !== null}
							<span class="spot" style:left="{x(at)}%" style:top="{y(grown)}%"></span>
						{/if}
					{/if}
				</div>
				<p class="figures">
					<strong>{count === null ? '–' : full(count, locale)}</strong>
					<span>
						{#if latest > 0}
							{grown === null ? '–' : percent.format(grown / 100)} ·
							{m.statsGrowthPerDay({
								change: (Math.abs(line.perDay) < 10 ? fine : signed).format(line.perDay)
							})}
						{:else}
							{m.nmFigureSubscribers()}
						{/if}
					</span>
				</p>
			</li>
		{/each}
	</ul>
	{#if latest > 0}
		<p class="note">
			<b
				>{m.statsGrowthTotal({
					count: full(together.count, locale),
					change: signed.format(together.change)
				})}.</b
			>
			{m.statsGrowthHow({ date: date.format(growth.days[0] * 1000) })}
		</p>
	{/if}
</Panel>

<style>
	.scrub {
		display: flex;
		min-width: min(100%, 18rem);
		flex: 0 1 24rem;
		align-items: center;
		gap: 0.9rem;
		font-size: 0.85rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		color: var(--strong);
	}
	.scrub > span {
		min-width: 3.6rem;
	}
	.scrub > :global(input) {
		min-width: 0;
		flex: 1;
	}
	ul {
		margin-top: 0.6rem;
	}
	li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		grid-template-areas: 'who figures' 'plot plot';
		align-items: center;
		gap: 0.3rem 1rem;
		border-top: 1px solid color-mix(in srgb, var(--line) 65%, transparent);
		padding: 0.55rem 0 0.7rem;
	}
	li:first-child {
		border-top: 0;
	}
	a {
		grid-area: who;
		display: flex;
		min-width: 0;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.7rem;
		border-radius: 0.6rem;
		color: var(--strong);
	}
	a:hover {
		color: var(--accent);
	}
	a:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.who {
		display: grid;
		min-width: 0;
		line-height: 1.3;
	}
	.who > span {
		font-size: 0.8rem;
		color: var(--muted);
	}
	.figures {
		grid-area: figures;
		display: grid;
		text-align: right;
		line-height: 1.3;
		font-variant-numeric: tabular-nums;
	}
	.figures strong {
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--strong);
	}
	.figures span {
		font-size: 0.8rem;
		color: var(--muted);
	}
	.plot {
		position: relative;
		grid-area: plot;
		height: 3rem;
		cursor: crosshair;
		touch-action: pan-y;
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
		stroke: var(--nm-c1);
		stroke-width: 2px;
		stroke-linecap: round;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}
	.cross {
		position: absolute;
		inset-block: -0.25rem;
		width: 1px;
		background: var(--muted);
		opacity: 0.5;
		pointer-events: none;
	}
	.spot {
		position: absolute;
		width: 0.65rem;
		height: 0.65rem;
		translate: -50% -50%;
		border: 2px solid var(--card);
		border-radius: 999px;
		background: var(--nm-c1);
		pointer-events: none;
	}
	.note {
		max-width: 48rem;
		margin-top: 0.6rem;
		font-size: 0.8rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.note b {
		color: var(--strong);
	}
	@media (width >= 48rem) {
		li {
			grid-template-columns: 14rem minmax(0, 1fr) 10.5rem;
			grid-template-areas: 'who plot figures';
			gap: 1.25rem;
		}
	}
</style>
