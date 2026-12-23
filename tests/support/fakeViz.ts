/** The picture search of the mock backend: drawn scenes that several channels posted over two
 *  years. Every search with a picture is treated as a search for scene 1. */

const DAY = 86_400_000;
const HOUR = 3_600_000;

/** The same numbers for the same seed, so that a scene looks the same on every call. */
function numbers(seed: number) {
	let state = seed * 7919;
	return (from: number, to: number) => {
		state = (state + 0x6d2b79f5) | 0;
		let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
		mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
		return from + (((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296) * (to - from);
	};
}

/** A landscape with a vehicle, wide or tall. A changed copy has a caption, a border or no colour. */
function scene(key: string): Response {
	const [, number = '1', change = ''] = key.split('-');
	const next = numbers(Number(number) || 1);
	const [width, height] = Number(number) % 4 === 3 ? [480, 640] : [640, 440];
	const hue = Math.round(next(0, 360));
	const ground = height * next(0.55, 0.72);
	const hills = Array.from({ length: 9 }, (_, index) => {
		const x = (index * width) / 8;
		return `${Math.round(x)},${Math.round(ground - next(10, height * 0.22))}`;
	}).join(' ');
	const at = next(0.18, 0.6) * width;
	const big = next(0.8, 1.5);
	const wheels = [14, 42, 70, 98].map((x) => `<circle cx="${x}" cy="44" r="10" fill="#11160f"/>`);
	const vehicle = `<g transform="translate(${at} ${ground + 4}) scale(${big})">
		<rect x="0" y="16" width="112" height="24" rx="6" fill="#2c3527"/>
		<rect x="28" y="0" width="46" height="20" rx="5" fill="#3a4533"/>
		<rect x="70" y="7" width="64" height="5" rx="2" fill="#2c3527"/>${wheels.join('')}</g>`;
	const changes: Record<string, string> = {
		caption: `<rect y="${height - 56}" width="${width}" height="56" fill="#0b0b0b"/>
			<text x="20" y="${height - 20}" font-family="sans-serif" font-size="26" fill="#fff">Captured this morning</text>`,
		border: `<rect x="14" y="14" width="${width - 28}" height="${height - 28}" fill="none" stroke="#fff" stroke-width="28"/>`
	};
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
		<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="hsl(${hue} 45% 38%)"/>
			<stop offset="1" stop-color="hsl(${(hue + 40) % 360} 60% 78%)"/>
		</linearGradient></defs>
		<g${change === 'grey' ? ' style="filter: grayscale(1) contrast(1.1)"' : ''}>
			<rect width="${width}" height="${height}" fill="url(#sky)"/>
			<circle cx="${next(0.1, 0.9) * width}" cy="${next(0.12, 0.35) * height}" r="${next(18, 40)}" fill="#fff6d8"/>
			<polygon points="0,${height} ${hills} ${width},${height}" fill="hsl(${(hue + 90) % 360} 22% 36%)"/>
			<rect y="${ground}" width="${width}" height="${height - ground}" fill="hsl(${(hue + 70) % 360} 24% 27%)"/>
			${vehicle}
		</g>${changes[change] ?? ''}
	</svg>`;
	return new Response(svg, { headers: { 'content-type': 'image/svg+xml' } });
}

/** Front Report and Map Watch exist in the channel list; the third one is private. */
const CHANNELS = [
	{ channel_id: 42, channel_username: 'frontreport' },
	{ channel_id: 43, channel_username: 'mapwatch' },
	{ channel_id: -1001234567890, channel_username: null }
];

function hit(item: number, thumb: string, score: number, ago: number, backup = false) {
	const link = {
		...CHANNELS[item % CHANNELS.length],
		message_id: 1000 + item,
		posted_at: new Date(Date.now() - ago).toISOString()
	};
	return {
		item_id: item,
		thumb_url: `/viz/api/thumbs/${thumb}`,
		score,
		origin: backup ? null : link,
		backup: backup ? link : null
	};
}

const bits = (agree: number) => agree / 64;

const SAME = [
	hit(1, 'scene-1', 1, 803 * DAY),
	hit(2, 'scene-1-caption', bits(61), 611 * DAY),
	hit(3, 'scene-1-grey', bits(60), 12 * DAY, true),
	hit(4, 'scene-1-small', bits(58), 5 * HOUR)
];
const EDITED = [hit(5, 'scene-1-border', bits(51), 402 * DAY)];
const ALIKE = Array.from({ length: 17 }, (_, index) =>
	hit(10 + index, `scene-${index + 2}`, 0.913 - index * 0.011, ((index * 137) % 790) * DAY)
);

/** Which channels posted a picture, oldest first. */
function history(item: number) {
	if (item > 5) return [];
	const steps = [0, 23 * 60_000, 3 * HOUR, 19 * HOUR, 48 * DAY];
	return steps.map((later, index) => ({
		...CHANNELS[(item + index) % CHANNELS.length],
		message_id: 1000 + item + index * 40,
		posted_at: new Date(Date.now() - 803 * DAY + later).toISOString(),
		is_backup_channel: index === 3
	}));
}

async function search(url: URL, request: Request): Promise<Response> {
	const collection = url.searchParams.get('collection');
	if (url.pathname.endsWith('/text')) {
		const { q } = (await request.json()) as { q: string };
		if (q.includes('nothing')) return Response.json([]);
		if (q.includes('busy')) return Response.json({ error: 'slow down' }, { status: 429 });
		const written = [2, 3].map((item) => hit(item, `scene-${item}-caption`, 1, item * 90 * DAY));
		return Response.json([...written, ...ALIKE.map((found) => ({ ...found, score: 0.27 }))]);
	}
	await request.arrayBuffer();
	if (collection === 'media') return Response.json([]);
	const loose = Number(url.searchParams.get('max_distance') ?? 8) > 8;
	if (collection === 'memes') return Response.json([...(loose ? EDITED : []), ...ALIKE]);
	return Response.json([...SAME, ...(loose ? EDITED : []), ...ALIKE]);
}

export function viz(url: URL, request: Request): Response | Promise<Response> | undefined {
	if (url.pathname === '/api/collections') {
		return Response.json([
			{ name: 'memes', count: 26_208 },
			{ name: 'media', count: 940 },
			{ name: 'newsmix', count: 165_863 }
		]);
	}
	if (/^\/api\/search\/(text|image)$/.test(url.pathname) && request.method === 'POST') {
		return search(url, request);
	}
	const [, item] = url.pathname.match(/^\/api\/history\/(\d+)$/) ?? [];
	if (item) return Response.json(history(Number(item)));
	const [, thumb] = url.pathname.match(/^\/(?:api\/)?thumbs\/([^/]+)$/) ?? [];
	return thumb ? scene(thumb) : undefined;
}
