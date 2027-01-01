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

<div class="place-search relative">
	<label
		class="flex min-h-[2.875rem] cursor-text items-center gap-[0.6rem] rounded-2xl border border-line bg-card pr-[0.3rem] pl-[0.9rem] text-muted shadow-[0_8px_24px_rgb(3_12_26/0.28)] transition-[border-color,box-shadow] duration-150 ease-[ease] focus-within:border-accent focus-within:shadow-[0_0_0_4px_var(--ring),0_8px_24px_rgb(3_12_26/0.28)]"
	>
		<IconSearch aria-hidden="true" />
		<input
			class="min-w-0 flex-1 self-stretch bg-transparent text-base text-strong text-ellipsis outline-none placeholder:text-muted placeholder:opacity-100"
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
				class="grid size-10 place-items-center"
				aria-label={m.uiClear()}
				onmousedown={(event) => event.preventDefault()}
				onclick={() => (text = '')}
			>
				<IconX aria-hidden="true" />
			</button>
		{:else}
			<kbd
				class="mr-[0.45rem] rounded-[0.4rem] border border-line px-[0.45rem] py-[0.05rem] text-[0.72rem] [@media(pointer:coarse)]:hidden [@media(max-width:40rem)]:hidden"
				aria-hidden="true">/</kbd
			>
		{/if}
	</label>
	{#if showing}
		<div
			class="results absolute inset-x-0 top-[calc(100%_+_6px)] z-30 max-h-[min(24rem,55dvh)] overflow-x-hidden overflow-y-auto rounded-2xl border border-line bg-card p-[5px] shadow-[0_18px_44px_rgb(3_12_26/0.4)] motion-safe:animate-[drop_150ms_ease-out]"
		>
			<ul id="geo-places" role="listbox" aria-label={m.geoSearch()}>
				{#each rows as row, i (`${row.kind}${row.id}`)}
					{const Icon = $derived(ICONS[row.kind])}
					<!-- The keys are handled by the field, which keeps the focus. -->
					<!-- svelte-ignore a11y_click_events_have_key_events -->
					<li
						id="geo-place-{i}"
						role="option"
						aria-selected={i === at}
						class="flex min-h-11 cursor-pointer items-center gap-[0.7rem] rounded-xl px-[0.65rem] py-[0.4rem] text-muted aria-selected:bg-accent-soft"
						onmousedown={(event) => event.preventDefault()}
						onmousemove={() => (at = i)}
						onclick={() => choose(row)}
					>
						<Icon class="flex-none" aria-hidden="true" />
						<span class="grid min-w-0 leading-[1.25]"
							><strong class="text-[0.92rem] text-ink [overflow-wrap:anywhere]">{row.name}</strong
							>{#if row.area}<small class="text-[0.76rem]">{row.area}</small>{/if}</span
						>
					</li>
				{/each}
			</ul>
			{#if !rows.length}
				<p role="status" class="p-[0.8rem] text-[0.86rem] text-muted">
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
	@keyframes -global-drop {
		from {
			opacity: 0;
			transform: translateY(-5px);
		}
	}
</style>
