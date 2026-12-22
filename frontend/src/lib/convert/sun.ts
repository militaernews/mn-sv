/** Where the sun stands, for telling day from night and for checking shadows in pictures.
 *  Low-precision formulas of the Astronomical Almanac: good to about a hundredth of a degree
 *  between 1950 and 2050, far better than a shadow can be measured. Pure and testable. */
import type { LatLon } from '../coords.js';

const DAY = 86_400_000;
const rad = (deg: number) => (deg * Math.PI) / 180;
const deg = (value: number) => (value * 180) / Math.PI;

export interface SunPosition {
	/** Degrees above the horizon, negative below it. Without the refraction of the air. */
	height: number;
	/** Compass direction in degrees clockwise from north. */
	azimuth: number;
}

export function sunAt(ms: number, { lat, lon }: LatLon): SunPosition {
	// Days since noon on 1 January 2000.
	const n = ms / DAY - 10_957.5;
	const mean = rad(357.528 + 0.9856003 * n);
	const lambda = rad(280.46 + 0.9856474 * n + 1.915 * Math.sin(mean) + 0.02 * Math.sin(2 * mean));
	const tilt = rad(23.439 - 0.0000004 * n);
	const ascension = Math.atan2(Math.cos(tilt) * Math.sin(lambda), Math.cos(lambda));
	const declination = Math.asin(Math.sin(tilt) * Math.sin(lambda));
	const hour = rad((18.697374558 + 24.06570982441908 * n) * 15 + lon) - ascension;
	const phi = rad(lat);
	const height = Math.asin(
		Math.sin(phi) * Math.sin(declination) + Math.cos(phi) * Math.cos(declination) * Math.cos(hour)
	);
	const azimuth = Math.atan2(
		-Math.sin(hour),
		Math.tan(declination) * Math.cos(phi) - Math.sin(phi) * Math.cos(hour)
	);
	return { height: deg(height), azimuth: (deg(azimuth) + 360) % 360 };
}

export type Light = 'day' | 'dusk' | 'night';

/** Rise and set count from the upper edge of the sun, with the air bending its light. */
export function lightOf(height: number): Light {
	return height > -0.833 ? 'day' : height > -6 ? 'dusk' : 'night';
}

export interface LightSpan {
	light: Light;
	/** Share of the day, 0 to 1. */
	from: number;
	to: number;
}

/** How a day of 24 hours splits into light and dark at a place. */
export function lightOfDay(start: number, place: LatLon): LightSpan[] {
	const STEPS = 144;
	const spans: LightSpan[] = [];
	for (let i = 0; i < STEPS; i++) {
		const light = lightOf(sunAt(start + ((i + 0.5) / STEPS) * DAY, place).height);
		const last = spans.at(-1);
		if (last?.light === light) last.to = (i + 1) / STEPS;
		else spans.push({ light, from: i / STEPS, to: (i + 1) / STEPS });
	}
	return spans;
}

/** Metres of shadow per metre of height; null while the sun is too low for a usable one. */
export function shadowLength(height: number): number | null {
	return height > 0.5 ? 1 / Math.tan(rad(height)) : null;
}
