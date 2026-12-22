/**
 * Where the sun stands, and what that says about shadows. NOAA's formulas, good to about a
 * tenth of a degree. Unit-tested in `tests/frontend/geoSun.test.ts`.
 */
import type { LatLng } from './coords.js';

const RAD = Math.PI / 180;
const DAY = 86_400_000;
const MINUTE = 60_000;

export interface SunPosition {
	/** Direction the sun stands in, 0 = north, clockwise. */
	azimuth: number;
	/** Height above the horizon in degrees, with the usual refraction of the air. */
	elevation: number;
}

/** Declination (radians) and equation of time (minutes) for a moment. */
function orbit(time: number) {
	const t = (time / DAY + 2440587.5 - 2451545) / 36525;
	const mean = (280.46646 + t * (36000.76983 + 0.0003032 * t)) % 360;
	const anomaly = (357.52911 + t * (35999.05029 - 0.0001537 * t)) * RAD;
	const eccentricity = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
	const centre =
		Math.sin(anomaly) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
		Math.sin(2 * anomaly) * (0.019993 - 0.000101 * t) +
		Math.sin(3 * anomaly) * 0.000289;
	const node = (125.04 - 1934.136 * t) * RAD;
	const longitude = (mean + centre - 0.00569 - 0.00478 * Math.sin(node)) * RAD;
	const tilt =
		(23 +
			(26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60 +
			0.00256 * Math.cos(node)) *
		RAD;
	const y = Math.tan(tilt / 2) ** 2;
	const l = mean * RAD;
	const equation =
		(4 / RAD) *
		(y * Math.sin(2 * l) -
			2 * eccentricity * Math.sin(anomaly) +
			4 * eccentricity * y * Math.sin(anomaly) * Math.cos(2 * l) -
			0.5 * y * y * Math.sin(4 * l) -
			1.25 * eccentricity * eccentricity * Math.sin(2 * anomaly));
	return { declination: Math.asin(Math.sin(tilt) * Math.sin(longitude)), equation };
}

/** How much the air lifts the sun near the horizon, in degrees. */
function refraction(elevation: number): number {
	if (elevation > 85) return 0;
	const tan = Math.tan(elevation * RAD);
	if (elevation > 5) return (58.1 / tan - 0.07 / tan ** 3 + 0.000086 / tan ** 5) / 3600;
	if (elevation > -0.575)
		return (
			(1735 +
				elevation * (-518.2 + elevation * (103.4 + elevation * (-12.79 + elevation * 0.711)))) /
			3600
		);
	return -20.772 / tan / 3600;
}

export function sunAt(time: number, { lat, lng }: LatLng): SunPosition {
	const { declination, equation } = orbit(time);
	const minutes = (((time % DAY) + DAY) % DAY) / MINUTE;
	const solar = (((minutes + equation + 4 * lng) % 1440) + 1440) % 1440;
	const hour = (solar / 4 - 180) * RAD;
	const phi = lat * RAD;
	const sin =
		Math.sin(phi) * Math.sin(declination) + Math.cos(phi) * Math.cos(declination) * Math.cos(hour);
	const height = Math.asin(Math.max(-1, Math.min(1, sin))) / RAD;
	const azimuth =
		Math.atan2(
			Math.sin(hour),
			Math.cos(hour) * Math.sin(phi) - Math.tan(declination) * Math.cos(phi)
		) /
			RAD +
		180;
	return { azimuth: (azimuth + 360) % 360, elevation: height + refraction(height) };
}

/** Midnight UTC of the day a moment falls on. */
export const dayOf = (time: number) => Math.floor(time / DAY) * DAY;

/**
 * The 24 hours around the local noon of a place, so that a day never breaks in two
 * just because the place lies far from Greenwich.
 */
export function solarDay(day: number, lng: number): [number, number] {
	const noon = day + 12 * 60 * MINUTE - lng * 4 * MINUTE;
	return [noon - DAY / 2, noon + DAY / 2];
}

/** The moment within a span at which `value` crosses zero, to the second. */
function crossing(from: number, to: number, value: (time: number) => number): number {
	const rising = value(from) < 0;
	let [a, b] = [from, to];
	while (b - a > 1000) {
		const middle = (a + b) / 2;
		if (value(middle) < 0 === rising) a = middle;
		else b = middle;
	}
	return Math.round((a + b) / 2);
}

function crossings(from: number, to: number, step: number, value: (time: number) => number) {
	const times: number[] = [];
	let before = value(from);
	for (let time = from + step; time <= to; time += step) {
		const now = value(time);
		// A jump from 180° to -180° is not a crossing.
		if (before < 0 !== now < 0 && Math.abs(before - now) < 90)
			times.push(crossing(time - step, time, value));
		before = now;
	}
	return times;
}

export interface SunDay {
	rise: number | null;
	set: number | null;
	noon: number;
	/** The sun does not set, or does not rise, on this day. */
	always: 'up' | 'down' | null;
}

export function sunDay(day: number, place: LatLng): SunDay {
	const [from, to] = solarDay(day, place.lng);
	const height = (time: number) => sunAt(time, place).elevation + 0.27;
	const times = crossings(from, to, 10 * MINUTE, height);
	const { equation } = orbit(from + DAY / 2);
	const noon = from + DAY / 2 - equation * MINUTE;
	const rise = times.find((time) => time < noon) ?? null;
	const set = times.find((time) => time > noon) ?? null;
	const always = times.length ? null : height(noon) > 0 ? 'up' : 'down';
	return { rise, set, noon, always };
}

/** Metres of shadow an upright object throws on flat ground; null at night. */
export const shadowLength = (height: number, elevation: number) =>
	elevation > 0.2 ? height / Math.tan(elevation * RAD) : null;

export const shadowDirection = (azimuth: number) => (azimuth + 180) % 360;

/** The sun's height that gives this shadow. */
export const elevationFor = (height: number, shadow: number) => Math.atan2(height, shadow) / RAD;

/** The shorter way round from one direction to another, -180…180. */
export const turn = (from: number, to: number) => ((to - from + 540) % 360) - 180;

export interface Shadow {
	/** Direction the shadow points in. */
	direction: number | null;
	/** Length of the shadow divided by the height of what throws it. */
	ratio: number | null;
}

/** Times on one day at which the shadow points in this direction or has this length. */
export function shadowTimes(day: number, place: LatLng, shadow: Shadow) {
	const [from, to] = solarDay(day, place.lng);
	const up = (time: number) => sunAt(time, place).elevation > 0.2;
	const { direction, ratio } = shadow;
	return {
		direction:
			direction === null
				? []
				: crossings(from, to, 4 * MINUTE, (time) =>
						turn(direction, shadowDirection(sunAt(time, place).azimuth))
					).filter(up),
		length:
			ratio === null
				? []
				: crossings(
						from,
						to,
						4 * MINUTE,
						(time) => sunAt(time, place).elevation - elevationFor(1, ratio)
					).filter(up)
	};
}

export interface Fit {
	time: number;
	/** How far sun and shadow miss each other, in degrees. */
	error: number;
}

/**
 * The days of a year on which direction and length fit together. The sun takes nearly the
 * same way twice a year, so there are usually two seasons.
 */
export function shadowDays(year: number, place: LatLng, direction: number, ratio: number): Fit[] {
	const height = elevationFor(1, ratio);
	const days: Fit[] = [];
	const start = Date.UTC(year, 0, 1);
	const end = Date.UTC(year + 1, 0, 1);
	for (let day = start; day < end; day += DAY) {
		const [from, to] = solarDay(day, place.lng);
		let best: Fit = { time: from, error: Infinity };
		for (let time = from; time < to; time += 8 * MINUTE) {
			const sun = sunAt(time, place);
			if (sun.elevation < 0.2) continue;
			const error = Math.hypot(
				turn(direction, shadowDirection(sun.azimuth)) * Math.cos(sun.elevation * RAD),
				sun.elevation - height
			);
			if (error < best.error) best = { time, error };
		}
		days.push(best);
	}
	// Local minima only: the best day of each season, with the finest time of that day.
	const fits: Fit[] = [];
	days.forEach((fit, i) => {
		const before = days[(i + days.length - 1) % days.length].error;
		const after = days[(i + 1) % days.length].error;
		if (fit.error > 3 || fit.error > before || fit.error >= after) return;
		if (fits.some((other) => Math.abs(other.time - fit.time) < 10 * DAY)) return;
		fits.push(fit);
	});
	return fits.sort((a, b) => a.error - b.error).slice(0, 2);
}
