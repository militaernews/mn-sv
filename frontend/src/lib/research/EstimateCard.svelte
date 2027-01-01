<script lang="ts">
	/** A question whose answer the papers measured: first an estimate, then the measured value,
	 *  both on one scale. There is no score; the distance between the two is the point. */
	import IconArrowRight from '~icons/lucide/arrow-right';
	import { m } from '../paraglide/messages.js';
	import { compareEstimate, ESTIMATES, type EstimateId } from './estimates.js';
	import { FINDINGS, findingHref } from './findings.js';
	import Slider from '#lib/Slider.svelte';

	let { locale }: { locale: string } = $props();

	const ASK: Record<EstimateId, () => string> = {
		reach: m.researchAskReach,
		voices: m.researchAskVoices,
		speed: m.researchAskSpeed,
		exclaim: m.researchAskExclaim,
		quotes: m.researchAskQuotes,
		search: m.researchAskSearch
	};

	let index = $state(0);
	let guess = $state(ESTIMATES[0].max / 2);
	/** Nobody estimated anything as long as the slider was not moved. */
	let moved = $state(false);
	let answered = $state(false);

	const question = $derived(ESTIMATES[index]);
	const source = $derived(
		FINDINGS.find(
			(finding) => finding.paper.slug === question.paper && finding.title === question.finding
		)
	);
	const at = (value: number) => `${(value / question.max) * 100}%`;

	const amount = (value: number) =>
		question.unit === 'percent'
			? new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(
					value / 100
				)
			: m.researchHours({
					count: new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value)
				});

	const verdict = $derived.by(() => {
		if (!moved) return '';
		const result = compareEstimate(guess, question.value);
		if (result.kind === 'close') return m.researchEstimateClose();
		if (!Number.isFinite(result.times)) return m.researchEstimateBelow();
		const times = new Intl.NumberFormat(locale, {
			minimumFractionDigits: 1,
			maximumFractionDigits: 1
		}).format(result.times);
		return result.kind === 'high'
			? m.researchEstimateHigh({ times })
			: m.researchEstimateLow({ times });
	});

	/** One button for both steps, so Enter goes on and the focus stays where it is. */
	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (!answered) {
			answered = true;
			return;
		}
		index = (index + 1) % ESTIMATES.length;
		guess = ESTIMATES[index].max / 2;
		moved = false;
		answered = false;
	}
</script>

<form
	class="rounded-[1.25rem] border border-line bg-card p-5"
	onsubmit={submit}
	aria-labelledby="research-estimate"
>
	<div class="flex items-baseline justify-between gap-4">
		<h2 id="research-estimate" class="text-lg font-extrabold tracking-tight text-strong">
			{m.researchEstimate()}
		</h2>
		<span class="shrink-0 text-xs font-semibold text-muted tabular-nums">
			{m.researchPosition({ n: index + 1, total: ESTIMATES.length })}
		</span>
	</div>
	<p class="mt-1 text-sm leading-relaxed text-muted">{m.researchEstimateNote()}</p>

	{#key question.id}
		<div class="motion-safe:animate-[rise_200ms_ease-out]">
			<label
				for="research-guess"
				class="mt-3 block min-h-[4lh] text-base leading-[1.5] text-ink text-pretty"
				>{ASK[question.id]()}</label
			>

			<p
				class="mt-3 text-[2.5rem] leading-[1.1] font-extrabold tracking-[-0.02em] text-strong tabular-nums"
			>
				{#key answered}
					<output
						for="research-guess"
						class="inline-block motion-safe:animate-[rise_200ms_ease-out]"
						>{amount(answered ? question.value : guess)}</output
					>
				{/key}
			</p>

			{#if answered}
				<div
					class="relative h-11 before:absolute before:inset-x-0 before:top-[calc(50%_-_1px)] before:h-0.5 before:rounded-[2px] before:bg-[color-mix(in_srgb,var(--muted)_45%,var(--card))] before:content-['']"
					aria-hidden="true"
				>
					{#if moved}
						<span
							class="absolute top-[calc(50%_-_0.2rem)] h-[0.4rem] bg-[color-mix(in_srgb,var(--accent)_32%,var(--card))] motion-safe:animate-[stretch_250ms_ease-out]"
							style:left={at(Math.min(guess, question.value))}
							style:width={at(Math.abs(guess - question.value))}
							style:transform-origin={guess > question.value ? '100% 50%' : '0 50%'}
						></span>
						<span
							class="absolute top-[calc(50%_-_0.5rem)] -ml-2 size-4 rounded-full border-[3px] border-solid border-strong bg-card shadow-[0_0_0_2px_var(--card)]"
							style:left={at(guess)}
						></span>
					{/if}
					<span
						class="absolute top-[calc(50%_-_0.5rem)] -ml-2 size-4 rounded-full bg-accent shadow-[0_0_0_2px_var(--card)]"
						style:left={at(question.value)}
					></span>
				</div>
			{:else}
				<Slider
					id="research-guess"
					bind:value={guess}
					max={question.max}
					oninput={() => (moved = true)}
					valuetext={amount(guess)}
				/>
			{/if}
			<p class="flex justify-between text-xs text-muted tabular-nums" aria-hidden="true">
				<span>{amount(0)}</span><span>{amount(question.max)}</span>
			</p>
		</div>
	{/key}

	<div class="mt-3 flex flex-wrap items-center gap-2">
		<button
			type="submit"
			class="inline-flex min-h-11 items-center gap-[0.4rem] rounded-full bg-accent px-[1.15rem] text-sm font-bold text-accent-ink transition-transform duration-150 active:scale-[0.97] motion-reduce:transition-none"
		>
			{answered ? m.researchEstimateNext() : m.researchEstimateShow()}
		</button>
		{#if answered && source}
			<a
				class="inline-flex min-h-11 items-center gap-[0.4rem] rounded-full px-[1.15rem] text-sm font-bold text-accent hover:underline"
				href={findingHref(source)}
			>
				{m.researchEstimateRead()}
				<IconArrowRight class="size-4" aria-hidden="true" />
			</a>
		{/if}
	</div>

	<div class="text-sm leading-[1.5] text-ink" role="status">
		{#if answered}
			<p
				class="mt-[0.9rem] flex flex-wrap gap-x-[1.1rem] gap-y-1 font-bold text-strong tabular-nums motion-safe:animate-[rise_200ms_ease-out]"
			>
				<span class="inline-flex items-center gap-[0.45rem]"
					><i class="size-3 rounded-full bg-accent shadow-[0_0_0_2px_var(--card)]"
					></i>{m.researchEstimateMeasured()}: {amount(question.value)}</span
				>
				{#if moved}
					<span class="inline-flex items-center gap-[0.45rem]"
						><i
							class="size-3 rounded-full border-[3px] border-solid border-strong bg-card shadow-[0_0_0_2px_var(--card)]"
						></i>{m.researchEstimateYours()}: {amount(guess)}</span
					>
				{/if}
			</p>
			{#if verdict}<p class="mt-1 motion-safe:animate-[rise_200ms_ease-out]">{verdict}</p>{/if}
		{/if}
	</div>
</form>

<style>
	@keyframes -global-rise {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
	@keyframes -global-stretch {
		from {
			transform: scaleX(0);
		}
	}
</style>
