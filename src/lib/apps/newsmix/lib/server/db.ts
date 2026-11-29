// @ts-nocheck - migrated from the standalone Newsmix app.
// src/lib/server/db.ts
// Real deployments use Postgres. With MOCK_MODE=true the app uses an in-memory PGlite database
// seeded with throwaway users, so login/session flows can be tested without any infrastructure.
import { drizzle as drizzlePg } from 'drizzle-orm/postgres-js';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { PGlite } from '@electric-sql/pglite';
import postgres from 'postgres';
const env = process.env;
import * as schema from './schema';
import mockSchema from '#mix/../drizzle/0001_amusing_tag.sql?raw';

export const mockMode = env.MOCK_MODE === 'true';

async function createDb() {
	if (mockMode) {
		const pglite = new PGlite();
		for (const statement of mockSchema.split('--> statement-breakpoint')) {
			const sql = statement.trim();
			if (sql) await pglite.exec(sql);
		}
		// Empty stand-ins for the production materialized views used by /network.
		await pglite.exec(
			'create table citation_edges (citing_id bigint, cited_id bigint, weight integer)'
		);
		await pglite.exec('create table channel_stats (channel_id bigint, posts integer)');
		const db = drizzlePglite(pglite, { schema });
		await db.insert(schema.users).values([
			{
				id: 'mock-admin',
				email: 'admin@mock.local',
				telegramId: 1,
				username: 'mock_admin',
				isAdmin: true
			},
			{
				id: 'mock-user',
				email: 'user@mock.local',
				telegramId: 2,
				username: 'mock_user',
				isAdmin: false
			}
		]);
		return db;
	}
	const client = postgres(env.DATABASE_URL || 'postgresql://localhost:5432/mix_sv');
	return drizzlePg(client, { schema });
}

export const db = await createDb();
