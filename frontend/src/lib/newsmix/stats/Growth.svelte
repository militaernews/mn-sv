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
		<label
			class="flex min-w-[min(100%,18rem)] flex-[0_1_24rem] items-center gap-[0.9rem] text-[0.85rem] font-bold tabular-nums whitespace-nowrap text-strong [&>input]:min-w-0 [&>input]:flex-1"
		>
			<span class="min-w-[3.6rem]">{date.format(growth.days[at] * 1000)}</span>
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
	<ul class="mt-[0.6rem]">
		{#each lines as line (line.username)}
			{const channel = $derived(byName.get(line.username))}
			{const count = $derived(line.counts[at])}
			{const grown = $derived(line.growth[at])}
			<li
				animate:flip={{ duration: prefersReducedMotion.current ? 0 : 260 }}
				class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-[0.3rem] border-t border-[color-mix(in_srgb,var(--line)_65%,transparent)] pt-[0.55rem] pb-[0.7rem] first:border-t-0 md:grid-cols-[14rem_minmax(0,1fr)_10.5rem] md:gap-5"
			>
				<a
					href={channel?.url ?? `https://t.me/${line.username}`}
					target="_blank"
					rel="noopener noreferrer"
					class="col-start-1 row-start-1 flex min-h-11 min-w-0 items-center gap-[0.7rem] rounded-[0.6rem] text-strong hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
				>
					<LoadingImage
						src="/img/channels/{line.username}.webp"
						alt=""
						width="36"
						height="36"
						loading="lazy"
						class="size-9 shrink-0 rounded-full object-cover"
					/>
					<span class="grid min-w-0 leading-[1.3]">
						<b class="truncate"
							>{#if channel}<span aria-hidden="true">{channel.flag}</span>{/if}
							{nameOf(line.username)}</b
						>
						<span class="truncate text-[0.8rem] text-muted">@{line.username}</span>
					</span>
				</a>
				<!-- The slider above does the same for the keyboard. -->
				<div
					class="relative col-span-full row-start-2 h-12 cursor-crosshair touch-pan-y md:col-span-1 md:col-start-2 md:row-start-1"
					role="presentation"
					onpointermove={point}
					onpointerdown={point}
					onpointerleave={(event) => event.pointerType === 'mouse' && (day = null)}
				>
					{#if latest > 0}
						<svg
							viewBox="0 0 100 100"
							preserveAspectRatio="none"
							aria-hidden="true"
							class="block size-full overflow-visible"
						>
							<line
								class="stroke-line [vector-effect:non-scaling-stroke]"
								x1="0"
								x2="100"
								y1={y(0)}
								y2={y(0)}
							/>
							<polyline
								class="fill-none stroke-[var(--nm-c1)] stroke-2 [stroke-linecap:round] [stroke-linejoin:round] [vector-effect:non-scaling-stroke]"
								points={path(line)}
							/>
						</svg>
						<span
							class="pointer-events-none absolute -inset-y-1 w-px bg-muted opacity-50"
							style:left="{x(at)}%"
						></span>
						{#if grown !== null}
							<span
								class="pointer-events-none absolute size-[0.65rem] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-[var(--nm-c1)]"
								style:left="{x(at)}%"
								style:top="{y(grown)}%"
							></span>
						{/if}
					{/if}
				</div>
				<p
					class="col-start-2 row-start-1 grid text-right leading-[1.3] tabular-nums md:col-start-3"
				>
					<strong class="text-[1.05rem] font-extrabold text-strong"
						>{count === null ? '–' : full(count, locale)}</strong
					>
					<span class="text-[0.8rem] text-muted">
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
		<p class="mt-[0.6rem] max-w-[48rem] text-[0.8rem] leading-normal text-muted">
			<b class="text-strong"
				>{m.statsGrowthTotal({
					count: full(together.count, locale),
					change: signed.format(together.change)
				})}.</b
			>
			{m.statsGrowthHow({ date: date.format(growth.days[0] * 1000) })}
		</p>
	{/if}
</Panel>
