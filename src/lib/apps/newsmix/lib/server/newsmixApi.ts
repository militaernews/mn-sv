// @ts-nocheck - migrated from the standalone Newsmix app.
/** Concrete data operations for Newsmix. Hosted deployments call fixed REST
 * endpoints on the server data API; local/mock deployments use Drizzle directly. */
import { db } from './db';
import {
	sources,
	bloats,
	destinations,
	accounts,
	pendingEdits,
	pendingCreations,
	users,
	sessions,
	files
} from './schema';
import { eq, and, sql, ilike } from 'drizzle-orm';

const env = process.env;
const useRest = () => Boolean(env.MN_DATA_API_URL && !env.DATABASE_URL && env.MOCK_MODE !== 'true');

const KEYS: Record<string, string> = {
	channelid: 'channelId',
	channelname: 'channelName',
	displayname: 'displayName',
	avatarfileid: 'avatarFileId',
	isactive: 'isActive',
	isspread: 'isSpread',
	destinationname: 'destinationName',
	accountname: 'accountName',
	accountid: 'accountId',
	apiid: 'apiId',
	groupid: 'groupId',
	sourcechannelname: 'sourceChannelName',
	sourceavatar: 'sourceAvatar',
	userusername: 'userUsername',
	avatarfileid2: 'avatarFileId',
	avatarfilekey: 'avatarFileKey',
	createdat: 'createdAt',
	reviewedat: 'reviewedAt',
	reviewedby: 'reviewedBy',
	telegramid: 'telegramId',
	isadmin: 'isAdmin',
	userid: 'userId',
	expiresat: 'expiresAt',
	filename: 'fileName',
	contenttype: 'contentType',
	sizebytes: 'sizeBytes',
	uploadedby: 'uploadedBy',
	uploadedat: 'uploadedAt',
	channelid2: 'channelId'
};

function camel(row: any): any {
	if (!row || typeof row !== 'object') return row;
	const out: any = {};
	for (const [key, value] of Object.entries(row)) {
		const mapped = KEYS[key] ?? key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
		out[mapped] = value;
	}
	return out;
}

async function call(
	method: string,
	path: string,
	query: Record<string, unknown> = {},
	body?: unknown
) {
	const url = new URL(`${env.MN_DATA_API_URL}${path}`);
	for (const [key, value] of Object.entries(query)) {
		if (value !== undefined && value !== null && value !== '')
			url.searchParams.set(key, String(value));
	}
	const response = await fetch(url, {
		method,
		headers: {
			'content-type': 'application/json',
			authorization: `Bearer ${env.TELEGRAM_BOT_TOKEN ?? ''}`
		},
		body: body === undefined ? undefined : JSON.stringify(body),
		signal: AbortSignal.timeout(15_000)
	});
	if (!response.ok) throw new Error(`Newsmix data API ${method} ${path}: ${response.status}`);
	return response.json();
}

export async function listSources(
	options: { name?: string; bias?: string; active?: boolean; id?: number } = {}
) {
	if (useRest()) return (await call('GET', '/newsmix/sources', options)).sources.map(camel);
	let query: any = db.select().from(sources);
	const conditions = [];
	if (options.name) conditions.push(ilike(sources.channelName, `%${options.name}%`));
	if (options.bias) conditions.push(eq(sources.bias, options.bias));
	if (options.active) conditions.push(eq(sources.isActive, true));
	if (options.id) conditions.push(eq(sources.channelId, options.id));
	if (conditions.length) query = query.where(and(...conditions));
	return query.orderBy(sources.channelName);
}

export async function getSource(id: number) {
	if (useRest()) {
		const rows = await listSources({ id });
		return rows[0] ?? null;
	}
	return (await db.select().from(sources).where(eq(sources.channelId, id)).limit(1))[0] ?? null;
}

