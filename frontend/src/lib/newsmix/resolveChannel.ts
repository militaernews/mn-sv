/** Both numeric Telegram channel ids and @usernames (with or without @) are valid. */
export function resolveChannelId(
	raw: string,
	sources: { channelId: number; username?: string | null }[]
): number | null {
	const value = raw.trim();
	if (/^-?\d+$/.test(value)) return Number(value);
	const username = value.replace(/^@/, '').toLowerCase();
	if (!username) return null;
	const match = sources.find((source) => source.username?.trim().toLowerCase() === username);
	return match ? Number(match.channelId) : null;
}
