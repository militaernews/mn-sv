/** One vision request per AI provider, and the answer back out.
 *
 * The four APIs differ only in envelope: every call sends the same system
 * prompt, a user turn and one image, and every answer is text containing JSON.
 * Base URLs can be overridden with <PROVIDER>_BASE_URL, which lets a
 * deployment use a proxy and lets the tests point at a local fake.
 */
import type { AiProvider } from '#lib/ai/providers.js';

export interface VisionInput {
	/** data: URL of the frame, already re-encoded by the browser. */
	image: string;
	system: string;
	user: string;
	model: string;
}

export interface ProviderCall {
	url: string;
	headers: Record<string, string>;
	body: unknown;
}

/** Longest answer we ask for; a full analysis fits comfortably. */
const MAX_TOKENS = 4096;

function base(provider: AiProvider): string {
	const env = process.env;
	const value =
		provider === 'openrouter'
			? env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1'
			: provider === 'anthropic'
				? env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com'
				: provider === 'google'
					? env.GOOGLE_AI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta'
					: env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
	return value.replace(/\/+$/, '');
}

/** A data URL split into its media type and base64 payload. */
export function splitDataUrl(dataUrl: string): { mediaType: string; base64: string } {
	const match = /^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
	if (!match) throw new Error('unsupported image');
	return {
		mediaType: match[1] === 'image/jpg' ? 'image/jpeg' : match[1],
		base64: match[2]
	};
}

/** The provider's request for one frame. */
export function buildVisionCall(
	provider: AiProvider,
	key: string,
	input: VisionInput
): ProviderCall {
	const { mediaType, base64 } = splitDataUrl(input.image);
	if (provider === 'anthropic') {
		return {
			url: `${base(provider)}/v1/messages`,
			headers: {
				'x-api-key': key,
				'anthropic-version': '2023-06-01'
			},
			body: {
				model: input.model,
				max_tokens: MAX_TOKENS,
				system: input.system,
				messages: [
					{
						role: 'user',
						content: [
							{ type: 'image', source: { type: 'base64', media_type: mediaType, data: base64 } },
							{ type: 'text', text: input.user }
						]
					}
				]
			}
		};
	}
	if (provider === 'google') {
		return {
			url: `${base(provider)}/models/${encodeURIComponent(input.model)}:generateContent`,
			headers: { 'x-goog-api-key': key },
			body: {
				system_instruction: { parts: [{ text: input.system }] },
				contents: [
					{
						role: 'user',
						parts: [{ text: input.user }, { inline_data: { mime_type: mediaType, data: base64 } }]
					}
				],
				generationConfig: { temperature: 0.2, maxOutputTokens: MAX_TOKENS }
			}
		};
	}
	// OpenRouter and OpenAI share the chat-completions shape.
	return {
		url: `${base(provider)}/chat/completions`,
		headers: {
			authorization: `Bearer ${key}`,
			...(provider === 'openrouter' ? { 'x-title': 'MilitärNews GEO' } : {})
		},
		body: {
			model: input.model,
			// Newer OpenAI models reject max_tokens and a custom temperature;
			// OpenRouter normalises the classic fields for every model it routes.
			...(provider === 'openai'
				? { max_completion_tokens: MAX_TOKENS }
				: { temperature: 0.2, max_tokens: MAX_TOKENS }),
			messages: [
				{ role: 'system', content: input.system },
				{
					role: 'user',
					content: [
						{ type: 'text', text: input.user },
						{ type: 'image_url', image_url: { url: input.image } }
					]
				}
			]
		}
	};
}

/** The answer text inside a provider's response, or null when it is missing. */
export function answerText(provider: AiProvider, payload: unknown): string | null {
	const data = payload as Record<string, any> | null;
	if (!data || typeof data !== 'object') return null;
	if (provider === 'anthropic') {
		const blocks = Array.isArray(data.content) ? data.content : [];
		const text = blocks
			.filter((block: any) => block?.type === 'text' && typeof block.text === 'string')
			.map((block: any) => block.text)
			.join('\n');
		return text.trim() || null;
	}
	if (provider === 'google') {
		const parts = data.candidates?.[0]?.content?.parts;
		const text = (Array.isArray(parts) ? parts : [])
			.map((part: any) => (typeof part?.text === 'string' ? part.text : ''))
			.join('');
		return text.trim() || null;
	}
	const content = data.choices?.[0]?.message?.content;
	if (typeof content === 'string') return content.trim() || null;
	if (Array.isArray(content)) {
		const text = content
			.map((part: any) => (typeof part?.text === 'string' ? part.text : ''))
			.join('');
		return text.trim() || null;
	}
	return null;
}

/** A short, readable reason from an error response - never the request or key. */
export function providerError(provider: AiProvider, status: number, payload: unknown): string {
	const data = payload as Record<string, any> | null;
	const raw =
		data?.error?.message ??
		(typeof data?.error === 'string' ? data.error : null) ??
		data?.message ??
		data?.error?.[0]?.message;
	const detail = typeof raw === 'string' ? raw.trim().slice(0, 300) : '';
	return `${provider} answered ${status}${detail ? `: ${detail}` : ''}`;
}

/** A cheap authenticated call that tells whether a key is usable.
 * Only the status is kept: it is all the UI shows. */
export async function testKey(
	provider: AiProvider,
	key: string
): Promise<{ ok: boolean; status?: number }> {
	const url =
		provider === 'openrouter'
			? `${base(provider)}/key`
			: provider === 'anthropic'
				? `${base(provider)}/v1/models`
				: provider === 'google'
					? `${base(provider)}/models`
					: `${base(provider)}/models`;
	const headers: Record<string, string> =
		provider === 'anthropic'
			? { 'x-api-key': key, 'anthropic-version': '2023-06-01' }
			: provider === 'google'
				? { 'x-goog-api-key': key }
				: { authorization: `Bearer ${key}` };
	try {
		const response = await fetch(url, { headers, signal: AbortSignal.timeout(8_000) });
		return response.ok ? { ok: true } : { ok: false, status: response.status };
	} catch {
		return { ok: false };
	}
}
