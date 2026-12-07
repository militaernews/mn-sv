<script lang="ts">
	/** Three small client-side helpers: timestamp, coordinates and URL cleaning. */
	import IconClock from '~icons/lucide/clock';
	import IconMapPin from '~icons/lucide/map-pin';
	import IconRuler from '~icons/lucide/ruler';
	import IconLink from '~icons/lucide/link';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { m } from '#lib/paraglide/messages.js';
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
		// Seconds since 1970 are ~1e9 today, milliseconds ~1e12.
		const date = new Date(Math.abs(n) >= 1e12 ? n : n * 1000);
		return Number.isNaN(date.getTime()) ? null : date;
	});
	const timeRows = $derived.by(() => {
		const date = parsed;
		if (!date) return [];
		const iso = date.toISOString();
		return [
			{ key: 'utc', label: m.convUtc(), value: iso.slice(0, 19).replace('T', ' ') + ' UTC' },
			{ key: 'local', label: m.convLocal(), value: date.toLocaleString() },
			{ key: 'iso', label: m.convIso(), value: iso }
		];
	});

	// ── Coordinates ──────────────────────────────────────────────────────────
	let coordInput = $state('52.5200, 13.4050');

	function parseLatLon(text: string): { lat: number; lon: number } | null {
		const valid = (lat: number, lon: number) => Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
		const raw = text.trim();
		if (!raw) return null;
		// Decimal pair, with an optional comma as decimal separator.
		if (!/[NSEWnsew]/.test(raw)) {
			const pair = raw.match(/(-?\d+(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d+(?:[.,]\d+)?)/);
			if (!pair) return null;
			const lat = Number(pair[1].replace(',', '.'));
			const lon = Number(pair[2].replace(',', '.'));
			return valid(lat, lon) ? { lat, lon } : null;
		}
		// Degrees/minutes/seconds, each part optionally followed by a hemisphere.
		const part =
			/(\d+(?:[.,]\d+)?)\s*[°d]?\s*(?:(\d+(?:[.,]\d+)?)\s*['′m]?\s*)?(?:(\d+(?:[.,]\d+)?)\s*["″s]?\s*)?([NSEWnsew])/g;
		const found: number[] = [];
		let match: RegExpExecArray | null;
		while ((match = part.exec(raw)) && found.length < 2) {
			const deg = Number(match[1].replace(',', '.'));
			const min = Number((match[2] ?? '0').replace(',', '.'));
			const sec = Number((match[3] ?? '0').replace(',', '.'));
			let value = deg + min / 60 + sec / 3600;
			if (/[SW]/i.test(match[4])) value = -value;
			found.push(value);
		}
		return found.length === 2 && valid(found[0], found[1])
			? { lat: found[0], lon: found[1] }
			: null;
	}

	const coords = $derived(parseLatLon(coordInput));
	const dms = (value: number, axis: 'lat' | 'lon') => {
		const hemi = axis === 'lat' ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W';
		const abs = Math.abs(value);
		const deg = Math.floor(abs);
		const minFloat = (abs - deg) * 60;
		const min = Math.floor(minFloat);
		const sec = ((minFloat - min) * 60).toFixed(1);
		return `${deg}° ${min}′ ${sec}″ ${hemi}`;
	};
	const coordRows = $derived.by(() => {
		const c = coords;
		if (!c) return [];
		return [
			{ key: 'dec', label: m.convDecimal(), value: `${c.lat.toFixed(5)}, ${c.lon.toFixed(5)}` },
			{ key: 'dms', label: m.convDms(), value: `${dms(c.lat, 'lat')} ${dms(c.lon, 'lon')}` }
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

	const EARTH_KM = 6371.0088;
	const rad = (deg: number) => (deg * Math.PI) / 180;
	const distanceKm = $derived.by(() => {
		const a = from;
		const b = to;
		if (!a || !b) return null;
		const dLat = rad(b.lat - a.lat);
		const dLon = rad(b.lon - a.lon);
		const h =
			Math.sin(dLat / 2) ** 2 +
			Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
		return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
	});
	const bearingDeg = $derived.by(() => {
		const a = from;
		const b = to;
		if (!a || !b) return null;
		const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
		const x =
			Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) -
			Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
		return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
	});
	const compass = (deg: number) => {
		const points = [
			'N',
			'NNE',
			'NE',
			'ENE',
			'E',
			'ESE',
			'SE',
			'SSE',
			'S',
			'SSW',
			'SW',
			'WSW',
			'W',
			'WNW',
			'NW',
			'NNW'
		];
		return points[Math.round(deg / 22.5) % 16];
	};
	const distanceRows = $derived.by(() => {
		const km = distanceKm;
		const brg = bearingDeg;
		if (km === null || brg === null) return [];
		return [
			{ key: 'km', label: m.convKm(), value: `${km.toFixed(1)} km` },
			{ key: 'nm', label: m.convNm(), value: `${(km / 1.852).toFixed(1)} nm` },
			{ key: 'mi', label: m.convMi(), value: `${(km / 1.609344).toFixed(1)} mi` },
			{ key: 'brg', label: m.convBearing(), value: `${brg.toFixed(0)}° ${compass(brg)}` }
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
</script>

{#key localeState.value}
	<SeoHead title={m.convTitle()} description={m.convLead()} path="/converters" />

	<main class="mx-auto w-full max-w-4xl min-w-0 px-4 pt-10 pb-16 sm:px-6">
		<header class="max-w-2xl">
			<h1 class="text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
				{m.convTitle()}
			</h1>
			<p class="mt-3 text-base leading-relaxed text-[var(--muted)]">{m.convLead()}</p>
		</header>

		<div class="mt-8 grid gap-4">
			<!-- Timestamp -->
			<section
				class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6"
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
					<dl class="mt-4 grid gap-2">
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
					<dl class="mt-4 grid gap-2">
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
				<div class="mt-4 grid gap-2 sm:grid-cols-2">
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
				{#if distanceRows.length}
					<div class="mt-4 flex items-center gap-4">
						<svg class="size-11 shrink-0" viewBox="0 0 36 36" aria-hidden="true">
							<circle class="cmp-track" cx="18" cy="18" r="16" />
							<g class="cmp-needle" style={`transform: rotate(${bearingDeg ?? 0}deg)`}>
								<path class="cmp-arrow" d="M18 4 L22.5 21 L18 17.5 L13.5 21 Z" />
							</g>
						</svg>
						<dl class="grid flex-1 gap-2 sm:grid-cols-2">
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

			<!-- Link cleaning -->
			<section
				class="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6"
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
		</div>

		<SiteFooter />
	</main>
{/key}

<style>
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
