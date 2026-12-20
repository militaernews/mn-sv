/** Geolocating one footage frame with a user's own provider key. */
import { isAiProvider, providerMeta, type AiProvider } from '#lib/ai/providers.js';
import { extractJson, normalizeAnalysis, type GeoAnalysis } from '#lib/ai/geolocate.js';
import { GEO_SYSTEM_PROMPT, geoUserPrompt } from '#lib/ai/prompt.js';
import { keyFor, loadKeys, touchKey } from './keys.js';
import { answerText, buildVisionCall, providerError } from './providers.js';

/** A failure the endpoint can report: status, a stable code, a readable reason. */
export class AiError extends Error {
	constructor(
		readonly status: number,
		readonly code: string,
		message: string
	) {
		super(message);
		this.name = 'AiError';
	}
}

/** Base64 of a downscaled frame is a few hundred kB; anything near this is abuse. */
export const MAX_IMAGE_CHARS = 4_000_000;

const WINDOW_MS = 5 * 60_000;
const MAX_CALLS = 8;
const calls = new Map<string, number[]>();

/** A small in-memory brake per account, so a stuck client cannot loop on a key.
 * (Per instance only - it is a guard, not an account quota.) */
export function takeCall(subject: string, now = Date.now()): boolean {
	const recent = (calls.get(subject) ?? []).filter((at) => now - at < WINDOW_MS);
	if (recent.length >= MAX_CALLS) {
		calls.set(subject, recent);
		return false;
	}
	recent.push(now);
	calls.set(subject, recent);
	return true;
}

/** Forget the limiter's history; tests start from a clean window. */
export function resetCalls(): void {
	calls.clear();
}

export interface GeolocateInput {
	image?: unknown;
	hint?: unknown;
	provider?: unknown;
	model?: unknown;
}

export interface GeolocateResult {
	provider: AiProvider;
	model: string;
	analysis: GeoAnalysis;
	/** Epoch milliseconds of the answer. */
	at: number;
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** Run one analysis: pick provider and model, spend the stored key, parse the answer. */
export async function geolocate(subject: string, input: GeolocateInput): Promise<GeolocateResult> {
	const image = text(input.image);
	if (!image.startsWith('data:image/')) {
		throw new AiError(400, 'invalid-image', 'Send an image as a data URL');
	}
	if (image.length > MAX_IMAGE_CHARS) {
		throw new AiError(413, 'image-too-large', 'The image is too large');
	}

	const stored = await loadKeys(subject);
	const wanted = isAiProvider(input.provider) ? input.provider : undefined;
	// Without an explicit choice the key used last wins, then the newest.
	const preferred = [...stored].sort(
		(a, b) => (b.lastUsedAt ?? b.updatedAt) - (a.lastUsedAt ?? a.updatedAt)
	)[0];
	const provider = wanted ?? preferred?.provider;
	if (!provider) {
		throw new AiError(400, 'no-key', 'Add an API key in your profile first');
	}
	const saved = await keyFor(subject, provider);
	if (!saved) throw new AiError(400, 'no-key', `No ${provider} key is stored`);

	if (!takeCall(subject)) {
		throw new AiError(429, 'too-many-requests', 'Too many analyses; wait a few minutes');
	}

	const model = text(input.model) || saved.model || providerMeta(provider)?.defaultModel || '';
	if (!model) throw new AiError(400, 'no-model', 'Choose a model');
	const call = buildVisionCall(provider, saved.key, {
		image,
		system: GEO_SYSTEM_PROMPT,
		user: geoUserPrompt(text(input.hint)),
		model
	});

	let response: Response;
	try {
		response = await fetch(call.url, {
			method: 'POST',
			headers: { 'content-type': 'application/json', ...call.headers },
			body: JSON.stringify(call.body),
			signal: AbortSignal.timeout(90_000)
		});
	} catch {
		throw new AiError(504, 'provider-unreachable', `Could not reach ${provider}`);
	}
	const payload: unknown = await response.json().catch(() => null);
	if (!response.ok) {
		const reason = providerError(provider, response.status, payload);
		if (response.status === 401 || response.status === 403) {
			throw new AiError(401, 'key-rejected', reason);
		}
		if (response.status === 402) throw new AiError(402, 'provider-credit', reason);
		if (response.status === 429) throw new AiError(429, 'provider-rate-limited', reason);
		throw new AiError(502, 'provider-error', reason);
	}

	const answer = answerText(provider, payload);
	const analysis = answer ? normalizeAnalysis(extractJson(answer)) : null;
	if (!analysis) {
		throw new AiError(502, 'unusable-answer', `${provider} returned no usable analysis`);
	}
	// A key that answered works; the stamp is best-effort and never fails the call.
	void touchKey(subject, provider).catch(() => {});
	return { provider, model, analysis, at: Date.now() };
}