export async function listSourcesByIds(ids: number[]) {
	if (!ids.length) return [];
	if (useRest()) {
		const all = (await call('GET', '/newsmix/sources')).sources.map(camel);
		const wanted = new Set(ids.map(Number));
		return all.filter((row: any) => wanted.has(Number(row.channelId)));
	}
	const rows = await db.select().from(sources);
	return rows.filter((row: any) => ids.map(Number).includes(Number(row.channelId)));
}

export async function getChannelDetail(id: number) {
	if (useRest()) return (await listSources({ id }))[0] ?? null;
	return (
		(
			await db
				.select({
					channelId: sources.channelId,
					channelName: sources.channelName,
					displayName: sources.displayName,
					username: sources.username,
					bias: sources.bias,
					invite: sources.invite,
					description: sources.description,
					rating: sources.rating,
					isActive: sources.isActive,
					isSpread: sources.isSpread,
					avatarFileId: sources.avatar,
					destinationName: destinations.name,
					accountName: accounts.name
				})
				.from(sources)
				.leftJoin(destinations, eq(sources.destination, destinations.channelId))
				.leftJoin(accounts, eq(sources.apiId, accounts.accountId))
				.where(eq(sources.channelId, id))
				.limit(1)
		)[0] ?? null
	);
}

export async function insertSource(values: any) {
	if (useRest()) return call('POST', '/newsmix/source', {}, values);
	return db.insert(sources).values(values);
}

export async function updateSource(id: number, values: any) {
	if (useRest()) return call('PATCH', '/newsmix/source', {}, { id, ...values });
	return db.update(sources).set(values).where(eq(sources.channelId, id));
}

export async function listDestinations() {
	if (useRest()) return (await call('GET', '/newsmix/destinations')).destinations.map(camel);
	return db.select().from(destinations);
}

export async function getAccount(id: number) {
	if (useRest()) return camel((await call('GET', '/newsmix/account', { id })).account);
	return (await db.select().from(accounts).where(eq(accounts.accountId, id)).limit(1))[0] ?? null;
}

export async function getBloats(channelId: number): Promise<string[]> {
	if (useRest()) return (await call('GET', '/newsmix/bloats', { channelId })).patterns;
	return (await db.select().from(bloats).where(eq(bloats.channelId, channelId))).map(
		(row: any) => row.pattern
	);
}

export async function replaceBloats(channelId: number, patterns: string[]) {
	if (useRest()) return call('POST', '/newsmix/bloats', {}, { channelId, patterns });
	await db.delete(bloats).where(eq(bloats.channelId, channelId));
	if (patterns.length) {
		await db.insert(bloats).values(patterns.map((pattern) => ({ channelId, pattern })));
	}
}

export async function listFiles(query: { id?: string; key?: string; ids?: string[] }) {
	if (useRest()) return (await call('GET', '/newsmix/files', query)).files.map(camel);
	if (query.key) return db.select().from(files).where(eq(files.key, query.key));
	if (query.ids?.length) return db.select().from(files).where(eq(files.id, query.ids[0]));
	return [];
}

export async function insertFile(values: any) {
	if (useRest()) {
		await call('POST', '/newsmix/file', {}, values);
		return { id: values.id };
	}
	return db.insert(files).values(values);
}

export async function deleteFile(id: string) {
	if (useRest()) return call('DELETE', '/newsmix/file', { id });
	return db.delete(files).where(eq(files.id, id));
}

export async function getUser(query: { id?: string; telegramId?: number; email?: string }) {
	if (useRest()) return camel((await call('GET', '/newsmix/user', query)).user);
	const key = query.telegramId ? 'telegramId' : query.email ? 'email' : 'id';
	const value = query.telegramId ?? query.email ?? query.id;
	if (!value) return null;
	return (
		(
			await db
				.select()
				.from(users)
				.where(eq((users as any)[key], value))
				.limit(1)
		)[0] ?? null
	);
}

