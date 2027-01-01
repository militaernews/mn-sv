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
	const ghost =
		'inline-flex min-h-10 cursor-pointer items-center justify-center gap-[0.45rem] rounded-[0.75rem] border border-line bg-card px-[0.8rem] text-[0.82rem] font-bold text-ink transition-[background-color,border-color,transform] duration-150 hover:border-accent hover:bg-accent-soft active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1 focus-within:outline-2 focus-within:outline-accent focus-within:outline-offset-1 disabled:cursor-default disabled:opacity-55 aria-disabled:cursor-default aria-disabled:opacity-55 [@media(pointer:coarse)]:min-h-11';
	const ghostMain =
		'inline-flex min-h-10 cursor-pointer items-center justify-center gap-[0.45rem] rounded-[0.75rem] border border-transparent bg-accent px-[0.8rem] text-[0.82rem] font-bold text-accent-ink transition-[background-color,border-color,transform] duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-1 focus-within:outline-2 focus-within:outline-accent focus-within:outline-offset-1 disabled:cursor-default disabled:opacity-55 aria-disabled:cursor-default aria-disabled:opacity-55 [@media(pointer:coarse)]:min-h-11';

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
	<p class="text-muted text-[0.8rem] leading-[1.45]" role="status">{m.geoLoading()}</p>
{:else if !available.length}
	<div
		class="grid justify-items-start gap-[0.6rem] rounded-[1rem] border border-line px-4 py-[0.9rem] text-[0.86rem]"
	>
		<p>{m.geoAiNeedsKey()}</p>
		<a class={ghost} href="/profile"><IconKey aria-hidden="true" />{m.geoAiKeys()}</a>
	</div>
{:else}
	<PhotoPick />
	{#if photo.image}
		<div class="grid grid-cols-2 gap-[0.45rem]">
			<label class="grid gap-1 text-[0.78rem] text-muted">
				<span>{m.geoAiProvider()}</span>
				<select class="select select-sm w-full" bind:value={provider}>
					{#each available as { id, label } (id)}<option value={id}>{label}</option>{/each}
				</select>
			</label>
			<label class="grid gap-1 text-[0.78rem] text-muted">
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
		<label class="grid gap-1 text-[0.78rem] text-muted">
			<span>{m.geoAiContext()}</span>
			<textarea
				class="textarea textarea-sm w-full"
				rows="2"
				bind:value={context}
				placeholder={m.geoAiContextHint()}></textarea>
		</label>
		<button type="button" class={ghostMain} aria-disabled={busy} onclick={ask}>
			{#if busy}<span class="loading loading-spinner loading-sm" aria-hidden="true"></span>
			{:else}<IconSparkles aria-hidden="true" />{/if}
			{busy ? m.geoAiBusy() : m.geoAiAsk()}
		</button>
		<p class="text-muted text-[0.8rem] leading-[1.45]">{m.geoAiSends()}</p>
	{/if}
	{#if problem}
		<div
			class="grid justify-items-start gap-[0.6rem] rounded-[1rem] border border-line px-4 py-[0.9rem] text-[0.86rem]"
			role="alert"
		>
			<p>{(ERRORS[problem] ?? m.geoAiFailed)()}</p>
			{#if problem === 'no-key' || problem === 'key-rejected'}
				<a class={ghost} href="/profile"><IconKey aria-hidden="true" />{m.geoAiKeys()}</a>
			{/if}
		</div>
	{/if}
{/if}

{#if analysis}
	<div class="grid gap-[0.6rem] text-[0.86rem]" role="status">
		{#if analysis.summary}<p>{analysis.summary}</p>{/if}
		<ol class="grid gap-2">
			{#each analysis.candidates as { place, region, country, lat, lng, radiusKm, confidence, evidence }, i (i)}
				<li
					class="grid justify-items-start gap-[0.3rem] rounded-[0.95rem] border border-line px-[0.85rem] py-[0.7rem]"
				>
					<div class="flex w-full justify-between gap-[0.6rem]">
						<strong>{place}</strong><b>{percent(confidence)}</b>
					</div>
					<div class="h-1 w-full overflow-hidden rounded-full bg-page-2" aria-hidden="true">
						<i
							class="block h-full origin-top-left rounded-full bg-accent motion-safe:animate-[geo-fill_500ms_ease-out]"
							style:width="{confidence * 100}%"
						></i>
					</div>
					<small class="text-muted">{[region, country].filter(Boolean).join(', ')}</small>
					{#if evidence.length}
						<ul class="list-disc pl-[1.1rem] text-[0.82rem]">
							{#each evidence as line (line)}<li>{line}</li>{/each}
						</ul>
					{/if}
					{#if lat !== null && lng !== null}
						<button
							type="button"
							class={ghost}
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
			<dl class="[&_dd_+_dt]:mt-[0.4rem]">
				{#if analysis.timeEstimate}
					<dt class="text-[0.78rem] text-muted">{m.geoAiWhen()}</dt>
					<dd>{analysis.timeEstimate}</dd>
				{/if}
				{#if analysis.textFound.length}
					<dt class="text-[0.78rem] text-muted">{m.geoAiText()}</dt>
					<dd>{analysis.textFound.join(' · ')}</dd>
				{/if}
			</dl>
		{/if}
		{#if analysis.clues.length}
			<details>
				<summary class="min-h-10 cursor-pointer content-center font-bold"
					>{m.geoAiClues({ count: analysis.clues.length })}</summary
				>
				<ul class="list-disc pl-[1.1rem] text-[0.82rem]">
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
					<summary class="min-h-10 cursor-pointer content-center font-bold">{title}</summary>
					<ul class="list-disc pl-[1.1rem] text-[0.82rem]">
						{#each lines as line (line)}<li>{line}</li>{/each}
					</ul>
				</details>
			{/if}
		{/each}
		<div class="flex flex-wrap gap-[0.45rem]">
			{#if spots.length}<button type="button" class={ghost} onclick={keep}>{m.geoLmKeep()}</button
				>{/if}
			<button type="button" class={ghost} onclick={copy}
				><IconCopy aria-hidden="true" />{m.geoAiCopy()}</button
			>
		</div>
		<p class="text-muted text-[0.8rem] leading-[1.45]">{m.geoAiCheck()}</p>
	</div>
{/if}

<style>
	@keyframes -global-geo-fill {
		from {
			transform: scaleX(0);
		}
	}
</style>
