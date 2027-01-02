/** Proxy the signed-in Telegram user's profile photo, so the browser never sees the bot token. */
const TIMEOUT = 5000;

async function bot<T>(token: string, method: string, body: unknown, signal: AbortSignal) {
	const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(body),
		signal
	});
	if (!response.ok) return null;
	const data = (await response.json().catch(() => null)) as { ok?: boolean; result?: T } | null;
	return data?.ok ? (data.result ?? null) : null;
}

export async function GET({ locals, setHeaders }) {
	const viewer = locals.viewer;
	const token = process.env.TELEGRAM_BOT_TOKEN ?? '';
	const uid = viewer.provider === 'telegram' ? (viewer.sub ?? '') : '';
	if (!viewer.signedIn || !token || !/^\d+$/.test(uid)) return new Response(null, { status: 404 });

	const signal = AbortSignal.timeout(TIMEOUT);
	try {
		const photos = await bot<{ photos?: { file_id?: unknown }[][] }>(
			token,
			'getUserProfilePhotos',
			{ user_id: Number(uid), limit: 1 },
			signal
		);
		const sizes = photos?.photos?.[0];
		const fileId = Array.isArray(sizes) && sizes.length ? sizes.at(-1)?.file_id : null;
		if (typeof fileId !== 'string' || !fileId) return new Response(null, { status: 404 });

		const file = await bot<{ file_path?: unknown }>(token, 'getFile', { file_id: fileId }, signal);
		const path = typeof file?.file_path === 'string' ? file.file_path : '';
		if (!/^[\w./-]+$/.test(path) || path.includes('..')) return new Response(null, { status: 404 });

		const image = await fetch(`https://api.telegram.org/file/bot${token}/${path}`, { signal });
		if (!image.ok) return new Response(null, { status: 404 });
		const bytes = await image.arrayBuffer();
		if (!bytes.byteLength || bytes.byteLength > 2_000_000) {
			return new Response(null, { status: 404 });
		}
		setHeaders({
			'content-type': image.headers.get('content-type') ?? 'image/jpeg',
			'cache-control': 'private, max-age=3600'
		});
		return new Response(bytes);
	} catch {
		return new Response(null, { status: 404 });
	}
}
