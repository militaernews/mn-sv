import { expect, test } from 'bun:test';

test('login sessions are signed and expire', async () => {
	const { createSession, readSession, clearSession, verifyTelegramLogin } =
		await import('#lib/server/auth/auth.js');
	process.env.SESSION_SECRET = 'test-secret';
	const store = new Map<string, string>();
	const cookies = {
		get: (name: string) => store.get(name),
		set: (name: string, value: string) => void store.set(name, value),
		delete: (name: string) => void store.delete(name)
	};
	expect(readSession(cookies as never)).toBeNull();
	createSession(cookies as never, { sub: '42', name: 'Ana', provider: 'google' });
	expect(readSession(cookies as never)?.name).toBe('Ana');
	store.set('mn-session', store.get('mn-session')!.slice(0, -2) + 'xx');
	expect(readSession(cookies as never)).toBeNull();
	clearSession(cookies as never);
	expect(readSession(cookies as never)).toBeNull();
	delete process.env.SESSION_SECRET;
});

test('telegram login callbacks are verified', async () => {
	const { createHash, createHmac } = await import('node:crypto');
	const { verifyTelegramLogin } = await import('#lib/server/auth/auth.js');
	const token = 'test-bot-token';
	const params = new URLSearchParams({ id: '7', first_name: 'Ana', auth_date: '1' });
	const check = [...params.entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([k, v]) => `${k}=${v}`)
		.join('\n');
	const secret = createHash('sha256').update(token).digest();
	params.set('hash', createHmac('sha256', secret).update(check).digest('hex'));
	process.env.TELEGRAM_BOT_TOKEN = token;
	expect(verifyTelegramLogin(params)?.sub).toBe('7');
	params.set('first_name', 'Other');
	expect(verifyTelegramLogin(params)).toBeNull();
	delete process.env.TELEGRAM_BOT_TOKEN;
});

test('telegram logins keep a valid username in the session', async () => {
	const { createHash, createHmac } = await import('node:crypto');
	const { verifyTelegramLogin, verifySession } = await import('#lib/server/auth/auth.js');
	const token = 'test-bot-token';
	const signed = (fields: Record<string, string>) => {
		const params = new URLSearchParams(fields);
		const check = [...params.entries()]
			.sort(([a], [b]) => a.localeCompare(b))
			.map(([k, v]) => `${k}=${v}`)
			.join('\n');
		const secret = createHash('sha256').update(token).digest();
		params.set('hash', createHmac('sha256', secret).update(check).digest('hex'));
		return params;
	};
	process.env.TELEGRAM_BOT_TOKEN = token;
	const named = verifyTelegramLogin(signed({ id: '7', username: 'ana_news', auth_date: '1' }));
	expect(named).toMatchObject({ sub: '7', username: 'ana_news' });
	const unnamed = verifyTelegramLogin(signed({ id: '7', first_name: 'Ana', auth_date: '1' }));
	expect(unnamed?.username).toBeUndefined();
	delete process.env.TELEGRAM_BOT_TOKEN;

	// Sessions from before usernames were stored still verify; invalid ones are dropped.
	process.env.SESSION_SECRET = 'secret';
	const sign = (user: object) => {
		const body = Buffer.from(JSON.stringify(user)).toString('base64url');
		const signature = createHmac('sha256', 'secret').update(body).digest('base64url');
		return `${body}.${signature}`;
	};
	const exp = Date.now() + 60_000;
	const old = verifySession(sign({ sub: '7', name: 'Ana', provider: 'telegram', exp }));
	expect(old?.sub).toBe('7');
	expect(old?.username).toBeUndefined();
	const bad = verifySession(
		sign({ sub: '7', name: 'Ana', provider: 'telegram', username: '<b>', exp })
	);
	expect(bad).not.toBeNull();
	expect(bad && 'username' in bad).toBe(false);
	delete process.env.SESSION_SECRET;
});
