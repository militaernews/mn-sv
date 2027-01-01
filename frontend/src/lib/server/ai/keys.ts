/** Storing BYOK provider keys.
 *
 * Keys are encrypted with AES-256-GCM before they reach the data API, so the
 * database only holds ciphertext. The encryption secret comes from
 * AI_KEY_SECRET, falling back to the session secret the site already has.
 * Rotating that secret makes old keys undecryptable - they must be re-entered.
 */
import { createCipheriv, createDecipheriv } from 'node:crypto';
import { deleteAiKey, getAiKey, listAiKeys, markAiKeyUsed, saveAiKey } from '../data/dataApi.js';
import { currentModel, type AiKeySummary, type AiProvider } from '#lib/ai/providers.js';

const VERSION = 'v1';

export function keySecret(): string {
	const secret =
		process.env.AI_KEY_SECRET || process.env.SESSION_SECRET || process.env.TELEGRAM_BOT_TOKEN;
	if (!secret) throw new Error('AI key storage needs a server secret');
	return secret;
}

/** A stable 32-byte key from the configured secret. */
function encryptionKey(): Buffer {
	return new Bun.CryptoHasher('sha256').update(`mn-ai-keys:${VERSION}:${keySecret()}`).digest();
}

export function encryptKey(plain: string): string {
	const iv = Buffer.from(crypto.getRandomValues(new Uint8Array(12)));
	const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
	const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
	return [
		VERSION,
		iv.toString('base64url'),
		cipher.getAuthTag().toString('base64url'),
		encrypted.toString('base64url')
	].join('.');
}

export function decryptKey(stored: string): string {
	const [version, iv, tag, data] = stored.split('.');
	if (version !== VERSION || !iv || !tag || !data) throw new Error('unknown stored key format');
	try {
		const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(iv, 'base64url'));
		decipher.setAuthTag(Buffer.from(tag, 'base64url'));
		return Buffer.concat([
			decipher.update(Buffer.from(data, 'base64url')),
			decipher.final()
		]).toString('utf8');
	} catch {
		throw new Error('the stored key cannot be decrypted; enter it again');
	}
}

/** The part of a key that is safe to show: a short prefix and the last four. */
export function maskKey(key: string): string {
	const trimmed = key.trim();
	if (trimmed.length <= 10) return '…';
	return `${trimmed.slice(0, 6)}…${trimmed.slice(-4)}`;
}

/** What the browser may see of the stored keys, without any key material. */
export async function loadKeys(subject: string): Promise<AiKeySummary[]> {
	const keys = await listAiKeys(subject);
	return keys.map((row) => ({ ...row, model: currentModel(row.provider, row.model) }));
}

export async function storeKey(
	subject: string,
	provider: AiProvider,
	key: string,
	model: string
): Promise<void> {
	await saveAiKey({ subject, provider, key: encryptKey(key), hint: maskKey(key), model });
}

export function removeKey(subject: string, provider: AiProvider): Promise<void> {
	return deleteAiKey(subject, provider);
}

export function touchKey(subject: string, provider: AiProvider): Promise<void> {
	return markAiKeyUsed(subject, provider);
}

/** The decrypted key of one provider, or null when none is stored. */
export async function keyFor(
	subject: string,
	provider: AiProvider
): Promise<{ key: string; model: string } | null> {
	const row = await getAiKey(subject, provider);
	if (!row) return null;
	return { key: decryptKey(row.key), model: currentModel(provider, row.model) };
}
