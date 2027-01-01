<script lang="ts">
	/** How far a channel can be relied on: the editors' score, what was measured next to what is
	 *  typical, and an automated rating that is marked as one. */
	import { enhance } from '$app/forms';
	import IconInfo from '~icons/lucide/info';
	import IconShield from '~icons/lucide/shield';
	import IconSparkles from '~icons/lucide/sparkles';
	import { formatDateUtc } from '#lib/date.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import type { ChannelProfile } from '#lib/newsmix/analysis.js';
	import { full } from '#lib/newsmix/format.js';
	import { RELIABILITY_SCORES, type SignalRates } from '#lib/newsmix/reliability.js';
	import { scoreWord } from '#lib/newsmix/versusFigures.js';
	import ScoreSteps from './ScoreSteps.svelte';

	interface Props {
		channelId: number;
		reliability: {
			score: number | null;
			note: string | null;
			at: string | null;
			signals: SignalRates | null;
		};
		factuality: ChannelProfile['factuality'];
		/** The middle value of all channels for each share. */
		typical: { original: number | null; corroborated: number | null; sourced: number | null };
		canRate: boolean;
		form: { reliabilitySaved?: boolean; reliabilityError?: boolean } | null;
	}
	let { channelId, reliability, factuality, typical, canRate, form }: Props = $props();

	const locale = $derived(localeState.value);
	const signals = $derived(reliability.signals);
	const shares = $derived(
		signals
			? [
					{
						id: 'original',
						label: m.nmSignalOriginal(),
						hint: m.nmSignalOriginalHint(),
						value: signals.original,
						typical: typical.original
					},
					{
						id: 'corroborated',
						label: m.nmSignalCorroborated(),
						hint: m.nmSignalCorroboratedHint(),
						value: signals.corroborated,
						typical: typical.corroborated
					},
					{
						id: 'sourced',
						label: m.nmSignalSourced(),
						hint: m.nmSignalSourcedHint(),
						value: signals.sourced,
						typical: typical.sourced
					}
				].flatMap((row) => (row.value === null ? [] : [{ ...row, value: row.value }]))
			: []
	);
	const FACTUALITY = [
		m.nmFactuality1,
		m.nmFactuality2,
		m.nmFactuality3,
		m.nmFactuality4,
		m.nmFactuality5
	];
	const day = (value: string | number) =>
		formatDateUtc(typeof value === 'number' ? value * 1000 : new Date(value));
</script>

<section
	class="min-w-0 rounded-card border border-line bg-card px-4 py-[1.1rem] md:px-6 md:py-[1.35rem] @container"
	aria-labelledby="nm-reliability"
