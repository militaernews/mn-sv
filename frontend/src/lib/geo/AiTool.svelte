<script lang="ts">
	/** Asks an AI provider where a photo was taken, with the reader's own key. */
	import { onMount } from 'svelte';
	import { AI_PROVIDERS, type AiProvider } from '#lib/ai/providers.js';
	import { analysisMarkdown, type ClueKind, type GeoAnalysis } from '#lib/ai/geolocate.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { copyText } from '#lib/toast.svelte.js';
	import IconCopy from '~icons/lucide/copy';
	import IconKey from '~icons/lucide/key-round';
	import IconSparkles from '~icons/lucide/sparkles';
	import { newItem } from './board.js';
	import { formatPoint } from './coords.js';
	import { maps } from './maps.svelte.js';
	import type { LngLat } from './measure.js';
	import { photo } from './photo.svelte.js';
	import PhotoPick from './PhotoPick.svelte';
	import { stage } from './stage.svelte.js';

	/** Longest side of the picture that is sent: enough detail, quick to upload. */
	const LONGEST = 1280;
	const ERRORS: Record<string, () => string> = {
		'no-key': m.geoAiNoKey,
		'key-rejected': m.geoAiRejected,
		'provider-credit': m.geoAiCredit,
		'provider-rate-limited': m.geoAiLimit,
		'too-many-requests': m.geoAiLimit,
		'provider-unreachable': m.geoAiUnreachable,
		'unusable-answer': m.geoAiUnusable
	};
	const CLUES: Record<ClueKind, () => string> = {
		text: m.geoClueText,
		architecture: m.geoClueArchitecture,
		terrain: m.geoClueTerrain,
		vegetation: m.geoClueVegetation,
		infrastructure: m.geoClueInfrastructure,
		vehicles: m.geoClueVehicles,
		people: m.geoCluePeople,
		culture: m.geoClueCulture,
		weather: m.geoClueWeather,
		other: m.geoClueOther
	};

	let keys = $state.raw<{ provider: AiProvider; model: string }[] | null>(null);
	let provider = $state<AiProvider | ''>('');
	let model = $state('');
	let context = $state('');
	let busy = $state(false);
	let problem = $state('');
	let answer = $state.raw<{
		analysis: GeoAnalysis;
		provider: string;
		model: string;
		at: number;
	} | null>(null);

	const available = $derived(
		AI_PROVIDERS.filter(({ id }) => keys?.some((key) => key.provider === id))
	);
	const usual = $derived(
		keys?.find((key) => key.provider === provider)?.model ||
			available.find(({ id }) => id === provider)?.defaultModel ||
			''
	);

	onMount(async () => {
		try {
			const response = await fetch('/api/ai/keys');
			const list = response.ok ? (await response.json()).keys : [];
			keys = Array.isArray(list) ? list : [];
		} catch {
			keys = [];
		}
		provider = available[0]?.id ?? '';
	});

	function sent(image: HTMLImageElement): string {
		const { naturalWidth: w, naturalHeight: h } = image;
		const scale = Math.min(1, LONGEST / Math.max(w, h));
		const canvas = document.createElement('canvas');
		canvas.width = Math.max(1, Math.round(w * scale));
		canvas.height = Math.max(1, Math.round(h * scale));
		canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
		return canvas.toDataURL('image/jpeg', 0.86);
	}

	async function ask() {
		if (busy || !photo.image) return;
		busy = true;
		problem = '';
		answer = null;
		try {
			const response = await fetch('/api/ai/geolocate', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					image: sent(photo.image),
					hint: context,
					provider: provider || undefined,
					model: model.trim() || undefined
				})
			});
			const result = await response.json().catch(() => ({}));
			if (response.ok) {
				answer = result;
				// From the answer itself: the marks on the map follow a moment later.
				const places = spots.map(({ lat, lng }): LngLat => [lng, lat]);
				if (places.length) stage.showPlaces(places);
			} else problem = result.error || 'failed';
		} catch {
			problem = 'offline';
		} finally {
			busy = false;
		}
	}

	const percent = (value: number) => `${Math.round(value * 100)} %`;
	const analysis = $derived(answer?.analysis ?? null);
	const spots = $derived(
		(analysis?.candidates ?? []).flatMap((candidate) =>
			candidate.lat !== null && candidate.lng !== null
				? [{ ...candidate, lat: candidate.lat, lng: candidate.lng }]
				: []
		)
	);
	$effect(() => {
		stage.hints = spots.map(({ lat, lng, place, region, country, confidence }, i) => ({
			id: `ai${i}`,
			at: [lng, lat],
			name: place,
			lines: [
				[region, country].filter(Boolean).join(', '),
				m.geoAiSure({ percent: percent(confidence) })
			].filter(Boolean)
		}));
		return () => (stage.hints = []);
	});

	const keep = () => {
		maps.change({
			items: [
				...maps.doc.items,
				...spots.map(({ lat, lng, place, evidence }) =>
					newItem('point', [[lng, lat]], {
						...stage.look,
						symbol: 'question',
						name: place,
						note: evidence.join('\n')
					})
				)
			]
		});
	};
	const copy = () =>
		answer &&
		copyText(
			analysisMarkdown(answer.analysis, { ...answer, mediaName: photo.name }),
			m.geoAiCopied(),
			m.toastCopyFailed()
		);
