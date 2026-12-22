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

<form class="estimate" onsubmit={submit} aria-labelledby="research-estimate">
	<div class="flex items-baseline justify-between gap-4">
		<h2 id="research-estimate" class="text-lg font-extrabold tracking-tight text-[var(--strong)]">
			{m.researchEstimate()}
		</h2>
		<span class="shrink-0 text-xs font-semibold text-[var(--muted)] tabular-nums">
			{m.researchPosition({ n: index + 1, total: ESTIMATES.length })}
		</span>
	</div>
	<p class="mt-1 text-sm leading-relaxed text-[var(--muted)]">{m.researchEstimateNote()}</p>

	{#key question.id}
		<div class="asked">
			<label for="research-guess">{ASK[question.id]()}</label>

			<p class="amount">
				{#key answered}
					<output for="research-guess">{amount(answered ? question.value : guess)}</output>
				{/key}
			</p>

			{#if answered}
				<div class="line" aria-hidden="true">
					{#if moved}
						<span
							class="gap"
							style:left={at(Math.min(guess, question.value))}
							style:width={at(Math.abs(guess - question.value))}
							style:transform-origin={guess > question.value ? '100% 50%' : '0 50%'}
						></span>
						<span class="mark is-guess" style:left={at(guess)}></span>
					{/if}
					<span class="mark" style:left={at(question.value)}></span>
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
			<p class="ends" aria-hidden="true">
				<span>{amount(0)}</span><span>{amount(question.max)}</span>
			</p>
		</div>
	{/key}

	<div class="mt-3 flex flex-wrap items-center gap-2">
		<button type="submit" class="go">
			{answered ? m.researchEstimateNext() : m.researchEstimateShow()}
		</button>
		{#if answered && source}
			<a class="read" href={findingHref(source)}>
				{m.researchEstimateRead()}
				<IconArrowRight class="size-4" aria-hidden="true" />
			</a>
		{/if}
	</div>

	<div class="answer" role="status">
		{#if answered}
			<p class="keys">
				<span><i class="mark"></i>{m.researchEstimateMeasured()}: {amount(question.value)}</span>
				{#if moved}
					<span><i class="mark is-guess"></i>{m.researchEstimateYours()}: {amount(guess)}</span>
				{/if}
			</p>
			{#if verdict}<p class="mt-1">{verdict}</p>{/if}
		{/if}
	</div>
</form>

<style>
	.estimate {
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
		padding: 1.25rem;
	}
	label {
		display: block;
		margin-top: 0.75rem;
		/* The slider stays in place from question to question. */
		min-height: 4lh;
		font-size: 1rem;
		line-height: 1.5;
		color: var(--ink);
		text-wrap: pretty;
	}
	.amount {
		margin-top: 0.75rem;
		font-size: 2.5rem;
		font-weight: 800;
		letter-spacing: -0.02em;
		line-height: 1.1;
		color: var(--strong);
		font-variant-numeric: tabular-nums;
	}
	output {
		display: inline-block;
	}
	.line {
		position: relative;
		height: 2.75rem;
	}
	.line::before {
		content: '';
		position: absolute;
		inset: calc(50% - 1px) 0 auto;
		height: 2px;
		border-radius: 2px;
		background: color-mix(in srgb, var(--muted) 45%, var(--card));
	}
	.gap {
		position: absolute;
		top: calc(50% - 0.2rem);
		height: 0.4rem;
		background: color-mix(in srgb, var(--accent) 32%, var(--card));
	}
	.mark {
		width: 1rem;
		height: 1rem;
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 2px var(--card);
	}
	.mark.is-guess {
		border: 3px solid var(--strong);
		background: var(--card);
	}
	.line .mark {
		position: absolute;
		top: calc(50% - 0.5rem);
		margin-left: -0.5rem;
	}
	.ends {
		display: flex;
		justify-content: space-between;
		font-size: 0.75rem;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}
	.answer {
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--ink);
	}
	.keys {
		margin-top: 0.9rem;
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1.1rem;
		font-weight: 700;
		color: var(--strong);
		font-variant-numeric: tabular-nums;
	}
	.keys span {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
	}
	.keys .mark {
		width: 0.75rem;
		height: 0.75rem;
	}
	.go,
	.read {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.4rem;
		border-radius: 999px;
		padding-inline: 1.15rem;
		font-size: 0.875rem;
		font-weight: 700;
	}
	.go {
		background: var(--accent);
		color: var(--accent-ink);
		transition: transform 150ms ease;
	}
	.go:active {
		transform: scale(0.97);
	}
	.read {
		color: var(--accent);
	}
	.read:hover {
		text-decoration: underline;
	}
	@media (prefers-reduced-motion: no-preference) {
		.asked,
		.answer > p,
		output {
			animation: rise 200ms ease-out;
		}
		.gap {
			animation: stretch 250ms ease-out;
		}
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
	@keyframes stretch {
		from {
			transform: scaleX(0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.go {
			transition: none;
		}
	}
</style>
