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
import { and, eq, ilike, inArray, sql, type SQL } from 'drizzle-orm';

const env = process.env;
// On hosted deployments always use the data API, even if a DATABASE_URL is
// present in the environment (a local Postgres there is unreachable).
export const useRest = () =>
	env.MOCK_MODE !== 'true' && (Boolean(env.MN_DATA_API_URL) || Boolean(env.VERCEL));

type Row = Record<string, unknown>;

export interface SourceRow {
	channelId: number;
	channelName: string;
	displayName: string | null;
	username: string | null;
	bias: string | null;
	/** Content language(s), e.g. "German" or "German/English". */
	language: string | null;
	invite: string | null;
	avatarFileId: string | null;
	/** Drizzle's source row exposes the avatar column under its schema name. */
	avatar?: string | null;
	apiId?: number | null;
	destination?: number | null;
	detailId?: number | null;
	description: string | null;
	rating: number | null;
	isActive: boolean | null;
	isSpread: boolean | null;
	destinationName?: string | null;
	accountName?: string | null;
}
export interface FileRow {
	id: string;
	key: string;
	fileName: string;
	contentType: string;
	sizeBytes: number;
	uploadedBy: string;
	uploadedAt?: string | Date;
}
export interface UserRow {
	id: string;
	email: string | null;
	telegramId: number | null;
	username: string | null;
	picture: string | null;
	isAdmin: boolean;
	createdAt: string | Date;
}
export interface SessionRow {
	id: string;
	userId: string;
	expiresAt: string | Date;
}
export interface PendingEditRow {
	id: number;
	channelId: number | null;
	userId: string;
	channelName: string | null;
	username: string | null;
	bias: string | null;
	invite: string | null;
	avatar: string | null;
	bloats: string | null;
	status: string;
	createdAt: string | Date;
	reviewedAt: string | Date | null;
	reviewedBy: string | null;
}
export interface PendingCreationRow {
	id: number;
	userId: string;
	channelId: number | null;
	channelName: string;
	username: string;
	bias: string;
	invite: string | null;
	avatar: string | null;
	bloats: string | null;
	status: string;
	createdAt: string | Date;
	reviewedAt: string | Date | null;
	reviewedBy: string | null;
}
export interface AvatarFile {
	id: string;
	key: string;
}
export interface PendingEditView {
	edit: PendingEditRow;
	source: { channelId: number; channelName: string | null; avatar: string | null };
	user: { id: string; username: string | null };
	editAvatarFile: AvatarFile | null;
}
export interface PendingCreationView {
	creation: PendingCreationRow;
	user: { id: string; username: string | null };
	avatarFile: AvatarFile | null;
}
export interface NetworkGraph {
	channels: SourceRow[];
	edges: { citing_id: number; cited_id: number; weight: number }[];
	stats: { channel_id: number; posts: number }[];
}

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
	uploadedat: 'uploadedAt'
};

/** The backend returns lowercased column names; map them to camelCase. */
function camel<T>(row: Row): T {
	const out: Row = {};
	for (const [key, value] of Object.entries(row)) {
		const mapped =
			KEYS[key] ?? key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
		out[mapped] = value;
	}
	return out as T;
}

async function call<T>(method: string, path: string, query: Row = {}, body?: unknown): Promise<T> {
	const base = env.MN_DATA_API_URL?.replace(/\/$/, '');
	// A hosted deploy without this variable must say so instead of falling back
	// to a local Postgres that does not exist there.
	if (!base) throw new Error('MN_DATA_API_URL is not configured');
	const url = new URL(`${base}${path}`);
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
	return (await response.json()) as T;
}

function avatarFile(row: Row): AvatarFile | null {
	const id = row.avatarFileId ?? row.avatarfileid;
	const key = row.avatarFileKey ?? row.avatarfilekey;
	return key ? { id: String(id ?? ''), key: String(key) } : null;
}

