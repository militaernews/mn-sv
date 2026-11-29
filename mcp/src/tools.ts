/** MCP tools: draw on geo's map and create shareable charts. */
import { z } from 'zod';
import type { Caller } from './auth.js';
import { take, usage } from './limits.js';
import { report } from './telemetry.js';

const SITE = process.env.MN_SITE_URL ?? 'https://militaernews.vercel.app';

const point = z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)]);
const shape = z.discriminatedUnion('type', [
	z.object({
		type: z.literal('marker'),
		lat: z.number().min(-90).max(90),
		lng: z.number().min(-180).max(180),
		label: z.string().max(80).optional(),
		color: z.string().max(30).optional()
	}),
	z.object({
		type: z.literal('circle'),
		lat: z.number().min(-90).max(90),
		lng: z.number().min(-180).max(180),
		radius: z.number().positive().max(2_000_000),
		label: z.string().max(80).optional(),
		color: z.string().max(30).optional()
	}),
	z.object({
		type: z.enum(['polyline', 'polygon']),
		points: z.array(point).min(2).max(200),
		label: z.string().max(80).optional(),
		color: z.string().max(30).optional()
	})
]);

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
const esc = (value: string) =>
	value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function chartSvg(input: {
	title: string;
	subtitle?: string;
	type: 'bar' | 'line';
	labels: string[];
	series: { name: string; values: number[] }[];
	orientation: 'landscape' | 'portrait';
}): string {
	const width = input.orientation === 'portrait' ? 800 : 1200;
	const height = input.orientation === 'portrait' ? 1000 : 700;
	const left = 90;
	const right = 40;
	const top = 150;
	const bottom = 110;
	const plotW = width - left - right;
	const plotH = height - top - bottom;
	const max = Math.max(1, ...input.series.flatMap((series) => series.values));
	const colors = ['#2ec5ff', '#4ade80', '#facc15', '#ff7a6b', '#c084fc'];
	const parts: string[] = [
		`<rect width="${width}" height="${height}" fill="#06142a"/>`,
		`<text x="${width / 2}" y="70" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="38" font-weight="700" fill="#f2fbff">${esc(input.title)}</text>`
	];
	if (input.subtitle) {
		parts.push(
			`<text x="${width / 2}" y="112" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="22" fill="#9fb6c9">${esc(input.subtitle)}</text>`
		);
	}
	for (let i = 0; i <= 4; i++) {
		const y = top + (plotH * i) / 4;
		parts.push(
			`<line x1="${left}" y1="${y}" x2="${width - right}" y2="${y}" stroke="#1c3a63" stroke-width="2"/>`,
			`<text x="${left - 14}" y="${y + 7}" text-anchor="end" font-family="Noto Sans, sans-serif" font-size="18" fill="#9fb6c9">${Math.round((max * (4 - i)) / 4)}</text>`
		);
	}
	const groupWidth = plotW / Math.max(1, input.labels.length);
	input.labels.forEach((label, index) => {
		const x = left + groupWidth * (index + 0.5);
		parts.push(
			`<text x="${x}" y="${height - bottom + 36}" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="18" fill="#9fb6c9">${esc(label.slice(0, 14))}</text>`
		);
	});
	input.series.forEach((series, seriesIndex) => {
		const color = colors[seriesIndex % colors.length];
		if (input.type === 'bar') {
			const barW = (groupWidth * 0.7) / input.series.length;
			series.values.forEach((value, index) => {
				const h = (Math.max(0, value) / max) * plotH;
				const x = left + groupWidth * index + groupWidth * 0.15 + barW * seriesIndex;
				parts.push(
					`<rect x="${x}" y="${top + plotH - h}" width="${barW - 4}" height="${h}" rx="4" fill="${color}"/>`
				);
			});
		} else {
			const points = series.values
				.map((value, index) => {
					const x = left + groupWidth * (index + 0.5);
					const y = top + plotH - (Math.max(0, value) / max) * plotH;
					return `${x.toFixed(1)},${y.toFixed(1)}`;
				})
				.join(' ');
			parts.push(`<polyline points="${points}" fill="none" stroke="${color}" stroke-width="5"/>`);
		}
	});
	input.series.forEach((series, index) => {
		const x = left + index * 260;
		const color = colors[index % colors.length];
		parts.push(
			`<rect x="${x}" y="${height - 44}" width="22" height="22" fill="${color}"/>`,
			`<text x="${x + 32}" y="${height - 26}" font-family="Noto Sans, sans-serif" font-size="20" fill="#e6f6ff">${esc(series.name)}</text>`
		);
	});
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${parts.join('')}</svg>`;
}

async function guard(caller: Caller, kind: 'call' | 'export') {
	if (await take(caller, kind)) {
		if (kind === 'export') await report(caller.uid, caller.source, 'mcp_export', 'export');
		return null;
	}
	const { callLimit, exportLimit } = await usage(caller);
	return {
		content: [
			{
				type: 'text' as const,
				text: `Usage limit reached (${kind === 'export' ? exportLimit : callLimit} per hour). Admins are unlimited.`
			}
		],
		isError: true
	};
}

const geoDraw = {
	name: 'geo_draw',
	description:
		'Draw markers, circles, polylines and polygons on a MilitärNews geo map. Returns a shareable geo URL. Requires admin or an active Max pass.',
	schema: z.object({
		shapes: z.array(shape).min(1).max(50),
		center: z.object({ lat: z.number(), lng: z.number() }).optional(),
		zoom: z.number().min(1).max(20).optional()
	}),
	async run(caller: Caller, args: z.infer<typeof this.schema>) {
		const denied = await guard(caller, 'export');
		if (denied) return denied;
		const first = args.shapes[0];
		const center =
			args.center ??
			('lat' in first
				? { lat: first.lat, lng: first.lng }
				: { lat: first.points[0][0], lng: first.points[0][1] });
		const url = `${SITE}/geo?draw=${encode({ center, zoom: args.zoom ?? 8, shapes: args.shapes })}`;
		return {
			content: [
				{
					type: 'text' as const,
					text: `Open this map in geo (${args.shapes.length} shapes): ${url}`
				}
			]
		};
	}
};

const chartsCreate = {
	name: 'charts_create',
	description:
		'Create a MilitärNews-style chart from labels and series. Returns an SVG data URL. Requires admin or an active Max pass.',
	schema: z.object({
		title: z.string().min(1).max(120),
		subtitle: z.string().max(160).optional(),
		type: z.enum(['bar', 'line']),
		labels: z.array(z.string().max(40)).min(1).max(40),
		series: z
			.array(z.object({ name: z.string().max(40), values: z.array(z.number()).min(1).max(40) }))
			.min(1)
			.max(8),
		orientation: z.enum(['landscape', 'portrait']).optional()
	}),
	async run(caller: Caller, args: z.infer<typeof this.schema>) {
		const denied = await guard(caller, 'export');
		if (denied) return denied;
		const svg = chartSvg({ ...args, orientation: args.orientation ?? 'landscape' });
		const url = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
		return { content: [{ type: 'text' as const, text: `Chart ready: ${args.title}\n${url}` }] };
	}
};

const mcpUsage = {
	name: 'mcp_usage',
	description: 'Show your remaining MCP usage this hour.',
	schema: z.object({}),
	async run(caller: Caller) {
		const { calls, exports, callLimit, exportLimit } = await usage(caller);
		return {
			content: [
				{
					type: 'text' as const,
					text: `Tool calls: ${calls}/${callLimit === Infinity ? 'unlimited' : callLimit}\nExports: ${exports}/${exportLimit === Infinity ? 'unlimited' : exportLimit}`
				}
			]
		};
	}
};

export const TOOLS = [geoDraw, chartsCreate, mcpUsage];
