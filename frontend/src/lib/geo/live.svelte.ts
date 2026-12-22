/**
 * Layers that load by themselves: heat detections, the satellite picture of a day and
 * military aircraft. Turning one on loads it for what the map shows; moving the map loads
 * what is missing.
 */
import type { Map as MapLibre, Point } from 'maplibre-gl';
import { localeState } from '#lib/locale.svelte.js';
import { m } from '#lib/paraglide/messages.js';
import { aircraftData, type Aircraft } from './aircraft.js';
import { SATELLITES, heatData, heatTiles, heatUrl, lastDays, readHeat, type Heat } from './heat.js';
import { formatDistance } from './measure.js';
import { stage, type Info } from './stage.svelte.js';

export type LayerState = 'off' | 'loading' | 'ready' | 'failed';
export const HEAT_DAYS = [1, 3, 7] as const;

class Live {
	heat = $state<LayerState>('off');
	heatDays = $state<(typeof HEAT_DAYS)[number]>(1);
	heatCount = $state(0);
	aircraft = $state<LayerState>('off');
	aircraftCount = $state(0);
	/** Time of the positions on the map, in milliseconds. */
	aircraftAt = $state(0);
	#tiles = new Map<string, Promise<Heat[]>>();
	#timer: ReturnType<typeof setTimeout> | undefined;
	#turn = 0;

	#tile(url: string) {
		const known = this.#tiles.get(url);
		if (known) return known;
		const loading = fetch(url).then(async (response) => {
			// No picture was taken, or not yet: an empty tile, not an error.
			if (response.status === 404 || response.status === 204) return [];
			if (!response.ok) throw new Error(`Heat tile: ${response.status}`);
			return readHeat(new Uint8Array(await response.arrayBuffer()));
		});
		this.#tiles.set(url, loading);
		loading.catch(() => this.#tiles.delete(url));
		return loading;
	}

	async loadHeat() {
		const seen = stage.seen();
		if (this.heat === 'off' || !seen) return;
		const turn = ++this.#turn;
		if (!stage.extras.heat) this.heat = 'loading';
		const urls = lastDays(this.heatDays + 1).flatMap((day) =>
			SATELLITES.flatMap((satellite) =>
				heatTiles(seen).map((tile) => heatUrl(satellite, day, tile))
			)
		);
		const loaded = await Promise.allSettled(urls.map((url) => this.#tile(url)));
		// The map moved on, or the layer was turned off meanwhile.
		if (turn !== this.#turn || !this.showsHeat) return;
		const lists = loaded.flatMap((entry) => (entry.status === 'fulfilled' ? [entry.value] : []));
		if (!lists.length) {
			this.heat = 'failed';
			return;
		}
		const since = Date.now() - this.heatDays * 86_400_000;
		const heat = heatData(
			lists.map((list) => list.filter(({ time }) => Date.parse(time) >= since))
		);
		const [west, south, east, north] = seen;
		this.heatCount = heat.features.filter(({ geometry }) => {
			const [lng, lat] = geometry.coordinates;
			return lng >= west && lng <= east && lat >= south && lat <= north;
		}).length;
		stage.extras = { ...stage.extras, heat };
		this.heat = 'ready';
	}

	get showsHeat() {
		return this.heat !== 'off';
	}

	toggleHeat(on = this.heat === 'off') {
		if (on) {
			this.heat = 'loading';
			this.loadHeat();
		} else {
			this.heat = 'off';
			stage.extras = { ...stage.extras, heat: null };
		}
	}

	async #loadAircraft() {
		clearTimeout(this.#timer);
		if (this.aircraft === 'off') return;
		if (!document.hidden) {
			try {
				const response = await fetch('/api/geo/aircraft');
				if (!response.ok) throw new Error(String(response.status));
				const { at, list } = (await response.json()) as { at: number; list: Aircraft[] };
				if (!this.showsAircraft) return;
				this.aircraftAt = at;
				this.aircraftCount = list.length;
				stage.extras = { ...stage.extras, aircraft: aircraftData(list) };
				this.aircraft = 'ready';
			} catch {
				if (!this.showsAircraft) return;
				if (!stage.extras.aircraft) this.aircraft = 'failed';
			}
		}
		this.#timer = setTimeout(() => this.#loadAircraft(), 15_000);
	}

	get showsAircraft() {
		return this.aircraft !== 'off';
	}

	toggleAircraft(on = this.aircraft === 'off') {
		if (on) {
			this.aircraft = 'loading';
			this.#loadAircraft();
		} else {
			this.aircraft = 'off';
			clearTimeout(this.#timer);
			stage.extras = { ...stage.extras, aircraft: null };
		}
	}

	stop() {
		clearTimeout(this.#timer);
		this.#turn++;
		this.heat = this.aircraft = 'off';
		stage.extras = { ...stage.extras, heat: null, aircraft: null };
	}

	/** The detection or aircraft below a tap. */
	at(map: MapLibre, { x, y }: Point): Info | null {
		const layers = ['aircraft', 'heat'].filter((id) => map.getLayer(id));
		if (!layers.length) return null;
		const [found] = map.queryRenderedFeatures(
			[
				[x - 9, y - 9],
				[x + 9, y + 9]
			],
			{ layers }
		);
		if (!found) return null;
		const locale = localeState.value;
		if (found.layer.id === 'heat') {
			const heat = found.properties as Heat;
			const time = new Date(heat.time).toLocaleString(locale, {
				timeZone: 'UTC',
				dateStyle: 'medium',
				timeStyle: 'short'
			});
			return {
				at: [heat.lng, heat.lat],
				title: m.geoHeatOne(),
				symbol: 'flame',
				lines: [
					`${time} UTC`,
					m.geoHeatPower({
						power: heat.power.toLocaleString(locale, { maximumFractionDigits: 1 })
					}),
					...(heat.confidence === 'low' ? [m.geoHeatUnsure()] : [])
				]
			};
		}
		const plane = found.properties as Aircraft;
		return {
			at: [plane.lng, plane.lat],
			title: plane.callsign || plane.registration || plane.hex.toUpperCase(),
			symbol: 'plane',
			href: `https://globe.adsb.lol/?icao=${plane.hex.replace('~', '')}`,
			lines: [
				[plane.type, plane.registration].filter(Boolean).join(' · '),
				[
					plane.altitude === null ? m.geoOnGround() : formatDistance(plane.altitude, locale),
					plane.speed && `${plane.speed} km/h`
				]
					.filter(Boolean)
					.join(' · ')
			].filter(Boolean)
		};
	}
}

export const live = new Live();
