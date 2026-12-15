<script lang="ts">
	/** Three small client-side helpers: timestamp, coordinates and URL cleaning. */
	import IconClock from '~icons/lucide/clock';
	import IconMapPin from '~icons/lucide/map-pin';
	import IconRuler from '~icons/lucide/ruler';
	import IconSwap from '~icons/lucide/arrow-left-right';
	import IconLink from '~icons/lucide/link';
	import IconTimer from '~icons/lucide/timer';
	import IconEye from '~icons/lucide/eye';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import SeoHead from '#lib/SeoHead.svelte';
	import ToolLogo from '#lib/ToolLogo.svelte';
	import {
		bearingDeg as bearingBetween,
		compassPoint,
		distanceKm,
		parseLatLon,
		toDms
	} from '#lib/coords.js';
	import { m } from '#lib/paraglide/messages.js';
	import { checkName, type Script } from '#lib/homoglyphs.js';
	import { reveal } from '#lib/reveal.js';
	import { localeState } from '#lib/locale.svelte.js';

	let copiedKey = $state('');

	async function copy(value: string, key: string) {
		try {
			await navigator.clipboard.writeText(value);
			copiedKey = key;
			setTimeout(() => {
				if (copiedKey === key) copiedKey = '';
			}, 1600);
		} catch {}
	}

	// ── Timestamp ────────────────────────────────────────────────────────────
	let epoch = $state(String(Math.floor(Date.now() / 1000)));
	const parsed = $derived.by(() => {
		const raw = epoch.trim();
		if (!raw) return null;
		const n = Number(raw);
		if (!Number.isFinite(n)) return null;
		// Seconds since 1970 are ~1e9 today, milliseconds ~1e12; 1e11 splits them
		// (year 5138 in seconds, 1973 in milliseconds).
		const date = new Date(Math.abs(n) >= 1e11 ? n : n * 1000);
		const year = date.getUTCFullYear();
		return Number.isNaN(date.getTime()) || year < 1 || year > 9999 ? null : date;
	});
	const timeRows = $derived.by(() => {
		const date = parsed;
		if (!date) return [];
		const iso = date.toISOString();
		return [
			{ key: 'utc', label: m.convUtc(), value: iso.slice(0, 19).replace('T', ' ') + ' UTC' },
			{ key: 'local', label: m.convLocal(), value: date.toLocaleString(localeState.value) },
			{ key: 'iso', label: m.convIso(), value: iso }
		];
	});

	// ── Coordinates ──────────────────────────────────────────────────────────
	let coordInput = $state('52.5200, 13.4050');

	const coords = $derived(parseLatLon(coordInput));
	const coordRows = $derived.by(() => {
		const c = coords;
		if (!c) return [];
		return [
			{ key: 'dec', label: m.convDecimal(), value: `${c.lat.toFixed(5)}, ${c.lon.toFixed(5)}` },
			{ key: 'dms', label: m.convDms(), value: `${toDms(c.lat, 'lat')} ${toDms(c.lon, 'lon')}` }
		];
	});
	const mapLinks = $derived.by(() => {
		const c = coords;
		if (!c) return [];
		const lat = c.lat.toFixed(5);
		const lon = c.lon.toFixed(5);
		return [
			{
				key: 'osm',
				label: m.convOpenOsm(),
				href: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`
			},
			{
				key: 'google',
				label: m.convOpenGoogle(),
				href: `https://www.google.com/maps?q=${lat},${lon}`
			}
		];
	});

	// ── Distance and bearing ────────────────────────────────────────────────
	let fromInput = $state('52.5200, 13.4050');
	let toInput = $state('48.8566, 2.3522');
	const from = $derived(parseLatLon(fromInput));
	const to = $derived(parseLatLon(toInput));

	const distance = $derived(from && to ? distanceKm(from, to) : null);
	const bearing = $derived(from && to ? bearingBetween(from, to) : null);

	const distanceRows = $derived.by(() => {
		const km = distance;
		const brg = bearing;
		if (km === null || brg === null) return [];
		return [
			{ key: 'km', label: m.convKm(), value: `${km.toFixed(1)} km` },
			{ key: 'nm', label: m.convNm(), value: `${(km / 1.852).toFixed(1)} nm` },
			{ key: 'mi', label: m.convMi(), value: `${(km / 1.609344).toFixed(1)} mi` },
			{ key: 'brg', label: m.convBearing(), value: `${brg.toFixed(0)}° ${compassPoint(brg)}` }
		];
	});

	// ── Duration ────────────────────────────────────────────────────────────
	let durationInput = $state('5400');

	/** Seconds from a bare number or a span like "1h 30m 10s" (d, h, m, s or words). */
	function parseDuration(text: string): number | null {
		const raw = text.trim();
		if (!raw) return null;
		if (/^\d+([.,]\d+)?$/.test(raw)) return Math.round(Number(raw.replace(',', '.')));
		const units: Record<string, number> = { d: 86_400, h: 3_600, m: 60, s: 1 };
		let total = 0;
		let matched = false;
		for (const match of raw.matchAll(
			/(\d+(?:[.,]\d+)?)\s*(d|h|m|s|days?|hours?|min(?:utes?)?|sec(?:onds?)?)/gi
		)) {
			matched = true;
			total += Number(match[1].replace(',', '.')) * (units[match[2][0].toLowerCase()] ?? 1);
		}
		return matched ? Math.round(total) : null;
	}

	const durationSeconds = $derived(parseDuration(durationInput));
	const durationRows = $derived.by(() => {
		const seconds = durationSeconds;
		if (seconds == null) return [];
		const hours = Math.floor(seconds / 3600);
		const minutes = Math.floor((seconds % 3600) / 60);
		const rest = seconds % 60;
		const clock = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
		const days = Math.floor(hours / 24);
		const spareHours = hours % 24;
		const long =
			[
				days ? `${days} d` : '',
				spareHours ? `${spareHours} h` : '',
				minutes ? `${minutes} min` : '',
				rest ? `${rest} s` : ''
			]
				.filter(Boolean)
				.join(' ') || '0 s';
		return [
			{ key: 'clock', label: m.convClock(), value: clock },
			{ key: 'long', label: m.convLongForm(), value: long }
		];
	});

	// ── Link cleaning ────────────────────────────────────────────────────────
	const TRACKING =
		/^(utm_|fbclid$|gclid$|dclid$|msclkid$|igshid$|mc_cid$|mc_eid$|_ga$|yclid$|twclid$|si$)/i;
	let urlInput = $state('');
	const cleaned = $derived.by(() => {
		const raw = urlInput.trim();
		if (!raw) return null;
		try {
			const url = new URL(raw);
			for (const key of [...url.searchParams.keys()]) {
				if (TRACKING.test(key)) url.searchParams.delete(key);
			}
			return url.toString();
		} catch {
			return null;
		}
	});

	// ── Name spoof check ─────────────────────────────────────────────────────
	let spoofName = $state('');
	const spoof = $derived(checkName(spoofName));
	const scriptLabel = (script: Script) =>
		({
			latin: m.convScriptLatin(),
			cyrillic: m.convScriptCyrillic(),
			greek: m.convScriptGreek(),
			other: m.convScriptOther()
		})[script];
