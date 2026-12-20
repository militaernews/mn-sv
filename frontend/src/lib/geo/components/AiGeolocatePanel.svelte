<script lang="ts">
	/** AI geolocation of one footage frame (image or video still).
	 *
	 * The frame is downscaled here, sent to the site server (never a provider
	 * directly), and analyzed with the account's own provider key. The answer
	 * is rendered as candidates, clues and next checks; a candidate can be
	 * dropped onto the map with one click.
	 */
	import { onMount } from 'svelte';
	import { AI_PROVIDERS, type AiProvider } from '#lib/ai/providers.js';
	import { analysisMarkdown, type GeoAnalysis, type GeoCandidate } from '#lib/ai/geolocate.js';
	import { copyText } from '#lib/tool/clipboard.js';
	import IconSparkles from '~icons/lucide/sparkles';
	import IconMapPin from '~icons/lucide/map-pin';
	import IconTriangleAlert from '~icons/lucide/triangle-alert';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import IconVideo from '~icons/lucide/video';
	import IconImage from '~icons/lucide/image';

	let {
		onLocate
	}: {
		onLocate?: (target: { lat: number; lng: number; place: string; confidence: number }) => void;
	} = $props();

	/** Longest side of the frame sent to the model: enough detail, small payload. */
	const MAX_SIDE = 1280;

	let video = $state<HTMLVideoElement | null>(null);
	let frame = $state('');
	let mediaName = $state('');
	let mediaKind = $state<'image' | 'video'>('image');
	let objectUrl = $state('');
	let duration = $state(0);
	let frameTime = $state(0);
	let hint = $state('');

	let keys = $state<{ provider: AiProvider; hint: string; model: string }[]>([]);
	let keysLoaded = $state(false);
	let provider = $state<AiProvider | ''>('');
	let modelOverride = $state('');
	let busy = $state(false);
	let error = $state('');
	let errorCode = $state('');
	let analysis = $state<GeoAnalysis | null>(null);
	let answerMeta = $state<{ provider: string; model: string; at: number } | null>(null);
	let copied = $state(false);

	const configured = $derived(keys.map((row) => row.provider));
	const available = $derived(AI_PROVIDERS.filter((row) => configured.includes(row.id)));
	const selectedMeta = $derived(available.find((row) => row.id === provider));
	const selectedKey = $derived(keys.find((row) => row.provider === provider));

	onMount(async () => {
		try {
			const response = await fetch('/api/ai/keys');
			if (response.ok) {
				const result = await response.json();
				keys = Array.isArray(result.keys) ? result.keys : [];
				provider = available[0]?.id ?? keys[0]?.provider ?? '';
			}
		} catch {
			// Not signed in or offline: the empty state explains what to do.
		} finally {
			keysLoaded = true;
		}
	});

	/** Draw the current image or video frame onto a canvas, scaled down and
	 * encoded as JPEG. Every provider accepts that, whatever the file was. */
	function capture(source: HTMLImageElement | HTMLVideoElement): string {
		const width = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
		const height = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
		if (!width || !height) return '';
		const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
		const canvas = document.createElement('canvas');
		canvas.width = Math.max(1, Math.round(width * scale));
		canvas.height = Math.max(1, Math.round(height * scale));
		const context = canvas.getContext('2d');
		if (!context) return '';
		context.drawImage(source, 0, 0, canvas.width, canvas.height);
		return canvas.toDataURL('image/jpeg', 0.86);
	}

	function clearMedia() {
		if (objectUrl) URL.revokeObjectURL(objectUrl);
		objectUrl = '';
		frame = '';
		mediaName = '';
		duration = 0;
		frameTime = 0;
		analysis = null;
		answerMeta = null;
		error = '';
		errorCode = '';
	}

	async function handleFile(event: Event) {
		const file = (event.target as HTMLInputElement).files?.[0];
		if (!file) return;
		clearMedia();
		mediaName = file.name;
		if (file.type.startsWith('video/')) {
			mediaKind = 'video';
			objectUrl = URL.createObjectURL(file);
		} else if (file.type.startsWith('image/')) {
			mediaKind = 'image';
			const image = new Image();
			image.onload = () => {
				frame = capture(image);
			};
			image.src = await fileDataUrl(file);
		} else {
			error = 'Choose an image or a video file.';
		}
	}

	function fileDataUrl(file: File): Promise<string> {
		return new Promise((resolve, reject) => {
			const reader = new FileReader();
			reader.onload = () => resolve(String(reader.result ?? ''));
			reader.onerror = () => reject(reader.error);
			reader.readAsDataURL(file);
		});
	}

	function onVideoReady() {
		if (!video) return;
		duration = Number.isFinite(video.duration) ? video.duration : 0;
		frameTime = duration ? Math.min(duration / 2, 10) : 0;
		video.currentTime = frameTime;
	}

	function seek(value: number) {
		frameTime = value;
		if (video) video.currentTime = value;
	}

	function useFrame() {
		if (!video) return;
		frame = capture(video);
		analysis = null;
		answerMeta = null;
		error = '';
	}

	function formatTime(seconds: number): string {
		const whole = Math.floor(seconds);
		return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
	}

	async function analyze() {
		if (busy || !frame) return;
		busy = true;
		error = '';
		errorCode = '';
		analysis = null;
		answerMeta = null;
		try {
			const response = await fetch('/api/ai/geolocate', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					image: frame,
					hint,
					provider: provider || undefined,
					model: modelOverride.trim() || undefined
				})
			});
			const result = await response.json().catch(() => ({}));
			if (!response.ok) {
				errorCode = String(result.error ?? 'failed');
				error = String(result.message ?? 'The analysis failed.');
				return;
			}
			analysis = result.analysis;
			answerMeta = { provider: result.provider, model: result.model, at: result.at };
		} catch {
			errorCode = 'offline';
			error = 'Could not reach the server.';
		} finally {
			busy = false;
		}
	}

	const percent = (value: number) => `${Math.round(value * 100)}%`;

	function confidenceTone(value: number): string {
		if (value >= 0.6) return 'is-high';
		if (value >= 0.3) return 'is-mid';
		return 'is-low';
	}

	function locate(candidate: GeoCandidate) {
		if (candidate.lat === null || candidate.lng === null || !onLocate) return;
		onLocate({
			lat: candidate.lat,
			lng: candidate.lng,
			place: candidate.place,
			confidence: candidate.confidence
		});
	}

	async function copyReport() {
		if (!analysis) return;
		const ok = await copyText(
			analysisMarkdown(analysis, {
				provider: answerMeta?.provider,
				model: answerMeta?.model,
				mediaName,
				at: answerMeta?.at
			})
		);
		copied = ok;
		if (ok) setTimeout(() => (copied = false), 2000);
	}
