<script lang="ts">
	/** One field for places, coordinates in any notation and links from other maps. */
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { pageKey, shortcuts } from '#lib/shortcuts.svelte.js';
	import IconCrosshair from '~icons/lucide/crosshair';
	import IconHistory from '~icons/lucide/history';
	import IconPin from '~icons/lucide/map-pin';
	import IconSearch from '~icons/lucide/search';
	import IconX from '~icons/lucide/x';
	import { formatPoint, parsePoint } from './coords.js';
	import { findPlaces, type Place } from './places.js';
	import { stage } from './stage.svelte.js';

	const KEY = 'mn:geo:places';

	let input = $state<HTMLInputElement>();
	let text = $state('');
	let open = $state(false);
	let at = $state(0);
	let found = $state.raw<Place[]>([]);
	let status = $state<'idle' | 'busy' | 'failed'>('idle');
	let recent = $state.raw<Place[]>([]);

	const point = $derived(parsePoint(text));
	/** Coordinates come first; without any text the last places are offered. */
	const rows = $derived.by((): (Place & { kind: 'point' | 'place' | 'recent' })[] => {
		if (!text.trim()) return recent.map((place) => ({ ...place, kind: 'recent' }));
		if (point)
			return [
				{
					id: 'point',
					kind: 'point',
					name: formatPoint(point.lat, point.lng, stage.format),
					area: m.geoGoToPoint(),
					lat: point.lat,
					lng: point.lng,
					bounds: null
				}
			];
		return found.map((place) => ({ ...place, kind: 'place' }));
	});
	const ICONS = { point: IconCrosshair, place: IconPin, recent: IconHistory };

	$effect(() => {
		try {
			const kept = JSON.parse(localStorage.getItem(KEY) ?? '[]');
			if (Array.isArray(kept)) recent = kept.slice(0, 5);
		} catch {
			// Nothing kept that could be read.
		}
	});
	$effect(() => shortcuts.register([{ keys: ['/'], label: m.geoSearch }]));

	$effect(() => {
		const query = text.trim();
		at = 0;
		if (query.length < 2 || point) {
			found = [];
			status = 'idle';
			return;
		}
		status = 'busy';
		const stop = new AbortController();
		const timer = setTimeout(async () => {
			try {
				const { lat, lng, zoom } = stage.camera;
				found = await findPlaces(query, localeState.value, { lat, lng, zoom }, stop.signal);
				status = 'idle';
			} catch {
				if (!stop.signal.aborted) status = 'failed';
			}
		}, 280);
		return () => {
			clearTimeout(timer);
			stop.abort();
		};
	});

	function choose(place: Place & { kind: string }) {
		open = false;
		input?.blur();
		stage.info = {
			at: [place.lng, place.lat],
			title: place.name,
			lines: place.kind === 'point' || !place.area ? [] : [place.area]
		};
		if (place.bounds) stage.showBounds(place.bounds);
		else stage.goTo(place, point?.zoom ?? (place.kind === 'point' ? 14 : 12));
		if (place.kind === 'point') return;
		text = '';
		const { id, name, area, lat, lng, bounds } = place;
		recent = [{ id, name, area, lat, lng, bounds }, ...recent.filter((row) => row.id !== id)].slice(
			0,
			5
		);
		try {
			localStorage.setItem(KEY, JSON.stringify(recent));
		} catch {
			// Private mode: the list lasts until the page is closed.
		}
	}

	function press(event: KeyboardEvent) {
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			open = true;
			if (rows.length) at = (at + (event.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length;
		} else if (event.key === 'Enter' && rows[at]) {
			event.preventDefault();
			choose(rows[at]);
		} else if (event.key === 'Escape') {
			event.stopPropagation();
			if (text) text = '';
			else input?.blur();
		}
	}

	const showing = $derived(open && (rows.length > 0 || text.trim().length > 1));
</script>

<svelte:window
	onkeydown={(event) => {
		if (pageKey(event) !== '/') return;
		event.preventDefault();
		input?.focus();
	}}
/>

<div class="place-search">
	<label>
		<IconSearch aria-hidden="true" />
		<input
			bind:this={input}
			bind:value={text}
			type="text"
			role="combobox"
			aria-expanded={showing}
			aria-controls="geo-places"
			aria-autocomplete="list"
			aria-activedescendant={showing && rows[at] ? `geo-place-${at}` : undefined}
			aria-label={m.geoSearch()}
			placeholder={m.geoSearch()}
			autocomplete="off"
			spellcheck="false"
			enterkeyhint="search"
			onfocus={() => (open = true)}
			onblur={() => (open = false)}
			oninput={() => (open = true)}
			onkeydown={press}
		/>
		{#if text}
			<button
				type="button"
				aria-label={m.uiClear()}
				onmousedown={(event) => event.preventDefault()}
				onclick={() => (text = '')}
			>
				<IconX aria-hidden="true" />
			</button>
		{:else}
			<kbd aria-hidden="true">/</kbd>
		{/if}
	</label>
	{#if showing}
		<div class="results">
			<ul id="geo-places" role="listbox" aria-label={m.geoSearch()}>
				{#each rows as row, i (`${row.kind}${row.id}`)}
					{const Icon = $derived(ICONS[row.kind])}
					<!-- The keys are handled by the field, which keeps the focus. -->
					<!-- svelte-ignore a11y_click_events_have_key_events -->
					<li
						id="geo-place-{i}"
						role="option"
						aria-selected={i === at}
						onmousedown={(event) => event.preventDefault()}
						onmousemove={() => (at = i)}
						onclick={() => choose(row)}
					>
						<Icon aria-hidden="true" />
						<span
							><strong>{row.name}</strong>{#if row.area}<small>{row.area}</small>{/if}</span
						>
					</li>
				{/each}
			</ul>
			{#if !rows.length}
				<p role="status">
					{status === 'busy'
						? m.geoSearching()
						: status === 'failed'
							? m.geoSearchFailed()
							: m.geoSearchNone({ text: text.trim() })}
				</p>
			{/if}
		</div>
	{/if}
</div>

<style>
	.place-search {
		position: relative;
	}
	label {
		display: flex;
		min-height: 2.875rem;
		align-items: center;
		gap: 0.6rem;
		padding-inline: 0.9rem 0.3rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		color: var(--muted);
		box-shadow: 0 8px 24px rgb(3 12 26 / 0.28);
		cursor: text;
		transition:
			border-color 150ms,
			box-shadow 150ms;
	}
	label:focus-within {
		border-color: var(--accent);
		box-shadow:
			0 0 0 4px var(--ring),
			0 8px 24px rgb(3 12 26 / 0.28);
	}
	input {
		min-width: 0;
		flex: 1;
		align-self: stretch;
		background: transparent;
		color: var(--strong);
		/* Below 16px a phone zooms into the page when the field gets the focus. */
		font-size: 1rem;
		outline: none;
		text-overflow: ellipsis;
	}
	input::placeholder {
		color: var(--muted);
		opacity: 1;
	}
	label button {
		display: grid;
		width: 2.5rem;
		height: 2.5rem;
		place-items: center;
	}
	kbd {
		margin-right: 0.45rem;
		padding: 0.05rem 0.45rem;
		border: 1px solid var(--line);
		border-radius: 0.4rem;
		font-size: 0.72rem;
	}
	@media (pointer: coarse), (max-width: 40rem) {
		kbd {
			display: none;
		}
	}
	.results {
		position: absolute;
		inset: calc(100% + 6px) 0 auto;
		z-index: 30;
		overflow: hidden auto;
		max-height: min(24rem, 55dvh);
		padding: 5px;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		box-shadow: 0 18px 44px rgb(3 12 26 / 0.4);
		animation: drop 150ms ease-out;
	}
	li {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.7rem;
		padding: 0.4rem 0.65rem;
		border-radius: 0.75rem;
		color: var(--muted);
		cursor: pointer;
	}
	li > :global(svg) {
		flex: none;
	}
	li[aria-selected='true'] {
		background: var(--accent-soft);
	}
	li span {
		display: grid;
		min-width: 0;
		line-height: 1.25;
	}
	strong {
		color: var(--ink);
		font-size: 0.92rem;
		overflow-wrap: anywhere;
	}
	small {
		font-size: 0.76rem;
	}
	p {
		padding: 0.8rem;
		color: var(--muted);
		font-size: 0.86rem;
	}
	@keyframes drop {
		from {
			opacity: 0;
			transform: translateY(-5px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.results {
			animation: none;
		}
	}
</style>