</script>

{#key localeState.value}
	<SeoHead title={m.convTitle()} description={m.convLead()} path="/socmed/converters" />

	<main class="mx-auto w-full max-w-6xl min-w-0 px-4 pt-10 pb-16 sm:px-6">
		<header class="max-w-2xl">
			<a
				href="/socmed"
				class="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--accent)] hover:underline"
			>
				← {m.socmedTitle()}
			</a>
			<div class="mt-4"><ToolLogo id="socmed" /></div>
			<h1 class="mt-4 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
				{m.convTitle()}
			</h1>
			<p class="mt-3 text-base leading-relaxed text-[var(--muted)]">{m.convLead()}</p>
		</header>

		<div class="mt-8 grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
			<!-- Timestamp -->
			<section
				class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6"
				use:reveal={{ y: 16, delay: 0 }}
				aria-labelledby="conv-time"
			>
				<h2
					id="conv-time"
					class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]"
				>
					<IconClock class="size-5 text-[var(--accent)]" aria-hidden="true" />
					{m.convTimeTitle()}
				</h2>
				<p class="mt-1 text-sm text-[var(--muted)]">{m.convTimeText()}</p>
				<div class="mt-4 flex flex-wrap gap-2">
					<input
						bind:value={epoch}
						inputmode="numeric"
						class="min-w-0 flex-1 rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2.5 font-mono text-sm text-[var(--strong)] transition-colors outline-none focus:border-[var(--accent)]"
						aria-label={m.convTimeTitle()}
					/>
					<button
						type="button"
						class="min-h-11 rounded-xl border border-[var(--line)] bg-[var(--card)] px-4 py-2.5 text-sm font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
						onclick={() => (epoch = String(Math.floor(Date.now() / 1000)))}
					>
						{m.convNow()}
					</button>
				</div>
				{#if timeRows.length}
					<dl class="mt-4 grid grid-cols-1 gap-2">
						{#each timeRows as row (row.key)}
							<div class="flex items-center gap-2 rounded-xl bg-[var(--bg-2)]/60 px-3 py-2">
								<dt
									class="w-20 shrink-0 text-xs font-bold tracking-wide text-[var(--muted)] uppercase"
								>
									{row.label}
								</dt>
								<dd class="min-w-0 flex-1 truncate font-mono text-sm text-[var(--strong)]">
									{row.value}
								</dd>
								<button
									type="button"
									class="grid size-8 shrink-0 place-items-center rounded-lg text-[var(--muted)] transition hover:bg-[var(--card)] hover:text-[var(--accent)]"
									aria-label="{m.convCopy()}: {row.label}"
									onclick={() => copy(row.value, `time-${row.key}`)}
								>
									{#if copiedKey === `time-${row.key}`}
										<IconCheck class="size-4" aria-hidden="true" />
									{:else}
										<IconCopy class="size-4" aria-hidden="true" />
									{/if}
								</button>
							</div>
						{/each}
					</dl>
				{:else}
					<p class="mt-4 text-sm font-semibold text-[var(--muted)]">{m.convInvalid()}</p>
				{/if}
			</section>

			<!-- Coordinates -->
			<section
				class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6"
				use:reveal={{ y: 16, delay: 40 }}
				aria-labelledby="conv-coords"
			>
				<h2
					id="conv-coords"
					class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]"
				>
					<IconMapPin class="size-5 text-[var(--accent)]" aria-hidden="true" />
					{m.convCoordTitle()}
				</h2>
				<p class="mt-1 text-sm text-[var(--muted)]">{m.convCoordText()}</p>
				<input
					bind:value={coordInput}
					placeholder={m.convCoordHint()}
					class="mt-4 w-full rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2.5 font-mono text-sm text-[var(--strong)] transition-colors outline-none placeholder:font-sans placeholder:text-[var(--muted)] focus:border-[var(--accent)]"
					aria-label={m.convCoordTitle()}
				/>
				{#if coordRows.length}
					<dl class="mt-4 grid grid-cols-1 gap-2">
						{#each coordRows as row (row.key)}
							<div class="flex items-center gap-2 rounded-xl bg-[var(--bg-2)]/60 px-3 py-2">
								<dt
									class="w-20 shrink-0 text-xs font-bold tracking-wide text-[var(--muted)] uppercase"
								>
									{row.label}
								</dt>
								<dd class="min-w-0 flex-1 truncate font-mono text-sm text-[var(--strong)]">
									{row.value}
								</dd>
								<button
									type="button"
									class="grid size-8 shrink-0 place-items-center rounded-lg text-[var(--muted)] transition hover:bg-[var(--card)] hover:text-[var(--accent)]"
									aria-label="{m.convCopy()}: {row.label}"
									onclick={() => copy(row.value, `coord-${row.key}`)}
								>
									{#if copiedKey === `coord-${row.key}`}
										<IconCheck class="size-4" aria-hidden="true" />
									{:else}
										<IconCopy class="size-4" aria-hidden="true" />
									{/if}
								</button>
							</div>
						{/each}
					</dl>
					<div class="mt-3 flex flex-wrap gap-2">
						{#each mapLinks as link (link.key)}
							<a
								href={link.href}
								target="_blank"
								rel="noopener"
								class="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--line)] px-3 py-1.5 text-xs font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
							>
								{link.label}
							</a>
						{/each}
					</div>
				{:else}
					<p class="mt-4 text-sm font-semibold text-[var(--muted)]">{m.convInvalid()}</p>
				{/if}
			</section>

			<!-- Distance and bearing -->
			<section
				class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6"
				use:reveal={{ y: 16, delay: 80 }}
				aria-labelledby="conv-dist"
			>
				<h2
					id="conv-dist"
					class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]"
				>
					<IconRuler class="size-5 text-[var(--accent)]" aria-hidden="true" />
					{m.convDistTitle()}
				</h2>
				<p class="mt-1 text-sm text-[var(--muted)]">{m.convDistText()}</p>
				<div class="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
					<label class="grid gap-1 text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
						{m.convFrom()}
						<input
							bind:value={fromInput}
							placeholder={m.convCoordHint()}
							class="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2.5 font-mono text-sm font-normal tracking-normal text-[var(--strong)] normal-case transition-colors outline-none placeholder:font-sans placeholder:text-[var(--muted)] focus:border-[var(--accent)]"
						/>
					</label>
					<label class="grid gap-1 text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
						{m.convTo()}
						<input
							bind:value={toInput}
							placeholder={m.convCoordHint()}
							class="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2.5 font-mono text-sm font-normal tracking-normal text-[var(--strong)] normal-case transition-colors outline-none placeholder:font-sans placeholder:text-[var(--muted)] focus:border-[var(--accent)]"
						/>
					</label>
				</div>
				<button
					type="button"
					class="swap-btn mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--line)] px-3 text-xs font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
					onclick={() => {
						const swap = fromInput;
						fromInput = toInput;
						toInput = swap;
					}}
				>
					<IconSwap class="size-3.5" aria-hidden="true" />
					{m.convSwap()}
				</button>
				{#if distanceRows.length}
					<div class="mt-4 flex items-center gap-4">
						<svg class="size-11 shrink-0" viewBox="0 0 36 36" aria-hidden="true">
							<circle class="cmp-track" cx="18" cy="18" r="16" />
							<g class="cmp-needle" style={`transform: rotate(${bearing ?? 0}deg)`}>
								<path class="cmp-arrow" d="M18 4 L22.5 21 L18 17.5 L13.5 21 Z" />
							</g>
						</svg>
						<dl class="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
							{#each distanceRows as row (row.key)}
								<div class="flex items-center gap-2 rounded-xl bg-[var(--bg-2)]/60 px-3 py-2">
									<dt
										class="w-24 shrink-0 text-xs font-bold tracking-wide text-[var(--muted)] uppercase"
									>
										{row.label}
									</dt>
									<dd class="min-w-0 flex-1 truncate font-mono text-sm text-[var(--strong)]">
										{row.value}
									</dd>
								</div>
							{/each}
						</dl>
					</div>
				{:else}
					<p class="mt-4 text-sm font-semibold text-[var(--muted)]">{m.convInvalid()}</p>
				{/if}
			</section>

			<!-- Duration -->
			<section
				class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6"
				use:reveal={{ y: 16, delay: 120 }}
				aria-labelledby="conv-duration"
			>
				<h2
					id="conv-duration"
					class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]"
				>
					<IconTimer class="size-5 text-[var(--accent)]" aria-hidden="true" />
					{m.convDurationTitle()}
				</h2>
				<p class="mt-1 text-sm text-[var(--muted)]">{m.convDurationText()}</p>
				<input
					bind:value={durationInput}
					placeholder={m.convDurationHint()}
					class="mt-4 w-full rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2.5 font-mono text-sm text-[var(--strong)] transition-colors outline-none placeholder:font-sans placeholder:text-[var(--muted)] focus:border-[var(--accent)]"
					aria-label={m.convDurationTitle()}
				/>
				{#if durationRows.length}
					<dl class="mt-4 grid grid-cols-1 gap-2">
						{#each durationRows as row (row.key)}
							<div class="flex items-center gap-2 rounded-xl bg-[var(--bg-2)]/60 px-3 py-2">
								<dt
									class="w-20 shrink-0 text-xs font-bold tracking-wide text-[var(--muted)] uppercase"
								>
									{row.label}
								</dt>
								<dd class="min-w-0 flex-1 truncate font-mono text-sm text-[var(--strong)]">
									{row.value}
								</dd>
								<button
									type="button"
									class="grid size-8 shrink-0 place-items-center rounded-lg text-[var(--muted)] transition hover:bg-[var(--card)] hover:text-[var(--accent)]"
									aria-label="{m.convCopy()}: {row.label}"
									onclick={() => copy(row.value, `dur-${row.key}`)}
								>
									{#if copiedKey === `dur-${row.key}`}
										<IconCheck class="size-4" aria-hidden="true" />
									{:else}
										<IconCopy class="size-4" aria-hidden="true" />
									{/if}
								</button>
							</div>
						{/each}
					</dl>
				{:else}
					<p class="mt-4 text-sm font-semibold text-[var(--muted)]">{m.convInvalid()}</p>
				{/if}
			</section>

			<!-- Link cleaning -->
			<section
				class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6"
				use:reveal={{ y: 16, delay: 160 }}
				aria-labelledby="conv-url"
			>
				<h2
					id="conv-url"
					class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]"
				>
					<IconLink class="size-5 text-[var(--accent)]" aria-hidden="true" />
					{m.convUrlTitle()}
				</h2>
				<p class="mt-1 text-sm text-[var(--muted)]">{m.convUrlText()}</p>
				<input
					bind:value={urlInput}
					placeholder={m.convUrlHint()}
					inputmode="url"
					class="mt-4 w-full rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2.5 font-mono text-sm text-[var(--strong)] transition-colors outline-none placeholder:text-[var(--muted)] focus:border-[var(--accent)]"
					aria-label={m.convUrlTitle()}
				/>
				{#if cleaned}
					<div class="mt-4 flex items-center gap-2 rounded-xl bg-[var(--bg-2)]/60 px-3 py-2">
						<dt class="w-20 shrink-0 text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
							{m.convCleaned()}
						</dt>
						<dd class="min-w-0 flex-1 truncate font-mono text-sm text-[var(--strong)]">
							{cleaned}
						</dd>
						<button
							type="button"
							class="grid size-8 shrink-0 place-items-center rounded-lg text-[var(--muted)] transition hover:bg-[var(--card)] hover:text-[var(--accent)]"
							aria-label="{m.convCopy()}: {m.convCleaned()}"
							onclick={() => copy(cleaned ?? '', 'url')}
						>
							{#if copiedKey === 'url'}
								<IconCheck class="size-4" aria-hidden="true" />
							{:else}
								<IconCopy class="size-4" aria-hidden="true" />
							{/if}
						</button>
					</div>
				{:else if urlInput.trim()}
					<p class="mt-4 text-sm font-semibold text-[var(--muted)]">{m.convInvalid()}</p>
				{/if}
			</section>

			<!-- Name spoof check -->
			<section
				class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6"
				use:reveal={{ y: 16, delay: 160 }}
				aria-labelledby="conv-spoof"
			>
				<h2
					id="conv-spoof"
					class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]"
				>
					<IconEye class="size-5 text-[var(--accent)]" aria-hidden="true" />
					{m.convSpoofTitle()}
				</h2>
				<p class="mt-1 text-sm text-[var(--muted)]">{m.convSpoofText()}</p>
				<input
					bind:value={spoofName}
					class="mt-4 w-full rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2.5 font-mono text-sm text-[var(--strong)] transition-colors outline-none placeholder:text-[var(--muted)] focus:border-[var(--accent)]"
					placeholder={m.convSpoofPlaceholder()}
					aria-label={m.convSpoofPlaceholder()}
				/>
				{#if spoofName.trim()}
					<dl class="mt-4 grid grid-cols-1 gap-2">
						<div class="flex items-center gap-2 rounded-xl bg-[var(--bg-2)]/60 px-3 py-2">
							<dt
								class="w-20 shrink-0 text-xs font-bold tracking-wide text-[var(--muted)] uppercase"
							>
								{m.convSpoofSkeleton()}
							</dt>
							<dd class="min-w-0 flex-1 truncate font-mono text-sm text-[var(--strong)]">
								{spoof.skeleton}
							</dd>
						</div>
						<div class="flex items-center gap-2 rounded-xl bg-[var(--bg-2)]/60 px-3 py-2">
							<dt
								class="w-20 shrink-0 text-xs font-bold tracking-wide text-[var(--muted)] uppercase"
							>
								{m.convSpoofScripts()}
							</dt>
							<dd class="min-w-0 flex-1 text-sm text-[var(--strong)]">
								{spoof.scripts.map(scriptLabel).join(' · ') || '–'}
							</dd>
						</div>
					</dl>
					{#if spoof.mixed}
						<p
							class="mt-2 rounded-xl border border-[var(--line)] px-3 py-2 text-sm font-semibold text-[var(--strong)]"
						>
							⚠ {m.convSpoofMixed()}
						</p>
					{/if}
					{#if spoof.invisible.length}
						<p
							class="mt-2 rounded-xl border border-[var(--line)] px-3 py-2 text-sm font-semibold text-[var(--strong)]"
						>
							⚠ {m.convSpoofInvisible({ chars: spoof.invisible.join(', ') })}
						</p>
					{/if}
					{#if !spoof.mixed && !spoof.invisible.length}
						<p class="mt-2 text-sm text-[var(--muted)]">{m.convSpoofClean()}</p>
					{/if}
				{/if}
			</section>
		</div>
	</main>
{/key}

<style>
	.swap-btn :global(svg) {
		transition: transform 260ms cubic-bezier(0.2, 1.4, 0.3, 1);
	}
	.swap-btn:active :global(svg) {
		transform: rotate(180deg);
	}
	.cmp-track {
		fill: none;
		stroke: var(--line);
		stroke-width: 1.5;
	}
	.cmp-arrow {
		fill: var(--accent);
	}
	.cmp-needle {
		transform-box: view-box;
		transform-origin: 18px 18px;
		transition: transform 420ms cubic-bezier(0.2, 1.4, 0.3, 1);
	}
	@media (prefers-reduced-motion: reduce) {
		.cmp-needle {
			transition: none;
		}
	}
</style>