</script>

<div class="space-y-3">
	{#if !keysLoaded}
		<div class="flex justify-center p-4">
			<span class="loading loading-spinner loading-sm" aria-hidden="true"></span>
		</div>
	{:else if !available.length}
		<div
			class="rounded border border-[var(--line)] bg-[var(--bg-2)] p-3 text-xs leading-relaxed opacity-80"
		>
			<p class="font-bold">No AI provider linked yet.</p>
			<p class="mt-1">
				Add an OpenRouter, Anthropic, Google or OpenAI API key in your profile - it stays on your
				account and only your own analyses use it.
			</p>
			<a class="link link-primary mt-2 inline-block font-bold" href="/profile">Open profile →</a>
		</div>
	{:else}
		<div class="grid grid-cols-2 gap-2">
			<label class="block">
				<span class="label-text text-xs font-bold">Provider</span>
				<select class="select select-sm select-bordered w-full" bind:value={provider}>
					{#each available as row (row.id)}
						<option value={row.id}>{row.label}</option>
					{/each}
				</select>
			</label>
			<label class="block">
				<span class="label-text text-xs font-bold">Model</span>
				<input
					class="input input-sm input-bordered w-full font-mono"
					bind:value={modelOverride}
					placeholder={selectedKey?.model || selectedMeta?.defaultModel || ''}
					autocomplete="off"
					spellcheck="false"
				/>
			</label>
		</div>
	{/if}

	<div>
		<span class="label">
			<span class="label-text text-xs font-bold">Footage frame</span>
		</span>
		<input
			type="file"
			accept="image/*,video/*"
			aria-label="Footage frame"
			onchange={handleFile}
			class="file-input file-input-sm file-input-bordered w-full"
		/>
	</div>

	{#if mediaKind === 'video' && objectUrl}
		<div class="space-y-2 rounded border border-[var(--line)] bg-[var(--bg-2)] p-2">
			<!-- svelte-ignore a11y_media_has_caption -->
			<video
				bind:this={video}
				src={objectUrl}
				class="w-full rounded"
				preload="metadata"
				onloadedmetadata={onVideoReady}
			></video>
			<div class="flex items-center gap-2">
				<IconVideo class="size-4 shrink-0 opacity-60" aria-hidden="true" />
				<input
					type="range"
					min="0"
					max={duration || 0}
					step="0.1"
					value={frameTime}
					aria-label="Frame position"
					oninput={(event) => seek(Number(event.currentTarget.value))}
					class="range range-xs flex-1"
				/>
				<span class="font-mono text-[0.7rem] opacity-70"
					>{formatTime(frameTime)} / {formatTime(duration)}</span
				>
			</div>
			<button class="btn btn-primary btn-sm w-full" onclick={useFrame}>
				<IconImage class="size-4" aria-hidden="true" />
				Use this frame
			</button>
			{#if frame}
				<img src={frame} alt="Selected frame" class="w-full rounded border border-[var(--line)]" />
			{/if}
		</div>
	{:else if frame}
		<img
			src={frame}
			alt="Selected footage frame"
			class="w-full rounded border border-[var(--line)]"
		/>
	{/if}

	{#if frame}
		<label class="block">
			<span class="label-text text-xs font-bold">Known context (optional)</span>
			<textarea
				class="textarea textarea-bordered textarea-sm w-full"
				rows="2"
				bind:value={hint}
				placeholder="Event, date, claimed region, source channel…"></textarea>
		</label>

		<button
			class="btn btn-primary btn-sm w-full"
			disabled={busy || !available.length}
			onclick={analyze}
		>
			{#if busy}
				<span class="loading loading-spinner loading-xs" aria-hidden="true"></span>
				Analyzing…
			{:else}
				<IconSparkles class="size-4" aria-hidden="true" />
				Geolocate with AI
			{/if}
		</button>
	{/if}

	{#if error}
		<div class="rounded border border-[var(--line)] bg-[var(--bg-2)] p-3 text-xs" role="alert">
			<p class="flex items-start gap-1.5 font-bold text-[var(--error,#dc2626)]">
				<IconTriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
				{error}
			</p>
			{#if errorCode === 'no-key' || errorCode === 'key-rejected'}
				<a class="link link-primary mt-1 inline-block font-bold" href="/profile">Manage AI keys →</a
				>
			{/if}
		</div>
	{/if}

	{#if analysis}
		<div class="space-y-3 border-t border-[var(--line)] pt-3">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<h4 class="flex items-center gap-1.5 text-sm font-extrabold">
					<IconSparkles class="size-4 text-primary" aria-hidden="true" />
					AI geolocation
				</h4>
				<button class="btn btn-ghost btn-xs" onclick={copyReport}>
					{#if copied}
						<IconCheck class="size-3.5" aria-hidden="true" /> Copied
					{:else}
						<IconCopy class="size-3.5" aria-hidden="true" /> Copy report
					{/if}
				</button>
			</div>

			<div class="flex items-center gap-2 text-xs">
				<span class="opacity-60">Confidence</span>
				<div class="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-2)]">
					<div
						class="h-full rounded-full bg-primary"
						style="width: {Math.round(analysis.confidence * 100)}%"
					></div>
				</div>
				<span class="font-mono font-bold">{percent(analysis.confidence)}</span>
			</div>

			{#if analysis.summary}
				<p class="text-xs leading-relaxed">{analysis.summary}</p>
			{/if}

			{#if analysis.candidates.length}
				<ul class="space-y-2">
					{#each analysis.candidates as candidate, index (index)}
						<li class="rounded border border-[var(--line)] bg-[var(--bg-2)] p-2.5">
							<div class="flex items-start justify-between gap-2">
								<div class="min-w-0">
									<p class="text-xs font-extrabold">
										{candidate.place}
										{#if candidate.region || candidate.country}
											<span class="font-normal opacity-60">
												· {[candidate.region, candidate.country].filter(Boolean).join(', ')}
											</span>
										{/if}
									</p>
									<p class="font-mono text-[0.68rem] opacity-60">
										{candidate.lat !== null && candidate.lng !== null
											? `${candidate.lat.toFixed(4)}, ${candidate.lng.toFixed(4)}${candidate.radiusKm ? ` ±${candidate.radiusKm} km` : ''}`
											: 'no coordinates'}
									</p>
								</div>
								<span class="badge badge-sm {confidenceTone(candidate.confidence)}">
									{percent(candidate.confidence)}
								</span>
							</div>
							{#if candidate.evidence.length}
								<ul class="mt-1.5 list-disc space-y-0.5 pl-4 text-[0.7rem] opacity-80">
									{#each candidate.evidence as evidence (evidence)}
										<li>{evidence}</li>
									{/each}
								</ul>
							{/if}
							{#if candidate.lat !== null && candidate.lng !== null && onLocate}
								<button
									class="btn btn-outline btn-primary btn-xs mt-2"
									onclick={() => locate(candidate)}
								>
									<IconMapPin class="size-3.5" aria-hidden="true" />
									Show on map
								</button>
							{/if}
						</li>
					{/each}
				</ul>
			{/if}

			{#if analysis.clues.length}
				<div>
					<p class="text-[0.65rem] font-extrabold tracking-wider uppercase opacity-50">Clues</p>
					<ul class="mt-1 space-y-1 text-[0.72rem]">
						{#each analysis.clues as clue, index (index)}
							<li class="flex items-start gap-1.5">
								<span class="badge badge-xs badge-outline mt-0.5 shrink-0">{clue.kind}</span>
								<span class="min-w-0">{clue.detail}</span>
							</li>
						{/each}
					</ul>
				</div>
			{/if}

			{#if analysis.textFound.length}
				<div>
					<p class="text-[0.65rem] font-extrabold tracking-wider uppercase opacity-50">
						Text found
					</p>
					<div class="mt-1 flex flex-wrap gap-1">
						{#each analysis.textFound as text (text)}
							<span class="badge badge-sm badge-ghost font-mono">{text}</span>
						{/each}
					</div>
				</div>
			{/if}

			{#if analysis.timeEstimate}
				<div class="text-[0.72rem]">
					<span class="font-extrabold uppercase opacity-50">Time</span>
					<p class="mt-0.5">{analysis.timeEstimate}</p>
				</div>
			{/if}

			{#if analysis.nextSteps.length}
				<div>
					<p class="text-[0.65rem] font-extrabold tracking-wider uppercase opacity-50">
						Next checks
					</p>
					<ul class="mt-1 list-disc space-y-0.5 pl-4 text-[0.72rem]">
						{#each analysis.nextSteps as step (step)}
							<li>{step}</li>
						{/each}
					</ul>
				</div>
			{/if}

			{#if analysis.caveats.length}
				<div class="rounded bg-[var(--bg-2)] p-2 text-[0.7rem] opacity-70">
					{#each analysis.caveats as caveat (caveat)}
						<p>⚠ {caveat}</p>
					{/each}
				</div>
			{/if}

			<p class="text-[0.65rem] opacity-50">
				Machine output{answerMeta ? ` · ${answerMeta.provider} (${answerMeta.model})` : ''} - verify every
				coordinate before publishing.
			</p>
		</div>
	{/if}
</div>

<style>
	.is-high {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent);
	}
	.is-mid {
		opacity: 0.85;
	}
	.is-low {
		opacity: 0.6;
	}
</style>