</script>

{#if !keys}
	<p class="quiet" role="status">{m.geoLoading()}</p>
{:else if !available.length}
	<div class="key">
		<p>{m.geoAiNeedsKey()}</p>
		<a class="ghost" href="/profile"><IconKey aria-hidden="true" />{m.geoAiKeys()}</a>
	</div>
{:else}
	<PhotoPick />
	{#if photo.image}
		<div class="with">
			<label>
				<span>{m.geoAiProvider()}</span>
				<select class="select select-sm w-full" bind:value={provider}>
					{#each available as { id, label } (id)}<option value={id}>{label}</option>{/each}
				</select>
			</label>
			<label>
				<span>{m.geoAiModel()}</span>
				<input
					class="input input-sm w-full"
					bind:value={model}
					placeholder={usual}
					autocomplete="off"
					spellcheck="false"
				/>
			</label>
		</div>
		<label>
			<span>{m.geoAiContext()}</span>
			<textarea
				class="textarea textarea-sm w-full"
				rows="2"
				bind:value={context}
				placeholder={m.geoAiContextHint()}></textarea>
		</label>
		<button type="button" class="ghost main" aria-disabled={busy} onclick={ask}>
			{#if busy}<span class="loading loading-spinner loading-sm" aria-hidden="true"></span>
			{:else}<IconSparkles aria-hidden="true" />{/if}
			{busy ? m.geoAiBusy() : m.geoAiAsk()}
		</button>
		<p class="quiet">{m.geoAiSends()}</p>
	{/if}
	{#if problem}
		<div class="key" role="alert">
			<p>{(ERRORS[problem] ?? m.geoAiFailed)()}</p>
			{#if problem === 'no-key' || problem === 'key-rejected'}
				<a class="ghost" href="/profile"><IconKey aria-hidden="true" />{m.geoAiKeys()}</a>
			{/if}
		</div>
	{/if}
{/if}

{#if analysis}
	<div class="answer" role="status">
		{#if analysis.summary}<p>{analysis.summary}</p>{/if}
		<ol>
			{#each analysis.candidates as { place, region, country, lat, lng, radiusKm, confidence, evidence }, i (i)}
				<li>
					<div class="top">
						<strong>{place}</strong><b>{percent(confidence)}</b>
					</div>
					<div class="bar" aria-hidden="true"><i style:width="{confidence * 100}%"></i></div>
					<small>{[region, country].filter(Boolean).join(', ')}</small>
					{#if evidence.length}
						<ul>
							{#each evidence as line (line)}<li>{line}</li>{/each}
						</ul>
					{/if}
					{#if lat !== null && lng !== null}
						<button
							type="button"
							class="ghost"
							onclick={() => stage.goTo({ lat, lng }, radiusKm && radiusKm > 5 ? 11 : 16)}
						>
							{formatPoint(lat, lng, stage.format, 4)}{radiusKm
								? ` ±${radiusKm.toLocaleString(localeState.value)} km`
								: ''}
						</button>
					{/if}
				</li>
			{/each}
		</ol>
		{#if analysis.timeEstimate || analysis.textFound.length}
			<dl>
				{#if analysis.timeEstimate}
					<dt>{m.geoAiWhen()}</dt>
					<dd>{analysis.timeEstimate}</dd>
				{/if}
				{#if analysis.textFound.length}
					<dt>{m.geoAiText()}</dt>
					<dd>{analysis.textFound.join(' · ')}</dd>
				{/if}
			</dl>
		{/if}
		{#if analysis.clues.length}
			<details>
				<summary>{m.geoAiClues({ count: analysis.clues.length })}</summary>
				<ul>
					{#each analysis.clues as { kind, detail } (detail)}<li>
							<b>{CLUES[kind]()}:</b>
							{detail}
						</li>{/each}
				</ul>
			</details>
		{/if}
		{#each [[m.geoAiNext(), analysis.nextSteps], [m.geoAiCare(), analysis.caveats]] as const as [title, lines] (title)}
			{#if lines.length}
				<details>
					<summary>{title}</summary>
					<ul>
						{#each lines as line (line)}<li>{line}</li>{/each}
					</ul>
				</details>
			{/if}
		{/each}
		<div class="files">
			{#if spots.length}<button type="button" class="ghost" onclick={keep}>{m.geoLmKeep()}</button
				>{/if}
			<button type="button" class="ghost" onclick={copy}
				><IconCopy aria-hidden="true" />{m.geoAiCopy()}</button
			>
		</div>
		<p class="quiet">{m.geoAiCheck()}</p>
	</div>
{/if}

<style>
	.key {
		display: grid;
		justify-items: start;
		gap: 0.6rem;
		padding: 0.9rem 1rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		font-size: 0.86rem;
	}
	.with {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.45rem;
	}
	label {
		display: grid;
		gap: 0.25rem;
		color: var(--muted);
		font-size: 0.78rem;
	}
	.answer {
		display: grid;
		gap: 0.6rem;
		font-size: 0.86rem;
	}
	ol {
		display: grid;
		gap: 0.5rem;
	}
	ol > li {
		display: grid;
		justify-items: start;
		gap: 0.3rem;
		padding: 0.7rem 0.85rem;
		border: 1px solid var(--line);
		border-radius: 0.95rem;
	}
	.top {
		display: flex;
		width: 100%;
		justify-content: space-between;
		gap: 0.6rem;
	}
	.bar {
		width: 100%;
		height: 4px;
		overflow: hidden;
		border-radius: 999px;
		background: var(--bg-2);
	}
	.bar i {
		display: block;
		height: 100%;
		border-radius: 999px;
		background: var(--accent);
		animation: fill 500ms ease-out;
		transform-origin: 0 0;
	}
	@keyframes fill {
		from {
			transform: scaleX(0);
		}
	}
	small {
		color: var(--muted);
	}
	ul {
		padding-left: 1.1rem;
		font-size: 0.82rem;
		list-style: disc;
	}
	dt {
		color: var(--muted);
		font-size: 0.78rem;
	}
	dd + dt {
		margin-top: 0.4rem;
	}
	summary {
		min-height: 2.5rem;
		align-content: center;
		font-weight: 700;
		cursor: pointer;
	}
	.files {
		display: flex;
		flex-wrap: wrap;
		gap: 0.45rem;
	}
	@media (prefers-reduced-motion: reduce) {
		.bar i {
			animation: none;
		}
	}
</style>