>
	<h2 id="nm-reliability" class="text-[1.05rem] font-extrabold text-strong">{m.nmReliability()}</h2>
	<div class="mt-[0.9rem] grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-6 @min-[44rem]:grid-cols-2">
		<div>
			<h3 class="mb-2 flex items-center gap-[0.4rem] text-[0.85rem] font-bold text-muted">
				{m.nmReliabilityEditorial()}
			</h3>
			{#if reliability.score}
				<ScoreSteps value={reliability.score} word={scoreWord(reliability.score)} />
				{#if reliability.note}<p class="mt-[0.45rem] text-[0.925rem] leading-[1.5]">
						{reliability.note}
					</p>{/if}
				{#if reliability.at}
					<p class="mt-[0.3rem] text-[0.8rem] text-muted">
						{m.nmReliabilityAssessed({ date: day(reliability.at) })}
					</p>
				{/if}
			{:else}
				<p class="mt-0 text-[0.925rem] leading-[1.5]">{m.nmReliabilityNotRated()}</p>
			{/if}
			{#if factuality}
				<h3
					class="mb-2 mt-[1.4rem] flex items-center gap-[0.4rem] text-[0.85rem] font-bold text-muted"
				>
					<IconSparkles class="size-3.5" aria-hidden="true" />{m.nmFactualityTitle()}
				</h3>
				<ScoreSteps value={factuality.score} word={FACTUALITY[factuality.score - 1]()} />
				{#if factuality.note}<p class="mt-[0.45rem] text-[0.925rem] leading-[1.5]">
						{factuality.note}
					</p>{/if}
				<p class="mt-[0.3rem] text-[0.8rem] text-muted">
					{#if factuality.at}{m.nmFactualityRated({ date: day(factuality.at) })}{/if}
					{#if factuality.model}<span class="font-mono">({factuality.model})</span>{/if}
					<a class="font-bold text-accent" href="/docs/newsmix#{m.nmFactualityAnchor()}"
						>{m.nmFactualityMore()}</a
					>
				</p>
			{/if}
		</div>
		<div>
			<h3 class="mb-2 flex items-center gap-[0.4rem] text-[0.85rem] font-bold text-muted">
				{m.nmSignalsTitle()}
			</h3>
			{#if shares.length}
				<dl class="grid gap-4">
					{#each shares as row, i (row.id)}
						<div
							class="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-[0.8rem]"
							style:--i={i}
						>
							<dt class="text-[0.925rem] font-semibold text-strong">{row.label}</dt>
							<dd class="flex items-baseline gap-[0.7rem]">
								<b class="order-1 min-w-[2.9rem] text-right text-[1.1rem] tabular-nums text-strong"
									>{row.value}%</b
								>
								{#if row.typical !== null}
									<small class="text-[0.8rem] tabular-nums text-muted"
										>{m.nmStandTypical({ value: `${row.typical}%` })}</small
									>
								{/if}
							</dd>
							<dd class="col-span-full grid gap-0">
								<span class="relative mt-[0.35rem] h-2 rounded-full bg-line" aria-hidden="true">
									<i
										class="absolute inset-y-0 left-0 rounded-full bg-accent motion-safe:animate-[nm-trust-fill_600ms_calc(var(--i)*90ms)_cubic-bezier(0.2,0.9,0.25,1)_backwards]"
										style:width="{row.value}%"
									></i>
									{#if row.typical !== null}<em
											class="absolute -top-[0.2rem] h-[0.9rem] w-[3px] [translate:-50%_0] rounded-[2px] bg-strong shadow-[0_0_0_1.5px_var(--card)]"
											style:left="{row.typical}%"
										></em>{/if}
								</span>
								<span class="mt-[0.3rem] text-[0.8rem] text-muted">{row.hint}</span>
							</dd>
						</div>
					{/each}
				</dl>
				{#if signals && signals.corroborated !== null}
					<p class="mt-[0.3rem] text-[0.8rem] text-muted">
						{m.nmSignalsBasis({
							posts: full(signals.posts, locale),
							days: signals.windowDays,
							date: day(signals.computedAt)
						})}
					</p>
				{/if}
			{:else}
				<p class="mt-0 text-[0.925rem] leading-[1.5]">{m.nmSignalsNone()}</p>
			{/if}
		</div>
	</div>
	<a
		class="mt-[0.6rem] inline-flex min-h-[2.75rem] items-center gap-[0.4rem] text-[0.875rem] font-bold text-accent"
		href="/docs/newsmix#{m.nmEngHowAnchor()}"
	>
		<IconInfo class="size-4" aria-hidden="true" />{m.nmEngHow()}
	</a>
	{#if canRate}
		<form
			class="mt-[0.4rem] flex flex-wrap items-end gap-[0.8rem] border-t border-line pt-4"
			method="POST"
			action="?/reliability"
			use:enhance
		>
			<input type="hidden" name="channelId" value={channelId} />
			<fieldset class="flex basis-full flex-wrap gap-[0.4rem]">
				<legend
					class="mb-[0.4rem] flex items-center gap-[0.4rem] text-[0.875rem] font-bold text-strong"
				>
					<IconShield class="size-4" aria-hidden="true" />{m.nmReliabilitySet()}
				</legend>
				<label
					class="relative inline-flex min-h-[2.75rem] cursor-pointer items-center rounded-full border border-line px-[0.9rem] text-[0.85rem] font-semibold hover:border-accent has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-strong has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
				>
					<input
						class="absolute inset-0 cursor-pointer opacity-0"
						type="radio"
						name="score"
						value=""
						defaultChecked={!reliability.score}
					/>
					<span>{m.nmReliabilityUnrated()}</span>
				</label>
				{#each RELIABILITY_SCORES as value (value)}
					<label
						class="relative inline-flex min-h-[2.75rem] cursor-pointer items-center rounded-full border border-line px-[0.9rem] text-[0.85rem] font-semibold hover:border-accent has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-strong has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
					>
						<input
							class="absolute inset-0 cursor-pointer opacity-0"
							type="radio"
							name="score"
							{value}
							defaultChecked={reliability.score === value}
						/>
						<span>{value} · {scoreWord(value)}</span>
					</label>
				{/each}
			</fieldset>
			<label class="grid min-w-[min(16rem,100%)] flex-1 gap-[0.3rem] text-[0.85rem]">
				<span>{m.nmReliabilityReason()}</span>
				<input
					class="min-h-[2.75rem] rounded-[0.7rem] border border-line bg-page-2 px-[0.8rem] text-base text-ink"
					name="note"
					maxlength="280"
					defaultValue={reliability.note ?? ''}
				/>
			</label>
			<button
				class="btn btn-primary h-auto min-h-11 flex-none rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
				>{m.nmSave()}</button
			>
			{#if form?.reliabilitySaved}
				<p role="status" class="mt-[0.3rem] text-[0.8rem] text-muted">{m.nmReliabilitySaved()}</p>
			{:else if form?.reliabilityError}
				<p role="alert" class="mt-[0.3rem] text-[0.8rem] text-error">{m.nmReliabilityFailed()}</p>
			{/if}
		</form>
	{/if}
</section>

<style>
	@keyframes -global-nm-trust-fill {
		from {
			width: 0;
		}
	}
</style>