export async function insertUser(values: any) {
	if (useRest()) return call('POST', '/newsmix/user', {}, values);
	return db.insert(users).values(values);
}

export async function updateUser(id: string, values: any) {
	if (useRest()) return call('PATCH', '/newsmix/user', {}, { id, ...values });
	return db.update(users).set(values).where(eq(users.id, id));
}

export async function getSession(id: string) {
	if (useRest()) {
		const result = await call('GET', '/newsmix/session', { id });
		return result.session ? { session: camel(result.session), user: camel(result.user) } : null;
	}
	const result = await db
		.select({ user: users, session: sessions })
		.from(sessions)
		.innerJoin(users, eq(sessions.userId, users.id))
		.where(eq(sessions.id, id));
	return result[0] ?? null;
}

export async function insertSession(values: any) {
	if (useRest()) return call('POST', '/newsmix/session', {}, values);
	return db.insert(sessions).values(values);
}

export async function deleteSession(id: string) {
	if (useRest()) return call('DELETE', '/newsmix/session', { id });
	return db.delete(sessions).where(eq(sessions.id, id));
}

function nestSubmission(row: any) {
	const item = camel(row);
	return {
		...item,
		avatarFile: item.avatarFileKey ? { id: item.avatarFileId, key: item.avatarFileKey } : null
	};
}

function nestPendingEdit(row: any) {
	const item = camel(row);
	return {
		edit: item,
		source: {
			channelId: item.channelId,
			channelName: item.sourceChannelName,
			avatar: item.sourceAvatar
		},
		user: { id: item.userId, username: item.userUsername },
		editAvatarFile: item.avatarFileKey ? { id: item.avatarFileId, key: item.avatarFileKey } : null
	};
}

function nestPendingCreation(row: any) {
	const item = camel(row);
	return {
		creation: item,
		user: { id: item.userId, username: item.userUsername },
		avatarFile: item.avatarFileKey ? { id: item.avatarFileId, key: item.avatarFileKey } : null
	};
}

export async function listPending(userId?: string, status = 'pending') {
	if (useRest()) {
		const result = await call('GET', '/newsmix/pending', { userId, status });
		return {
			edits: result.edits.map(nestPendingEdit),
			creations: result.creations.map(nestPendingCreation)
		};
	}
	const edits = await db
		.select({ edit: pendingEdits, source: sources, user: users, editAvatarFile: files })
		.from(pendingEdits)
		.innerJoin(sources, eq(pendingEdits.channelId, sources.channelId))
		.innerJoin(users, eq(pendingEdits.userId, users.id))
		.leftJoin(files, eq(pendingEdits.avatar, files.id))
		.where(
			userId
				? and(eq(pendingEdits.userId, userId), eq(pendingEdits.status, status))
				: eq(pendingEdits.status, status)
		);
	const creations = await db
		.select({ creation: pendingCreations, user: users, avatarFile: files })
		.from(pendingCreations)
		.innerJoin(users, eq(pendingCreations.userId, users.id))
		.leftJoin(files, eq(pendingCreations.avatar, files.id))
		.where(
			userId
				? and(eq(pendingCreations.userId, userId), eq(pendingCreations.status, status))
				: eq(pendingCreations.status, status)
		);
	return { edits, creations };
}

export async function listSubmissions(userId: string) {
	if (useRest()) {
		const result = await call('GET', '/newsmix/submissions', { userId });
		return {
			creations: result.creations.map(nestSubmission),
			edits: result.edits.map(nestSubmission)
		};
	}
	const creations = await db
		.select({ creation: pendingCreations, avatarFile: files })
		.from(pendingCreations)
		.leftJoin(files, eq(pendingCreations.avatar, files.id))
		.where(eq(pendingCreations.userId, userId));
	const edits = await db
		.select({ edit: pendingEdits, avatarFile: files })
		.from(pendingEdits)
		.leftJoin(files, eq(pendingEdits.avatar, files.id))
		.where(eq(pendingEdits.userId, userId));
	return {
		creations: creations.map((row: any) => ({ ...row.creation, avatarFile: row.avatarFile })),
		edits: edits.map((row: any) => ({ ...row.edit, avatarFile: row.avatarFile }))
	};
}