export async function listSources(
	options: { name?: string; bias?: string; active?: boolean; id?: number } = {}
): Promise<SourceRow[]> {
	if (useRest()) {
		const result = await call<{ sources: Row[] }>('GET', '/newsmix/sources', options);
		return result.sources.map((row) => camel<SourceRow>(row));
	}
	const conditions: SQL[] = [];
	if (options.name) conditions.push(ilike(sources.channelName, `%${options.name}%`));
	if (options.bias) conditions.push(eq(sources.bias, options.bias));
	if (options.active) conditions.push(eq(sources.isActive, true));
	if (options.id) conditions.push(eq(sources.channelId, options.id));
	const query = conditions.length
		? db
				.select()
				.from(sources)
				.where(and(...conditions))
		: db.select().from(sources);
	return (await query.orderBy(sources.channelName)) as unknown as SourceRow[];
}

export async function getSource(id: number): Promise<SourceRow | null> {
	if (useRest()) return (await listSources({ id }))[0] ?? null;
	return (
		((await db.select().from(sources).where(eq(sources.channelId, id)).limit(1))[0] as unknown as
			SourceRow | undefined) ?? null
	);
}

export async function listSourcesByIds(ids: number[]): Promise<SourceRow[]> {
	if (!ids.length) return [];
	if (useRest()) {
		const wanted = new Set(ids);
		return (await listSources()).filter((row) => wanted.has(Number(row.channelId)));
	}
	return (await db
		.select()
		.from(sources)
		.where(inArray(sources.channelId, ids))) as unknown as SourceRow[];
}

