/** Live audience figures for the MilitärNews channels.
 *
 * The Newsmix collector samples every channel's subscriber count and view rate
 * once an hour into the data API; the site reads the latest sample. When no
 * fresh sample exists, the count comes straight from Telegram
 * (`getChatMemberCount` works for any public channel). Citation figures are not
 * available either way, so they stay as a dated snapshot in `#lib/reach.js`.
 * Results are cached and fall back to the snapshot on failure.
 */

import { CHANNELS } from '#lib/projects.js';
import { REACH } from '#lib/reach.js';
import { cached } from '#lib/server/core/cache.js';
import { logError } from '#lib/server/core/errorLog.js';
import { getChannelStats } from '#lib/server/data/dataApi.js';

export interface ChannelReach {
	username: string;
	subscribers: number | null;
	/** Average views per post per subscriber, in percent (collector samples only). */
	err?: number | null;
	err24?: number | null;
}

export interface Reach {
	channels: ChannelReach[];
	/** Subscribers of the German flagship channel. */
	flagship: number;
	/** Sum over every channel with a known count. */
	network: number;
	/** ISO time of the live counts, or the snapshot date when Telegram was unavailable. */
	asOf: string;
	live: boolean;
}

/** Channels that live on Telegram (some entries link elsewhere, e.g. Instagram). */
export const TELEGRAM_CHANNELS = CHANNELS.filter((channel) => !channel.url).map(
	(channel) => channel.username
);

async function memberCount(token: string, username: string): Promise<number> {
	const url = `https://api.telegram.org/bot${token}/getChatMemberCount?chat_id=@${username}`;
	const response = await fetch(url, { signal: AbortSignal.timeout(4_000) });
	const data = (await response.json().catch(() => null)) as {
		ok?: boolean;
		result?: number;
		description?: string;
	} | null;
	if (!response.ok || !data?.ok || typeof data.result !== 'number')
		throw new Error(
			`getChatMemberCount @${username}: ${response.status} ${data?.description ?? ''}`
		);
	return data.result;
}

function snapshot(): Reach {
	return {
		channels: TELEGRAM_CHANNELS.map((username) => ({
			username,
			subscribers: username === 'MilitaerNews' ? REACH.subscribers : null
		})),
		flagship: REACH.subscribers,
		network: REACH.networkSubscribers,
		asOf: REACH.asOf,
		live: false
	};
}

/** Samples older than this count as missing (the collector writes hourly). */
const SAMPLE_MAX_AGE_S = 3 * 3600;

/** Latest collector sample per channel, or null when the flagship has none. */
export async function storedReach(): Promise<Reach | null> {
	const latest = await Promise.all(
		TELEGRAM_CHANNELS.map(async (username) => {
			const samples = await getChannelStats(username, 3);
			const last = samples.at(-1);
			const fresh = last && Date.now() / 1000 - last.at <= SAMPLE_MAX_AGE_S;
			return { username, sample: fresh ? last : undefined };
		})
	);
	const flagship = latest.find((entry) => entry.username === 'MilitaerNews')?.sample;
	if (!flagship) return null;
	// Channels the collector does not sample (yet) still get a live count from Telegram.
	const token = process.env.TELEGRAM_BOT_TOKEN;
	const channels = await Promise.all(
		latest.map(async ({ username, sample }) => ({
			username,
			subscribers:
				sample?.subscribers ??
				(token ? await memberCount(token, username).catch(() => null) : null),
			err: sample?.err ?? null,
			err24: sample?.err24 ?? null
		}))
	);
	const at = Math.max(...latest.map((entry) => entry.sample?.at ?? 0));
	return {
		channels,
		flagship: flagship.subscribers,
		network: channels.reduce((sum, channel) => sum + (channel.subscribers ?? 0), 0),
		asOf: new Date(at * 1000).toISOString(),
		live: true
	};
}

/** Fetch every channel's member count from Telegram, uncached. */
export async function fetchReach(): Promise<Reach> {
	const token = process.env.TELEGRAM_BOT_TOKEN;
	if (!token) return snapshot();
	const results = await Promise.allSettled(
		TELEGRAM_CHANNELS.map((username) => memberCount(token, username))
	);
	const failed = results.flatMap((result, index) =>
		result.status === 'rejected' ? [`${TELEGRAM_CHANNELS[index]}: ${String(result.reason)}`] : []
	);
	if (failed.length)
		logError('reach: Telegram member counts', new Error(`${failed.length} channel(s) failed`), {
			detail: { failed: failed.slice(0, 5) }
		});
	const channels = TELEGRAM_CHANNELS.map((username, index) => {
		const result = results[index];
		return { username, subscribers: result.status === 'fulfilled' ? result.value : null };
	});
	const flagship = channels.find((channel) => channel.username === 'MilitaerNews')?.subscribers;
	// Without the flagship count the figures would mislead; use the snapshot instead.
	if (flagship == null) throw new Error('flagship count unavailable');
	return {
		channels,
		flagship,
		network: channels.reduce((sum, channel) => sum + (channel.subscribers ?? 0), 0),
		asOf: new Date().toISOString(),
		live: true
	};
}

/** Cached for 15 minutes; serves the last good value or the snapshot when Telegram fails. */
export async function getReach(): Promise<Reach> {
	try {
		return await cached(
			'reach',
			{ ttlMs: 15 * 60_000, swr: true },
			async () => (await storedReach()) ?? fetchReach()
		);
	} catch (error) {
		logError('reach: falling back to snapshot', error);
		return snapshot();
	}
}
