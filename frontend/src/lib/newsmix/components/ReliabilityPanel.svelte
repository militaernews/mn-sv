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

<section class="mn-panel nm-panel trust" aria-labelledby="nm-reliability">
	<h2 id="nm-reliability">{m.nmReliability()}</h2>
	<div class="halves">
		<div>
			<h3>{m.nmReliabilityEditorial()}</h3>
			{#if reliability.score}
				<ScoreSteps value={reliability.score} word={scoreWord(reliability.score)} />
				{#if reliability.note}<p class="said">{reliability.note}</p>{/if}
				{#if reliability.at}
					<p class="small">{m.nmReliabilityAssessed({ date: day(reliability.at) })}</p>
				{/if}
			{:else}
				<p class="said">{m.nmReliabilityNotRated()}</p>
			{/if}
			{#if factuality}
				<h3 class="second">
					<IconSparkles class="size-3.5" aria-hidden="true" />{m.nmFactualityTitle()}
				</h3>
				<ScoreSteps value={factuality.score} word={FACTUALITY[factuality.score - 1]()} />
				{#if factuality.note}<p class="said">{factuality.note}</p>{/if}
				<p class="small">
					{#if factuality.at}{m.nmFactualityRated({ date: day(factuality.at) })}{/if}
					{#if factuality.model}<span class="font-mono">({factuality.model})</span>{/if}
					<a href="/docs/newsmix#{m.nmFactualityAnchor()}">{m.nmFactualityMore()}</a>
				</p>
			{/if}
		</div>
		<div>
			<h3>{m.nmSignalsTitle()}</h3>
			{#if shares.length}
				<dl>
					{#each shares as row, i (row.id)}
						<div style:--i={i}>
							<dt>{row.label}</dt>
							<dd>
								<b>{row.value}%</b>
								{#if row.typical !== null}
									<small>{m.nmStandTypical({ value: `${row.typical}%` })}</small>
								{/if}
							</dd>
							<dd class="told">
								<span class="bar" aria-hidden="true">
									<i style:width="{row.value}%"></i>
									{#if row.typical !== null}<em style:left="{row.typical}%"></em>{/if}
								</span>
								<span class="small">{row.hint}</span>
							</dd>
						</div>
					{/each}
				</dl>
				{#if signals && signals.corroborated !== null}
					<p class="small">
						{m.nmSignalsBasis({
							posts: full(signals.posts, locale),
							days: signals.windowDays,
							date: day(signals.computedAt)
						})}
					</p>
				{/if}
			{:else}
				<p class="said">{m.nmSignalsNone()}</p>
			{/if}
		</div>
	</div>
	<a class="how" href="/docs/newsmix#{m.nmEngHowAnchor()}">
		<IconInfo class="size-4" aria-hidden="true" />{m.nmEngHow()}
	</a>
	{#if canRate}
		<form method="POST" action="?/reliability" use:enhance>
			<input type="hidden" name="channelId" value={channelId} />
			<fieldset>
				<legend>
					<IconShield class="size-4" aria-hidden="true" />{m.nmReliabilitySet()}
				</legend>
				<label class="choice">
					<input type="radio" name="score" value="" defaultChecked={!reliability.score} />
					<span>{m.nmReliabilityUnrated()}</span>
				</label>
				{#each RELIABILITY_SCORES as value (value)}
					<label class="choice">
						<input type="radio" name="score" {value} defaultChecked={reliability.score === value} />
						<span>{value} · {scoreWord(value)}</span>
					</label>
				{/each}
			</fieldset>
			<label class="reason">
				<span>{m.nmReliabilityReason()}</span>
				<input name="note" maxlength="280" defaultValue={reliability.note ?? ''} />
			</label>
			<button class="mn-pill is-main">{m.nmSave()}</button>
			{#if form?.reliabilitySaved}
				<p role="status" class="small">{m.nmReliabilitySaved()}</p>
			{:else if form?.reliabilityError}
				<p role="alert" class="small wrong">{m.nmReliabilityFailed()}</p>
			{/if}
		</form>
	{/if}
</section>

<style>
	.trust {
		container-type: inline-size;
	}
	.halves {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.5rem 2.5rem;
		margin-top: 0.9rem;
	}
	h3 {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		margin-bottom: 0.5rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--muted);
	}
	.second {
		margin-top: 1.4rem;
	}
	.said {
		margin-top: 0.45rem;
		font-size: 0.925rem;
		line-height: 1.5;
	}
	h3 + .said {
		margin-top: 0;
	}
	.small {
		margin-top: 0.3rem;
		font-size: 0.8rem;
		color: var(--muted);
	}
	.small a {
		font-weight: 700;
		color: var(--accent);
	}
	dl {
		display: grid;
		gap: 1rem;
	}
	dl > div {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: baseline;
		gap: 0 0.8rem;
	}
	dt {
		font-size: 0.925rem;
		font-weight: 600;
		color: var(--strong);
	}
	dd {
		display: flex;
		align-items: baseline;
		gap: 0.7rem;
	}
	dd b {
		order: 1;
		min-width: 2.9rem;
		text-align: right;
		font-size: 1.1rem;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	dd small {
		font-size: 0.8rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.told {
		display: grid;
		grid-column: 1 / -1;
		gap: 0;
	}
	.bar {
		position: relative;
		height: 0.5rem;
		margin-top: 0.35rem;
		border-radius: 999px;
		background: var(--line);
	}
	.bar i {
		position: absolute;
		inset: 0 auto 0 0;
		border-radius: 999px;
		background: var(--accent);
	}
	/* What is typical: a mark across the bar. */
	.bar em {
		position: absolute;
		top: -0.2rem;
		width: 3px;
		height: 0.9rem;
		translate: -50% 0;
		border-radius: 2px;
		background: var(--strong);
		box-shadow: 0 0 0 1.5px var(--card);
	}
	.how {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.4rem;
		margin-top: 0.6rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent);
	}
	form {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 0.8rem;
		margin-top: 0.4rem;
		border-top: 1px solid var(--line);
		padding-top: 1rem;
	}
	fieldset {
		display: flex;
		flex-basis: 100%;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	legend {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		margin-bottom: 0.4rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
	}
	.choice {
		position: relative;
		display: inline-flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding-inline: 0.9rem;
		font-size: 0.85rem;
		font-weight: 600;
	}
	.choice:hover {
		border-color: var(--accent);
	}
	.choice:has(:checked) {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--strong);
	}
	.choice:has(:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.choice input {
		position: absolute;
		inset: 0;
		cursor: pointer;
		opacity: 0;
	}
	.reason {
		display: grid;
		min-width: min(16rem, 100%);
		flex: 1;
		gap: 0.3rem;
		font-size: 0.85rem;
	}
	.reason input {
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 0.7rem;
		background: var(--bg-2);
		padding-inline: 0.8rem;
		font-size: 1rem;
		color: var(--ink);
	}
	.wrong {
		color: var(--color-error);
	}
	@container (width >= 44rem) {
		.halves {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.bar i {
			animation: fill 600ms calc(var(--i) * 90ms) cubic-bezier(0.2, 0.9, 0.25, 1) backwards;
		}
	}
	@keyframes fill {
		from {
			width: 0;
		}
	}
</style>
