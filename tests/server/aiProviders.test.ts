import { afterEach, describe, expect, test } from 'bun:test';
import {
	answerText,
	buildVisionCall,
	providerError,
	splitDataUrl,
	testKey
} from '#lib/server/ai/providers.js';

const IMAGE = `data:image/jpeg;base64,${Buffer.from('fake-jpeg-bytes').toString('base64')}`;
const input = { image: IMAGE, system: 'SYS', user: 'USER', model: 'test-model' };

let server: ReturnType<typeof Bun.serve> | undefined;
afterEach(() => {
	server?.stop(true);
	server = undefined;
});

describe('splitDataUrl', () => {
	test('splits a supported image', () => {
		const { mediaType, base64 } = splitDataUrl(IMAGE);
		expect(mediaType).toBe('image/jpeg');
		expect(base64).toBe(Buffer.from('fake-jpeg-bytes').toString('base64'));
	});

	test('normalises the jpg alias', () => {
		expect(splitDataUrl('data:image/jpg;base64,AAAA').mediaType).toBe('image/jpeg');
	});

	test('rejects anything that is not a base64 image', () => {
		expect(() => splitDataUrl('data:text/plain;base64,AAAA')).toThrow();
		expect(() => splitDataUrl('data:image/svg+xml;base64,AAAA')).toThrow();
		expect(() => splitDataUrl('https://example.com/a.jpg')).toThrow();
		expect(() => splitDataUrl('')).toThrow();
	});
});

describe('buildVisionCall', () => {
	test('openrouter uses chat completions with the image as a data URL', () => {
		const call = buildVisionCall('openrouter', 'secret', input);
		expect(call.url).toBe('https://openrouter.ai/api/v1/chat/completions');
		expect(call.headers.authorization).toBe('Bearer secret');
		const body = call.body as any;
		expect(body.model).toBe('test-model');
		expect(body.messages[0]).toEqual({ role: 'system', content: 'SYS' });
		expect(body.messages[1].content[1]).toEqual({
			type: 'image_url',
			image_url: { url: IMAGE }
		});
	});

	test('openai uses the same shape without OpenRouter headers', () => {
		const call = buildVisionCall('openai', 'secret', input);
		expect(call.url).toBe('https://api.openai.com/v1/chat/completions');
		expect(call.headers['x-title']).toBeUndefined();
		// Newer models only accept max_completion_tokens and the default temperature.
		const body = call.body as any;
		expect(body.max_completion_tokens).toBe(16_000);
		expect(body.max_tokens).toBeUndefined();
		expect(body.temperature).toBeUndefined();
	});

	test('openrouter limits the answer without setting a temperature', () => {
		const body = buildVisionCall('openrouter', 'secret', input).body as any;
		expect(body.max_tokens).toBe(16_000);
		expect(body.temperature).toBeUndefined();
	});

	test('anthropic sends a base64 source block and the version header', () => {
		const call = buildVisionCall('anthropic', 'secret', input);
		expect(call.url).toBe('https://api.anthropic.com/v1/messages');
		expect(call.headers).toMatchObject({
			'x-api-key': 'secret',
			'anthropic-version': '2023-06-01'
		});
		const body = call.body as any;
		expect(body.system).toBe('SYS');
		expect(body.messages[0].content[0]).toEqual({
			type: 'image',
			source: {
				type: 'base64',
				media_type: 'image/jpeg',
				data: Buffer.from('fake-jpeg-bytes').toString('base64')
			}
		});
	});

	test('google puts the model in the path and the image inline', () => {
		const call = buildVisionCall('google', 'secret', input);
		expect(call.url).toBe(
			'https://generativelanguage.googleapis.com/v1beta/models/test-model:generateContent'
		);
		expect(call.headers['x-goog-api-key']).toBe('secret');
		const body = call.body as any;
		expect(body.system_instruction.parts[0].text).toBe('SYS');
		expect(body.contents[0].parts[1].inline_data.mime_type).toBe('image/jpeg');
	});

	test('a deployment can point a provider at a proxy', () => {
		process.env.OPENAI_BASE_URL = 'http://proxy.local/v1/';
		const call = buildVisionCall('openai', 'secret', input);
		expect(call.url).toBe('http://proxy.local/v1/chat/completions');
	});
});

describe('answerText', () => {
	test('reads each provider shape', () => {
		expect(answerText('openai', { choices: [{ message: { content: ' hi ' } }] })).toBe('hi');
		expect(
			answerText('openrouter', {
				choices: [
					{
						message: {
							content: [
								{ type: 'text', text: 'a' },
								{ type: 'text', text: 'b' }
							]
						}
					}
				]
			})
		).toBe('ab');
		expect(
			answerText('anthropic', {
				content: [
					{ type: 'text', text: 'one' },
					{ type: 'tool_use' },
					{ type: 'text', text: 'two' }
				]
			})
		).toBe('one\ntwo');
		expect(
			answerText('google', { candidates: [{ content: { parts: [{ text: 'x' }, { text: 'y' }] } }] })
		).toBe('xy');
	});

	test('returns null for empty or broken answers', () => {
		expect(answerText('openai', null)).toBeNull();
		expect(answerText('openai', {})).toBeNull();
		expect(answerText('anthropic', { content: [] })).toBeNull();
		expect(answerText('google', { candidates: [] })).toBeNull();
	});
});

describe('providerError', () => {
	test('extracts the provider message', () => {
		expect(providerError('openai', 401, { error: { message: 'Incorrect API key' } })).toBe(
			'openai answered 401: Incorrect API key'
		);
		expect(providerError('google', 400, { error: { message: 'API key not valid' } })).toContain(
			'API key not valid'
		);
	});

	test('stays short and never needs a payload', () => {
		const long = providerError('anthropic', 500, { error: { message: 'x'.repeat(1000) } });
		expect(long.length).toBeLessThan(400);
		expect(providerError('openai', 502, null)).toBe('openai answered 502');
	});
});

describe('testKey', () => {
	test('reports a good key, a refused one and an unreachable provider', async () => {
		server = Bun.serve({
			port: 0,
			hostname: '127.0.0.1',
			fetch(request) {
				const good = request.headers.get('authorization') === 'Bearer good';
				return new Response('{}', { status: good ? 200 : 401 });
			}
		});
		process.env.OPENAI_BASE_URL = `http://127.0.0.1:${server.port}`;
		expect(await testKey('openai', 'good')).toEqual({ ok: true });
		expect(await testKey('openai', 'bad')).toEqual({ ok: false, status: 401 });

		process.env.OPENAI_BASE_URL = 'http://127.0.0.1:1';
		expect(await testKey('openai', 'good')).toEqual({ ok: false });
	});
});