export async function getPendingEdit(id: number, userId?: string) {
	if (useRest()) {
		const result = await call('GET', '/newsmix/pending', { userId, status: 'all' });
		return result.edits.map(camel).find((row: any) => Number(row.id) === id) ?? null;
	}
	const rows = await db.select().from(pendingEdits).where(eq(pendingEdits.id, id)).limit(1);
	return rows[0] ?? null;
}

export async function getPendingEditForUser(channelId: number, userId: string) {
	if (useRest()) {
		const result = await call('GET', '/newsmix/pending', { userId, status: 'pending' });
		return (
			result.edits
				.map(camel)
				.find((row: any) => Number(row.channelid ?? row.channelId) === channelId) ?? null
		);
	}
	const rows = await db
		.select()
		.from(pendingEdits)
		.where(
			and(
				eq(pendingEdits.channelId, channelId),
				eq(pendingEdits.userId, userId),
				eq(pendingEdits.status, 'pending')
			)
		)
		.limit(1);
	return rows[0] ?? null;
}

export async function getPendingCreation(id: number, userId?: string) {
	if (useRest()) {
		const result = await call('GET', '/newsmix/pending', { userId, status: 'all' });
		return result.creations.map(camel).find((row: any) => Number(row.id) === id) ?? null;
	}
	const rows = await db.select().from(pendingCreations).where(eq(pendingCreations.id, id)).limit(1);
	return rows[0] ?? null;
}

export async function insertPendingEdit(values: any) {
	if (useRest()) return call('POST', '/newsmix/pending-edit', {}, values);
	return db.insert(pendingEdits).values(values);
}

export async function updatePendingEdit(id: number, values: any) {
	if (useRest()) return call('PATCH', '/newsmix/pending-edit', {}, { id, ...values });
	return db.update(pendingEdits).set(values).where(eq(pendingEdits.id, id));
}

export async function deletePendingEdit(id: number) {
	if (useRest()) return call('DELETE', '/newsmix/pending-edit', { id });
	return db.delete(pendingEdits).where(eq(pendingEdits.id, id));
}

export async function insertPendingCreation(values: any) {
	if (useRest()) return call('POST', '/newsmix/pending-creation', {}, values);
	return db.insert(pendingCreations).values(values);
}

export async function updatePendingCreation(id: number, values: any) {
	if (useRest()) return call('PATCH', '/newsmix/pending-creation', {}, { id, ...values });
	return db.update(pendingCreations).set(values).where(eq(pendingCreations.id, id));
}

export async function deletePendingCreation(id: number) {
	if (useRest()) return call('DELETE', '/newsmix/pending-creation', { id });
	return db.delete(pendingCreations).where(eq(pendingCreations.id, id));
}

export async function network() {
	if (useRest()) {
		const result = await call('GET', '/newsmix/network');
		return {
			channels: result.channels.map(camel),
			edges: result.edges.map((edge: any) => ({
				citing_id: edge.citingid ?? edge.citing_id,
				cited_id: edge.citedid ?? edge.cited_id,
				weight: edge.weight
			})),
			stats: result.stats.map((row: any) => ({
				channel_id: row.channelid ?? row.channel_id,
				posts: row.posts
			}))
		};
	}
	const [channels, edgeResult, statResult] = await Promise.all([
		db.select().from(sources).where(eq(sources.isActive, true)),
		db.execute(sql`select citing_id, cited_id, weight from citation_edges`),
		db.execute(sql`select channel_id, posts from channel_stats`)
	]);
	return { channels, edges: edgeResult.rows ?? edgeResult, stats: statResult.rows ?? statResult };
}