export async function getChannelDetail(id: number): Promise<SourceRow | null> {
	if (useRest()) return (await listSources({ id }))[0] ?? null;
	const rows = (await db
		.select({
			channelId: sources.channelId,
			channelName: sources.channelName,
			displayName: sources.displayName,
			username: sources.username,
			bias: sources.bias,
			language: sources.language,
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
		.limit(1)) as unknown as SourceRow[];
	return rows[0] ?? null;
}

export async function insertSource(values: Record<string, unknown>): Promise<void> {
	if (useRest()) return call<void>('POST', '/newsmix/source', {}, values);
	await db.insert(sources).values(values as never);
}

export async function updateSource(id: number, values: Record<string, unknown>): Promise<void> {
	if (useRest()) return call<void>('PATCH', '/newsmix/source', {}, { id, ...values });
	await db
		.update(sources)
		.set(values as never)
		.where(eq(sources.channelId, id));
}

export async function listDestinations(): Promise<
	{ channelId: number; name: string; groupId: number | null; footer: string | null }[]
> {
	if (useRest()) {
		const result = await call<{ destinations: Row[] }>('GET', '/newsmix/destinations');
		return result.destinations.map((row) =>
			camel<{ channelId: number; name: string; groupId: number | null; footer: string | null }>(row)
		);
	}
	return (await db.select().from(destinations)) as unknown as {
		channelId: number;
		name: string;
		groupId: number | null;
		footer: string | null;
	}[];
}

export async function getAccount(
	id: number
): Promise<{ accountId: number; apiId: number; name: string } | null> {
	if (useRest()) {
		const result = await call<{ account: Row | null }>('GET', '/newsmix/account', { id });
		return result.account ? camel(result.account) : null;
	}
	return (
		((await db.select().from(accounts).where(eq(accounts.accountId, id)).limit(1))[0] as
			{ accountId: number; apiId: number; name: string } | undefined) ?? null
	);
}

export async function getBloats(channelId: number): Promise<string[]> {
	if (useRest())
		return (await call<{ patterns: string[] }>('GET', '/newsmix/bloats', { channelId })).patterns;
	return (await db.select().from(bloats).where(eq(bloats.channelId, channelId))).map(
		(row) => row.pattern
	);
}

export async function replaceBloats(channelId: number, patterns: string[]): Promise<void> {
	if (useRest()) return call<void>('POST', '/newsmix/bloats', {}, { channelId, patterns });
	await db.delete(bloats).where(eq(bloats.channelId, channelId));
	if (patterns.length)
		await db.insert(bloats).values(patterns.map((pattern) => ({ channelId, pattern })));
}

export async function listFiles(query: {
	id?: string;
	key?: string;
	ids?: string[];
}): Promise<FileRow[]> {
	if (useRest()) {
		const result = await call<{ files: Row[] }>('GET', '/newsmix/files', query);
		return result.files.map((row) => camel<FileRow>(row));
	}
	if (query.key) {
		return (await db.select().from(files).where(eq(files.key, query.key))) as unknown as FileRow[];
	}
	if (query.ids?.length) {
		return (await db
			.select()
			.from(files)
			.where(inArray(files.id, query.ids))) as unknown as FileRow[];
	}
	return [];
}

export async function insertFile(values: FileRow): Promise<{ id: string }> {
	if (useRest()) {
		await call<void>('POST', '/newsmix/file', {}, values);
		return { id: values.id };
	}
	await db.insert(files).values(values as never);
	return { id: values.id };
}

export async function deleteFile(id: string): Promise<void> {
	if (useRest()) return call<void>('DELETE', '/newsmix/file', { id });
	await db.delete(files).where(eq(files.id, id));
}

export async function getUser(query: {
	id?: string;
	telegramId?: number;
	email?: string;
}): Promise<UserRow | null> {
	if (useRest()) {
		const result = await call<{ user: Row | null }>('GET', '/newsmix/user', query);
		return result.user ? camel<UserRow>(result.user) : null;
	}
	const condition = query.telegramId
		? eq(users.telegramId, query.telegramId)
		: query.email
			? eq(users.email, query.email)
			: query.id
				? eq(users.id, query.id)
				: undefined;
	if (!condition) return null;
	return (
		((await db.select().from(users).where(condition).limit(1))[0] as UserRow | undefined) ?? null
	);
}

export async function insertUser(values: Record<string, unknown>): Promise<void> {
	if (useRest()) return call<void>('POST', '/newsmix/user', {}, values);
	await db.insert(users).values(values as never);
}

export async function updateUser(id: string, values: Record<string, unknown>): Promise<void> {
	if (useRest()) return call<void>('PATCH', '/newsmix/user', {}, { id, ...values });
	await db
		.update(users)
		.set(values as never)
		.where(eq(users.id, id));
}

export async function getSession(
	id: string
): Promise<{ session: SessionRow; user: UserRow } | null> {
	if (useRest()) {
		const result = await call<{ session: Row | null; user: Row | null }>(
			'GET',
			'/newsmix/session',
			{ id }
		);
		if (!result.session || !result.user) return null;
		return { session: camel<SessionRow>(result.session), user: camel<UserRow>(result.user) };
	}
	const rows = (await db
		.select({ user: users, session: sessions })
		.from(sessions)
		.innerJoin(users, eq(sessions.userId, users.id))
		.where(eq(sessions.id, id))) as unknown as { session: SessionRow; user: UserRow }[];
	return rows[0] ?? null;
}

export async function insertSession(values: SessionRow): Promise<void> {
	if (useRest()) return call<void>('POST', '/newsmix/session', {}, values);
	await db.insert(sessions).values(values as never);
}

export async function deleteSession(id: string): Promise<void> {
	if (useRest()) return call<void>('DELETE', '/newsmix/session', { id });
	await db.delete(sessions).where(eq(sessions.id, id));
}

function nestPendingEdit(row: Row): PendingEditView {
	const edit = camel<PendingEditRow>(row);
	return {
		edit,
		source: {
			channelId: Number(row.channelid ?? edit.channelId),
			channelName: String(row.sourcechannelname ?? ''),
			avatar: (row.sourceavatar as string | null) ?? null
		},
		user: { id: edit.userId, username: (row.userusername as string | null) ?? null },
		editAvatarFile: avatarFile(row)
	};
}

function nestPendingCreation(row: Row): PendingCreationView {
	const creation = camel<PendingCreationRow>(row);
	return {
		creation,
		user: { id: creation.userId, username: (row.userusername as string | null) ?? null },
		avatarFile: avatarFile(row)
	};
}

export async function listPending(
	userId?: string,
	status = 'pending'
): Promise<{ edits: PendingEditView[]; creations: PendingCreationView[] }> {
	if (useRest()) {
		const result = await call<{ edits: Row[]; creations: Row[] }>('GET', '/newsmix/pending', {
			userId,
			status
		});
		return {
			edits: result.edits.map(nestPendingEdit),
			creations: result.creations.map(nestPendingCreation)
		};
	}
	const filter = (column: 'userId' | 'status') =>
		userId
			? and(eq(pendingEdits[column], userId), eq(pendingEdits.status, status))
			: eq(pendingEdits.status, status);
	const edits = (await db
		.select({ edit: pendingEdits, source: sources, user: users, editAvatarFile: files })
		.from(pendingEdits)
		.innerJoin(sources, eq(pendingEdits.channelId, sources.channelId))
		.innerJoin(users, eq(pendingEdits.userId, users.id))
		.leftJoin(files, eq(pendingEdits.avatar, files.id))
		.where(filter('userId'))) as unknown as PendingEditView[];
	const creations = (await db
		.select({ creation: pendingCreations, user: users, avatarFile: files })
		.from(pendingCreations)
		.innerJoin(users, eq(pendingCreations.userId, users.id))
		.leftJoin(files, eq(pendingCreations.avatar, files.id))
		.where(
			userId
				? and(eq(pendingCreations.userId, userId), eq(pendingCreations.status, status))
				: eq(pendingCreations.status, status)
		)) as unknown as PendingCreationView[];
	return { edits, creations };
}

export async function listSubmissions(userId: string): Promise<{
	creations: (PendingCreationRow & { avatarFile: AvatarFile | null })[];
	edits: (PendingEditRow & { avatarFile: AvatarFile | null })[];
}> {
	if (useRest()) {
		const result = await call<{ creations: Row[]; edits: Row[] }>('GET', '/newsmix/submissions', {
			userId
		});
		return {
			creations: result.creations.map((row) => ({
				...camel<PendingCreationRow>(row),
				avatarFile: avatarFile(row)
			})),
			edits: result.edits.map((row) => ({
				...camel<PendingEditRow>(row),
				avatarFile: avatarFile(row)
			}))
		};
	}
	const creations = (await db
		.select({ creation: pendingCreations, avatarFile: files })
		.from(pendingCreations)
		.leftJoin(files, eq(pendingCreations.avatar, files.id))
		.where(eq(pendingCreations.userId, userId))) as unknown as {
		creation: PendingCreationRow;
		avatarFile: AvatarFile | null;
	}[];
	const edits = (await db
		.select({ edit: pendingEdits, avatarFile: files })
		.from(pendingEdits)
		.leftJoin(files, eq(pendingEdits.avatar, files.id))
		.where(eq(pendingEdits.userId, userId))) as unknown as {
		edit: PendingEditRow;
		avatarFile: AvatarFile | null;
	}[];
	return {
		creations: creations.map((row) => ({ ...row.creation, avatarFile: row.avatarFile })),
		edits: edits.map((row) => ({ ...row.edit, avatarFile: row.avatarFile }))
	};
}

async function pendingRows(
	kind: 'edits' | 'creations',
	id: number,
	userId?: string
): Promise<Row | null> {
	const result = await call<{ edits: Row[]; creations: Row[] }>('GET', '/newsmix/pending', {
		userId,
		status: 'all'
	});
	return result[kind].find((row) => Number(row.id) === id) ?? null;
}

export async function getPendingEdit(id: number, userId?: string): Promise<PendingEditRow | null> {
	if (useRest()) {
		const row = await pendingRows('edits', id, userId);
		return row ? camel<PendingEditRow>(row) : null;
	}
	return (
		((await db.select().from(pendingEdits).where(eq(pendingEdits.id, id)).limit(1))[0] as
			PendingEditRow | undefined) ?? null
	);
}

export async function getPendingEditForUser(
	channelId: number,
	userId: string
): Promise<PendingEditRow | null> {
	if (useRest()) {
		const result = await call<{ edits: Row[] }>('GET', '/newsmix/pending', {
			userId,
			status: 'pending'
		});
		const row = result.edits.find(
			(candidate) => Number(candidate.channelid ?? candidate.channelId) === channelId
		);
		return row ? camel<PendingEditRow>(row) : null;
	}
	const rows = (await db
		.select()
		.from(pendingEdits)
		.where(
			and(
				eq(pendingEdits.channelId, channelId),
				eq(pendingEdits.userId, userId),
				eq(pendingEdits.status, 'pending')
			)
		)
		.limit(1)) as unknown as PendingEditRow[];
	return rows[0] ?? null;
}

export async function getPendingCreation(
	id: number,
	userId?: string
): Promise<PendingCreationRow | null> {
	if (useRest()) {
		const row = await pendingRows('creations', id, userId);
		return row ? camel<PendingCreationRow>(row) : null;
	}
	return (
		((await db.select().from(pendingCreations).where(eq(pendingCreations.id, id)).limit(1))[0] as
			PendingCreationRow | undefined) ?? null
	);
}

export async function insertPendingEdit(values: Record<string, unknown>): Promise<void> {
	if (useRest()) return call<void>('POST', '/newsmix/pending-edit', {}, values);
	await db.insert(pendingEdits).values(values as never);
}

export async function updatePendingEdit(
	id: number,
	values: Record<string, unknown>
): Promise<void> {
	if (useRest()) return call<void>('PATCH', '/newsmix/pending-edit', {}, { id, ...values });
	await db
		.update(pendingEdits)
		.set(values as never)
		.where(eq(pendingEdits.id, id));
}

export async function deletePendingEdit(id: number): Promise<void> {
	if (useRest()) return call<void>('DELETE', '/newsmix/pending-edit', { id });
	await db.delete(pendingEdits).where(eq(pendingEdits.id, id));
}

export async function insertPendingCreation(values: Record<string, unknown>): Promise<void> {
	if (useRest()) return call<void>('POST', '/newsmix/pending-creation', {}, values);
	await db.insert(pendingCreations).values(values as never);
}

export async function updatePendingCreation(
	id: number,
	values: Record<string, unknown>
): Promise<void> {
	if (useRest()) return call<void>('PATCH', '/newsmix/pending-creation', {}, { id, ...values });
	await db
		.update(pendingCreations)
		.set(values as never)
		.where(eq(pendingCreations.id, id));
}

export async function deletePendingCreation(id: number): Promise<void> {
	if (useRest()) return call<void>('DELETE', '/newsmix/pending-creation', { id });
	await db.delete(pendingCreations).where(eq(pendingCreations.id, id));
}

export async function network(): Promise<NetworkGraph> {
	if (useRest()) {
		const result = await call<{ channels: Row[]; edges: Row[]; stats: Row[] }>(
			'GET',
			'/newsmix/network'
		);
		return {
			channels: result.channels.map((row) => camel<SourceRow>(row)),
			edges: result.edges.map((edge) => ({
				citing_id: Number(edge.citingid ?? edge.citing_id),
				cited_id: Number(edge.citedid ?? edge.cited_id),
				weight: Number(edge.weight)
			})),
			stats: result.stats.map((row) => ({
				channel_id: Number(row.channelid ?? row.channel_id),
				posts: Number(row.posts)
			}))
		};
	}
	const [channels, edgeResult, statResult] = await Promise.all([
		db.select().from(sources).where(eq(sources.isActive, true)),
		db.execute(sql`select citing_id, cited_id, weight from citation_edges`),
		db.execute(sql`select channel_id, posts from channel_stats`)
	]);
	const asRows = <T>(result: unknown): T => {
		const value = result as { rows?: T };
		return (value.rows ?? result) as T;
	};
	return {
		channels: channels as unknown as SourceRow[],
		edges: asRows<NetworkGraph['edges']>(edgeResult),
		stats: asRows<NetworkGraph['stats']>(statResult)
	};
}
