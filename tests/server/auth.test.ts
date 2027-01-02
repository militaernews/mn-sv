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
	const params = new URLSearchParams({
		id: '7',
		first_name: 'Ana',
		auth_date: String(Math.floor(Date.now() / 1000))
	});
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

test('a session is renewed only when less than half of it is left', async () => {
	const { createSession, renewSession, readSession } = await import('#lib/server/auth/auth.js');
	process.env.SESSION_SECRET = 'test-secret';
	const store = new Map<string, string>();
	const cookies = {
		get: (name: string) => store.get(name),
		set: (name: string, value: string) => store.set(name, value),
		delete: (name: string) => store.delete(name)
	};
	createSession(cookies as never, { sub: '42', name: 'Ana', provider: 'telegram' });
	const fresh = readSession(cookies as never)!;
	expect(renewSession(cookies as never, fresh)).toBe(false);
	const old = { ...fresh, exp: Date.now() + 5 * 86_400_000 };
	expect(renewSession(cookies as never, old)).toBe(true);
	expect(readSession(cookies as never)!.exp).toBeGreaterThan(Date.now() + 29 * 86_400_000);
});

test('stale telegram logins are refused', async () => {
	const { createHash, createHmac } = await import('node:crypto');
	const { verifyTelegramLogin } = await import('#lib/server/auth/auth.js');
	const token = 'test-bot-token';
	process.env.TELEGRAM_BOT_TOKEN = token;
	const old = Math.floor(Date.now() / 1000) - 2 * 86_400;
	const params = new URLSearchParams({ id: '7', auth_date: String(old) });
	const check = [...params.entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([k, v]) => `${k}=${v}`)
		.join('\n');
	const secret = createHash('sha256').update(token).digest();
	params.set('hash', createHmac('sha256', secret).update(check).digest('hex'));
	expect(verifyTelegramLogin(params)).toBeNull();
	delete process.env.TELEGRAM_BOT_TOKEN;
});

