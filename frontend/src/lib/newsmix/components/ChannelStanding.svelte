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

<section
	class="min-w-0 rounded-card border border-line bg-card px-4 py-[1.1rem] md:px-6 md:py-[1.35rem] @container"
	aria-labelledby="nm-standing"
>
	<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-[0.6rem]">
		<h2 id="nm-standing" class="text-[1.05rem] font-extrabold text-strong">{m.nmStandTitle()}</h2>
		{#if scopes.length > 1}
			<FilterChips label={m.nmStandAmong()} options={scopes} small bind:value={scope} />
		{/if}
	</div>

	<div
		class="mt-[0.9rem] grid grid-cols-[minmax(0,1fr)] gap-[1.1rem] @min-[46rem]:grid-cols-[15rem_minmax(0,1fr)] @min-[46rem]:gap-7"
	>
		<div
			class="grid grid-cols-[repeat(auto-fill,minmax(min(7.25rem,45%),1fr))] content-start gap-[0.45rem] @min-[46rem]:grid-cols-[minmax(0,1fr)]"
			role="group"
			aria-label={m.nmFigures()}
		>
			{#each list as entry (entry.key)}
				<button
					type="button"
					class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-[0.6rem] gap-y-[0.1rem] rounded-[0.8rem] border border-line px-[0.7rem] py-[0.5rem] text-left transition-[border-color,background-color] duration-150 ease-[ease] hover:border-accent aria-pressed:border-accent aria-pressed:bg-accent-soft motion-reduce:transition-none @max-[46rem]:grid-rows-[1fr_auto_auto]"
					aria-pressed={entry.key === shown.key}
					onclick={() => (figure = entry.key)}
				>
					<span
						class={[
							'overflow-hidden text-ellipsis whitespace-nowrap text-[0.8rem] @max-[46rem]:col-span-full @max-[46rem]:w-auto @max-[46rem]:overflow-visible @max-[46rem]:whitespace-normal @max-[46rem]:leading-[1.25]',
							entry.key === shown.key ? 'text-ink' : 'text-muted'
						]}>{versusLabel(entry.key)}</span
					>
					<span
						class="text-[0.8rem] font-bold tabular-nums text-accent @max-[46rem]:col-start-2 @max-[46rem]:row-start-2"
						aria-hidden="true">#{full(entry.place, locale)}</span
					>
					<strong
						class="text-[1.1rem] tabular-nums text-strong @max-[46rem]:col-start-1 @max-[46rem]:row-start-2"
						>{versusValue(entry.key, entry.value, locale)}</strong
					>
					<span
						class="relative h-[0.25rem] w-[2.75rem] rounded-full bg-line @max-[46rem]:col-span-full @max-[46rem]:mt-1 @max-[46rem]:w-auto"
						aria-hidden="true"
					>
						<i
							class="absolute top-1/2 h-[0.6rem] w-[0.6rem] [translate:-50%_-50%] rounded-full border-2 border-card bg-accent transition-[left] duration-300 ease-[ease] motion-reduce:transition-none"
							style:left="{(1 - (entry.place - 1) / (entry.of - 1)) * 100}%"
						></i>
					</span>
					<span class="sr-only">
						{m.nmStandPlaceOf({ place: full(entry.place, locale), count: full(entry.of, locale) })}
					</span>
				</button>
			{/each}
		</div>

		<div class="min-w-0">
			<p
				class="flex min-h-[2.9rem] flex-wrap items-baseline gap-x-3 gap-y-[0.1rem] text-[0.875rem] text-muted"
				aria-live="off"
			>
				<b class="text-strong">
					{m.nmStandPlaceOf({
						place: full(placeAt(shown, at), locale),
						count: full(shown.of, locale)
					})}
				</b>
				<strong class="text-[1.25rem] tabular-nums text-strong">{write(shown.field[at])}</strong>
				<span class="basis-full">
					{at === shown.at
						? m.nmStandAhead({ percent: aheadShare(shown), count: full(shown.of, locale) })
						: m.nmStandTypical({ value: write(shown.typical) })}
				</span>
			</p>
			{#key `${field}-${shown.key}`}
				<div class="mt-[0.9rem] grid grid-cols-[2.6rem_minmax(0,1fr)]">
					<div class="relative" aria-hidden="true">
						{#each scale.ticks as tick (tick)}
							<span
								class="absolute left-0 -translate-y-1/2 text-[0.72rem] tabular-nums whitespace-nowrap text-muted"
								style:top="{(1 - scale.y(tick)) * 100}%"
							>
								{shown.key === 'err' || shown.key === 'er' ? write(tick) : compact(tick, locale)}
							</span>
						{/each}
					</div>
					<div
						class="relative h-[8.5rem] cursor-crosshair rounded-[0.3rem] touch-pan-y focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[6px] @min-[46rem]:h-40"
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
						<svg
							class="block h-full w-full overflow-visible motion-safe:animate-[nm-standing-draw_700ms_ease-out]"
							viewBox="0 0 300 100"
							preserveAspectRatio="none"
							aria-hidden="true"
						>
							{#each scale.ticks as tick (tick)}
								{const y = $derived(100 - scale.y(tick) * 100)}
								<line
									class="[stroke:var(--line)] [vector-effect:non-scaling-stroke]"
									x1="0"
									x2="300"
									y1={y}
									y2={y}
								/>
							{/each}
							<path
								class="[fill:color-mix(in_oklab,var(--accent)_14%,transparent)]"
								d="M{x(shown.at) * 3},100 L{led.join(' L')} L300,100 Z"
							/>
							<polyline
								class="fill-none [stroke:var(--nm-other)] [stroke-width:2px] [stroke-linejoin:round] [stroke-linecap:round] [vector-effect:non-scaling-stroke]"
								points={points.slice(0, shown.at + 1).join(' ')}
							/>
							<polyline
								class="fill-none [stroke:var(--accent)] [stroke-width:2px] [stroke-linejoin:round] [stroke-linecap:round] [vector-effect:non-scaling-stroke]"
								points={led.join(' ')}
							/>
						</svg>
						{#if Math.abs(middle - x(shown.at)) > 6}
							<span
								class="pointer-events-none absolute h-[0.7rem] w-[0.7rem] [translate:-50%_-50%] rounded-full border-2 border-muted bg-card"
								style:left="{middle}%"
								style:top="{(1 - scale.y(shown.typical)) * 100}%"
								aria-hidden="true"
							>
								{#if Math.abs(middle - x(shown.at)) > 22}
									<small
										class="absolute bottom-[0.65rem] left-0.5 text-[0.72rem] whitespace-nowrap text-muted"
										>{m.nmStandTypical({ value: write(shown.typical) })}</small
									>
								{/if}
							</span>
						{/if}
						{#if at !== shown.at}
							<span
								class="pointer-events-none absolute inset-y-0 w-px bg-muted opacity-60"
								style:left="{x(at)}%"
								aria-hidden="true"
							></span>
							<span
								class="pointer-events-none absolute h-[0.7rem] w-[0.7rem] [translate:-50%_-50%] rounded-full border-2 border-card bg-strong"
								style:left="{x(at)}%"
								style:top="{(1 - scale.y(shown.field[at])) * 100}%"
								aria-hidden="true"
							></span>
						{/if}
						<span
							class="pointer-events-none absolute h-[1.1rem] w-[1.1rem] [translate:-50%_-50%] rounded-full border-[3px] border-card bg-accent shadow-[0_0_0_2px_var(--accent)] motion-safe:animate-[nm-standing-land_420ms_380ms_cubic-bezier(0.3,1.5,0.5,1)_backwards]"
							style:left="{x(shown.at)}%"
							style:top="{(1 - scale.y(shown.value)) * 100}%"
							aria-hidden="true"
						></span>
					</div>
					<p
						class="col-start-2 mt-[0.4rem] flex justify-between text-[0.72rem] tabular-nums text-muted"
						aria-hidden="true"
					>
						<span>#1</span><span>#{full(shown.of, locale)}</span>
					</p>
				</div>
				<ol class="mt-[0.9rem] grid gap-1">
					{#if shown.leader}
						{@render rung(shown.leader, 0)}
						<li
							class="ml-[1.1rem] h-[0.85rem] w-[0.2rem] [background:radial-gradient(circle,var(--muted)_0.09rem,transparent_0.1rem)_0_0/100%_0.28rem] @max-[46rem]:ml-[0.95rem]"
							aria-hidden="true"
						></li>
					{/if}
					{#each shown.ladder as rival, i (rival.channelId)}
						{@render rung(rival, i + 1)}
					{/each}
				</ol>
			{/key}
			<p class="mt-[0.7rem] text-[0.85rem] text-muted">
				{#if gap}<b class="text-ink">{gap}</b>{/if}
				{versusHint(shown.key)}
			</p>
		</div>
	</div>
</section>

{#snippet rung(rival: (typeof shown.ladder)[number], i: number)}
	{const own = $derived(rival.channelId === channel.channelId)}
	<li
		class="grid grid-cols-[minmax(0,1fr)_2.75rem] items-center gap-1 motion-safe:animate-[nm-standing-rise_260ms_calc(var(--i)*35ms)_ease-out_backwards]"
		style:--i={i}
		aria-current={own || undefined}
	>
		<svelte:element
			this={own ? 'span' : 'a'}
			class={[
				'relative grid min-h-[2.75rem] grid-cols-[2.4rem_minmax(0,1fr)_auto] items-center gap-2 overflow-hidden rounded-[0.7rem] pr-3 pl-2 text-[0.9rem] transition-colors duration-150 ease-[ease] hover:bg-accent-soft motion-reduce:transition-none @max-[46rem]:grid-cols-[1.7rem_minmax(0,1fr)_auto] @max-[46rem]:pr-[0.6rem] @max-[46rem]:pl-1',
				own && 'bg-accent-soft font-extrabold shadow-[inset_0_0_0_1.5px_var(--accent)]'
			]}
			href={own ? undefined : `/newsmix/channel/${rival.channelId}`}
		>
			<span class={['text-right text-[0.8rem] tabular-nums', own ? 'text-accent' : 'text-muted']}
				>{full(rival.place, locale)}</span
			>
			<span class="overflow-hidden text-ellipsis whitespace-nowrap text-strong">
				{#if rival.flag}<span aria-hidden="true">{rival.flag}</span>{/if}
				{rival.name}
			</span>
			<span class="tabular-nums text-strong">{write(rival.value)}</span>
			<i
				class={[
					'absolute bottom-[0.2rem] left-[3.4rem] h-[0.18rem] max-w-[calc(100%_-_4.15rem)] rounded-full @max-[46rem]:left-[2.45rem] @max-[46rem]:max-w-[calc(100%_-_3.05rem)]',
					own ? 'bg-accent' : 'bg-[var(--nm-other)]'
				]}
				style:width="{(Math.min(rival.value, most) / most) * 100}%"
				aria-hidden="true"
			></i>
		</svelte:element>
		{#if !own}
			<a
				class="grid h-[2.75rem] place-items-center rounded-full text-muted transition-colors duration-150 ease-[ease] hover:bg-accent-soft hover:text-accent motion-reduce:transition-none"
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
	@keyframes -global-nm-standing-draw {
		from {
			clip-path: inset(-10px 100% -10px -10px);
		}
		to {
			clip-path: inset(-10px);
		}
	}
	@keyframes -global-nm-standing-land {
		from {
			opacity: 0;
			transform: scale(0.3);
		}
	}
	@keyframes -global-nm-standing-rise {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
</style>
