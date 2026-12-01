/** Server side of the admin console: the one admin guard, failure-isolated
 * section loading and the GitHub figures shown on the overview.
 *
 * The guard is the only place the console decides who is an admin, so a
 * reworked rights model only has to change `isAdmin` below.
 */
import { fail, type ActionFailure, type RequestEvent } from '@sveltejs/kit';
import { requireAdmin } from '../billing/admin.js';
import { BackendError, backendConfigured } from '../core/backend.js';
import { redact } from '../core/errorLog.js';
import type { AdminActionResult, Section } from '#lib/admin/section.js';

/** Admin pages are personal and live: never cache them anywhere but nowhere. */
export const ADMIN_CACHE_CONTROL = 'private, no-store';

type GuardEvent = Pick<RequestEvent, 'request' | 'cookies' | 'setHeaders'>;

/** Throw 403 unless the request comes from an admin, and mark the response private. */
export function guardAdmin(event: GuardEvent): void {
	requireAdmin(event.request, event.cookies);
	try {
		event.setHeaders({ 'cache-control': ADMIN_CACHE_CONTROL });
	} catch {
		// setHeaders throws if the header was already set by another load.
	}
}

/** Wrap form actions so they run only for admins and tag each result with the
 * action's name, so the page shows it next to the right form (also without JS).
 * Actions skip layout loads, so every action needs this even though the layout
 * already guards the pages. */
export function adminActions<
	E extends GuardEvent,
	A extends Record<
		string,
		(event: E) => Promise<AdminActionResult | ActionFailure<AdminActionResult>>
	>
>(actions: A): A {
	const wrapped: Record<string, (event: E) => Promise<unknown>> = {};
	for (const [name, action] of Object.entries(actions)) {
		wrapped[name] = async (event: E) => {
			guardAdmin(event);
			const result = await action(event);
			if ('data' in result && 'status' in result) {
				result.data.action = name;
				return result;
			}
			return { ...result, action: name };
		};
	}
	return wrapped as A;
}

/** A readable, secret-free reason for a failed backend call. */
export function describeFailure(err: unknown): string {
	if (!backendConfigured() && err instanceof Error && /API_BASE_URL/.test(err.message)) {
		return 'API_BASE_URL is not configured';
	}
	if (err instanceof BackendError) {
		const status = err.detail.status;
		if (typeof status === 'number')
			return `${err.detail.method} ${err.detail.path}: HTTP ${status}`;
		return `${err.detail.method} ${err.detail.path}: no answer`;
	}
	if (err instanceof Error) {
		if (err.name === 'TimeoutError') return 'Timed out';
		return String(redact(err.message)).slice(0, 200);
	}
	return 'Unknown error';
}

/** Run one section's loader; a failure becomes `{ ok: false }` instead of failing the page. */
export async function section<T>(work: () => Promise<T> | T): Promise<Section<T>> {
	try {
		return { ok: true, data: await work() };
	} catch (err) {
		return { ok: false, error: describeFailure(err) };
	}
}

/** Shorthand for action results the console renders as a status line. */
export const actionOk = (message: string, value?: string): AdminActionResult => ({
	ok: true,
	message,
	...(value ? { value } : {})
});

export const actionFail = (
	status: number,
	message: string,
	value?: string
): ActionFailure<AdminActionResult> =>
	fail(status, { ok: false, message, ...(value ? { value } : {}) });

/** Run a backend write; a failure turns into a 502 the form can show. */
export async function backendWrite(
	work: () => Promise<unknown>,
	failureMessage = 'adminActionBackendFailed'
): Promise<ActionFailure<AdminActionResult> | null> {
	try {
		await work();
		return null;
	} catch (err) {
		return actionFail(502, failureMessage, describeFailure(err));
	}
}

export interface GithubStats {
	stars: number;
	forks: number;
	issues: number;
}

/** Public repository figures; throws when GitHub does not answer. */
export async function readGithubStats(): Promise<GithubStats> {
	const response = await fetch('https://api.github.com/repos/militaernews/mn-sv', {
		headers: process.env.GITHUB_TOKEN
			? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
			: {},
		signal: AbortSignal.timeout(5_000)
	});
	if (!response.ok) throw new Error(`GitHub: HTTP ${response.status}`);
	const repo = (await response.json()) as Record<string, number | undefined>;
	return {
		stars: repo.stargazers_count ?? 0,
		forks: repo.forks_count ?? 0,
		issues: repo.open_issues_count ?? 0
	};
}
