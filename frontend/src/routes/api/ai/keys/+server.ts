import { json } from '@sveltejs/kit';
import { requireSignedIn } from '#lib/server/auth/viewer.js';
import { isAiProvider } from '#lib/ai/providers.js';
import { loadKeys, removeKey, storeKey } from '#lib/server/ai/keys.js';
import { testKey } from '#lib/server/ai/providers.js';

export const prerender = false;

/** The signed-in person's AI provider keys - masked hints, never a key. */
export async function GET({ locals, setHeaders }) {
	const viewer = requireSignedIn(locals);
	setHeaders({ 'cache-control': 'private, no-store' });
	try {
		return json({ keys: await loadKeys(viewer.id!) });
	} catch {
		return json({ error: 'unavailable', keys: [] }, { status: 503 });
	}
}

/** Link one provider: the key is encrypted before it is stored, and only its
 * masked hint is ever sent back. The provider check is best-effort: a saved
 * key is useful even when the provider cannot be reached right now. */
export async function POST({ request, locals, setHeaders }) {
	const viewer = requireSignedIn(locals);
	const body = (await request.json().catch(() => null)) as {
		provider?: unknown;
		key?: unknown;
		model?: unknown;
	} | null;
	if (!body || !isAiProvider(body.provider)) {
		return json({ error: 'unknown-provider' }, { status: 400 });
	}
	const key = typeof body.key === 'string' ? body.key.trim() : '';
	if (key.length < 10 || key.length > 500 || /\s/.test(key)) {
		return json({ error: 'invalid-key' }, { status: 400 });
	}
	const model = typeof body.model === 'string' ? body.model.trim().slice(0, 200) : '';
	try {
		await storeKey(viewer.id!, body.provider, key, model);
	} catch {
		return json({ error: 'unavailable' }, { status: 503 });
	}
	const check = await testKey(body.provider, key);
	setHeaders({ 'cache-control': 'private, no-store' });
	return json({
		ok: true,
		verified: check.ok,
		status: check.status ?? null,
		keys: await loadKeys(viewer.id!).catch(() => [])
	});
}

export async function DELETE({ url, locals }) {
	const viewer = requireSignedIn(locals);
	const provider = url.searchParams.get('provider') ?? '';
	if (!isAiProvider(provider)) {
		return json({ error: 'unknown-provider' }, { status: 400 });
	}
	try {
		await removeKey(viewer.id!, provider);
		return json({ ok: true, keys: await loadKeys(viewer.id!) });
	} catch {
		return json({ error: 'unavailable' }, { status: 503 });
	}
}