test('the bot-signed login query verifies (cross-language golden)', async () => {
	// Built by mn_core::auth::telegram_login_query (Rust) with the token
	// "test-token": if either side changes the scheme, this fails.
	const { verifyTelegramLogin } = await import('#lib/server/auth/auth.js');
	process.env.TELEGRAM_BOT_TOKEN = 'test-token';
	const params = new URLSearchParams(
		'auth_date=1797450000&id=123456789&username=test_user&hash=ac81ea1da10a9449fb0eb8bf8c74fc193bf58e217e7190e8eb2c74f421b0f5b1'
	);
	expect(verifyTelegramLogin(params, 1797450000 * 1000)?.sub).toBe('123456789');
	expect(verifyTelegramLogin(params, (1797450000 + 2 * 86_400) * 1000)).toBeNull();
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
	const fresh = String(Math.floor(Date.now() / 1000));
	const named = verifyTelegramLogin(signed({ id: '7', username: 'ana_news', auth_date: fresh }));
	expect(named).toMatchObject({ sub: '7', username: 'ana_news' });
	const unnamed = verifyTelegramLogin(signed({ id: '7', first_name: 'Ana', auth_date: fresh }));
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

test('Google logins use PKCE and a state that is consumed once', async () => {
	const { createHash } = await import('node:crypto');
	const { startGoogleLogin, takeGoogleVerifier, verifyGoogleState } =
		await import('#lib/server/auth/auth.js');
	process.env.GOOGLE_CLIENT_ID = 'client';
	process.env.GOOGLE_REDIRECT_URI = 'https://site.example/auth/google/callback';
	const store = new Map<string, string>();
	const cookies = {
		get: (name: string) => store.get(name),
		set: (name: string, value: string) => void store.set(name, value),
		delete: (name: string) => void store.delete(name)
	};
	const url = new URL(startGoogleLogin(cookies as never));
	const state = url.searchParams.get('state')!;
	expect(url.searchParams.get('code_challenge_method')).toBe('S256');
	const verifier = store.get('mn-oauth-verifier')!;
	expect(url.searchParams.get('code_challenge')).toBe(
		createHash('sha256').update(verifier).digest('base64url')
	);
	expect(verifyGoogleState(cookies as never, 'wrong')).toBe(false);
	// A failed check still consumes the state.
	expect(verifyGoogleState(cookies as never, state)).toBe(false);
	expect(takeGoogleVerifier(cookies as never)).toBe(verifier);
	expect(takeGoogleVerifier(cookies as never)).toBeNull();
	delete process.env.GOOGLE_CLIENT_ID;
	delete process.env.GOOGLE_REDIRECT_URI;
});

test('a Google email only counts once Google has verified it', async () => {
	const { googleIdentity } = await import('#lib/server/auth/auth.js');
	expect(
		googleIdentity({ sub: '1', name: 'Ana', email: 'ana@example.com', email_verified: true })
	).toEqual({
		sub: '1',
		name: 'Ana',
		provider: 'google',
		email: 'ana@example.com',
		firstName: 'Ana'
	});
	// given_name wins over splitting the display name.
	expect(googleIdentity({ sub: '1', name: 'Ana Maria', given_name: 'Ana' })?.firstName).toBe('Ana');
	// An unverified address could belong to someone else, e.g. an admin.
	expect(googleIdentity({ sub: '2', email: 'admin@example.com', email_verified: false })).toEqual({
		sub: '2',
		name: 'Google user',
		provider: 'google'
	});
	expect(googleIdentity({ sub: '3', email: 'admin@example.com' })?.email).toBeUndefined();
	expect(googleIdentity({ email: 'a@example.com', email_verified: true })).toBeNull();
	expect(googleIdentity(null)).toBeNull();
	expect(
		googleIdentity({ sub: '4', name: 'Ada', picture: 'https://lh3.googleusercontent.com/a/ada' })
			?.picture
	).toBe('https://lh3.googleusercontent.com/a/ada');
	// Only https avatars are kept.
	expect(
		googleIdentity({ sub: '4', name: 'Ada', picture: 'javascript:alert(1)' })?.picture
	).toBeUndefined();
	expect(
		googleIdentity({ sub: '4', name: 'Ada', picture: 'http://example.com/a.jpg' })?.picture
	).toBeUndefined();
});

test('telegram logins keep a profile photo when one is set', async () => {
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
	const fresh = String(Math.floor(Date.now() / 1000));
	const withPhoto = verifyTelegramLogin(
		signed({
			id: '7',
			first_name: 'Ana',
			photo_url: 'https://t.me/i/userpic/320/ana.jpg',
			auth_date: fresh
		})
	);
	expect(withPhoto?.picture).toBe('https://t.me/i/userpic/320/ana.jpg');
	const withoutPhoto = verifyTelegramLogin(
		signed({ id: '7', first_name: 'Ana', auth_date: fresh })
	);
	expect(withoutPhoto && 'picture' in withoutPhoto).toBe(false);
	delete process.env.TELEGRAM_BOT_TOKEN;

	process.env.SESSION_SECRET = 'secret';
	const sign = (user: object) => {
		const body = Buffer.from(JSON.stringify(user)).toString('base64url');
		const signature = createHmac('sha256', 'secret').update(body).digest('base64url');
		return `${body}.${signature}`;
	};
	const exp = Date.now() + 60_000;
	const legacy = verifySession(sign({ sub: '7', name: 'Ana', provider: 'telegram', exp }));
	expect(legacy && 'picture' in legacy).toBe(false);
	const badPicture = verifySession(
		sign({ sub: '7', name: 'Ana', provider: 'telegram', picture: 'data:image/png;base64,x', exp })
	);
	expect(badPicture).not.toBeNull();
	expect(badPicture && 'picture' in badPicture).toBe(false);
	const good = verifySession(
		sign({ sub: '7', name: 'Ana', provider: 'telegram', picture: 'https://t.me/a.jpg', exp })
	);
	expect(good?.picture).toBe('https://t.me/a.jpg');
	delete process.env.SESSION_SECRET;
});
