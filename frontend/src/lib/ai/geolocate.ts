/** The structured answer of an AI geolocation, and its safe normalisation.
 *
 * A model's reply is untrusted input: it may be prose around the JSON, carry
 * out-of-range coordinates or invent fields. Normalising before anything
 * renders keeps a bad answer from breaking the map or the report.
 */

/** What a clue describes; unknown kinds from the model fall back to `other`. */
export const CLUE_KINDS = [
	'text',
	'architecture',
	'terrain',
	'vegetation',
	'infrastructure',
	'vehicles',
	'people',
	'culture',
	'weather',
	'other'
] as const;
export type ClueKind = (typeof CLUE_KINDS)[number];

export interface GeoCandidate {
	place: string;
	region: string | null;
	country: string | null;
	lat: number | null;
	lng: number | null;
	radiusKm: number | null;
	confidence: number;
	evidence: string[];
}

export interface GeoClue {
	kind: ClueKind;
	detail: string;
}

export interface GeoAnalysis {
	summary: string;
	confidence: number;
	candidates: GeoCandidate[];
	clues: GeoClue[];
	textFound: string[];
	timeEstimate: string | null;
	nextSteps: string[];
	caveats: string[];
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const asNumber = (value: unknown): number | null =>
	typeof value === 'number' && Number.isFinite(value) ? value : null;

const asText = (value: unknown): string =>
	typeof value === 'string' ? value.trim().slice(0, 2000) : '';

/** A capped list of non-empty, de-duplicated strings. */
function textList(value: unknown, max: number): string[] {
	if (!Array.isArray(value)) return [];
	const seen = new Set<string>();
	const out: string[] = [];
	for (const item of value) {
		const text = asText(item);
		if (!text || seen.has(text)) continue;
		seen.add(text);
		out.push(text);
		if (out.length >= max) break;
	}
	return out;
}

/** A coordinate in range, or null - a place may be named without one. */
function coordinate(value: unknown, limit: number): number | null {
	const number = asNumber(value);
	return number === null ? null : clamp(number, -limit, limit);
}

const confidence = (value: unknown): number => clamp(asNumber(value) ?? 0, 0, 1);

function candidate(value: unknown): GeoCandidate | null {
	if (!value || typeof value !== 'object') return null;
	const row = value as Record<string, unknown>;
	const place = asText(row.place);
	if (!place) return null;
	const lat = coordinate(row.lat, 90);
	const lng = coordinate(row.lng, 180);
	// One half of a pair is no location at all.
	const pair = lat !== null && lng !== null ? { lat, lng } : { lat: null, lng: null };
	const radius = asNumber(row.radiusKm);
	return {
		place,
		region: asText(row.region) || null,
		country: asText(row.country) || null,
		...pair,
		radiusKm: radius === null ? null : clamp(radius, 0.1, 500),
		confidence: confidence(row.confidence),
		evidence: textList(row.evidence, 6)
	};
}

function clue(value: unknown): GeoClue | null {
	if (!value || typeof value !== 'object') return null;
	const row = value as Record<string, unknown>;
	const detail = asText(row.detail);
	if (!detail) return null;
	const kind = CLUE_KINDS.includes(row.kind as ClueKind) ? (row.kind as ClueKind) : 'other';
	return { kind, detail };
}

/** The first JSON object in a model answer: it may fence it or wrap it in prose. */
export function extractJson(text: string): unknown | null {
	if (typeof text !== 'string') return null;
	const unfenced = text.replace(/```(?:json)?\s*([\s\S]*?)```/i, '$1').trim();
	const start = unfenced.indexOf('{');
	const end = unfenced.lastIndexOf('}');
	if (start < 0 || end <= start) return null;
	try {
		return JSON.parse(unfenced.slice(start, end + 1));
	} catch {
		return null;
	}
}

/** A model answer as a usable analysis, or null when nothing survived. */
export function normalizeAnalysis(value: unknown): GeoAnalysis | null {
	if (!value || typeof value !== 'object') return null;
	const row = value as Record<string, unknown>;
	const candidates = Array.isArray(row.candidates)
		? row.candidates
				.map(candidate)
				.filter((item): item is GeoCandidate => item !== null)
				.slice(0, 6)
		: [];
	const clues = Array.isArray(row.clues)
		? row.clues
				.map(clue)
				.filter((item): item is GeoClue => item !== null)
				.slice(0, 24)
		: [];
	const summary = asText(row.summary);
	const textFound = textList(row.textFound, 20);
	if (!summary && !candidates.length && !clues.length) return null;
	return {
		summary,
		confidence: confidence(row.confidence),
		candidates,
		clues,
		textFound,
		timeEstimate: asText(row.timeEstimate) || null,
		nextSteps: textList(row.nextSteps, 8),
		caveats: textList(row.caveats, 5)
	};
}

export interface ReportMeta {
	provider?: string;
	model?: string;
	mediaName?: string;
	at?: number;
}

const percent = (value: number) => `${Math.round(value * 100)}%`;

/** A copyable proof block in the spirit of a structured GEOINT submission:
 * coordinates, confidence, the evidence per candidate and the open questions. */
export function analysisMarkdown(analysis: GeoAnalysis, meta: ReportMeta = {}): string {
	const lines: string[] = ['# AI geolocation report', ''];
	const stamp = meta.at ? new Date(meta.at).toISOString().replace('T', ' ').slice(0, 16) : null;
	const facts = [
		meta.mediaName ? `Media: ${meta.mediaName}` : null,
		stamp ? `Analyzed: ${stamp} UTC` : null,
		meta.provider ? `Provider: ${meta.provider}${meta.model ? ` (${meta.model})` : ''}` : null,
		`Overall confidence: ${percent(analysis.confidence)}`
	].filter(Boolean);
	if (facts.length) lines.push(...facts.map((fact) => `- ${fact}`), '');
	if (analysis.summary) lines.push('## Summary', '', analysis.summary, '');

	if (analysis.candidates.length) {
		lines.push('## Candidate locations', '');
		for (const [index, item] of analysis.candidates.entries()) {
			const coords =
				item.lat !== null && item.lng !== null
					? `${item.lat.toFixed(4)}, ${item.lng.toFixed(4)}${item.radiusKm ? ` (±${item.radiusKm} km)` : ''}`
					: 'no coordinates';
			const where = [item.region, item.country].filter(Boolean).join(', ');
			lines.push(
				`### ${index + 1}. ${item.place}${where ? ` - ${where}` : ''}`,
				'',
				`- Coordinates: ${coords}`,
				`- Confidence: ${percent(item.confidence)}`
			);
			for (const evidence of item.evidence) lines.push(`- Evidence: ${evidence}`);
			lines.push('');
		}
	}

	if (analysis.clues.length) {
		lines.push('## Clues', '');
		for (const item of analysis.clues) lines.push(`- **${item.kind}**: ${item.detail}`);
		lines.push('');
	}
	if (analysis.textFound.length) {
		lines.push('## Text in the footage', '');
		for (const text of analysis.textFound) lines.push(`- ${text}`);
		lines.push('');
	}
	if (analysis.timeEstimate) lines.push('## Time estimate', '', analysis.timeEstimate, '');
	if (analysis.nextSteps.length) {
		lines.push('## Next checks', '');
		for (const step of analysis.nextSteps) lines.push(`- ${step}`);
		lines.push('');
	}
	if (analysis.caveats.length) {
		lines.push('## Caveats', '');
		for (const caveat of analysis.caveats) lines.push(`- ${caveat}`);
		lines.push('');
	}
	lines.push('---', 'Machine output - verify every coordinate before publishing.');
	return lines.join('\n');
}
