/** Which channel fields may leave the server, and for whom.
 *
 * Source rows carry internal editorial data (rating, posting account,
 * destination, active/spread flags). Page data is serialised into the HTML and
 * the client payload, so hiding these in the template is not enough: loaders
 * must only ever return the fields the current viewer may see.
 */

export interface ChannelAdminInfo {
	rating: number | null;
	isActive: boolean | null;
	isSpread: boolean | null;
	destinationName: string | null;
	accountName: string | null;
}

type Row = Record<string, unknown>;

const text = (value: unknown) => (typeof value === 'string' && value ? value : null);
const flag = (value: unknown) => (typeof value === 'boolean' ? value : null);
const num = (value: unknown) => (value == null || value === '' ? null : Number(value));

/** Internal fields, or null for anyone but an admin. */
export function adminInfo(row: Row, isAdmin: boolean): ChannelAdminInfo | null {
	if (!isAdmin) return null;
	return {
		rating: num(row.rating),
		isActive: flag(row.isActive),
		isSpread: flag(row.isSpread),
		destinationName: text(row.destinationName),
		accountName: text(row.accountName)
	};
}

/** A network-graph node with only public fields; the rating is added for admins. */
export function networkNode(
	row: Row,
	counts: { posts: number; cited: number; citing: number },
	isAdmin: boolean
) {
	return {
		channelId: Number(row.channelId),
		channelName: text(row.channelName) ?? String(row.channelId),
		displayName: text(row.displayName),
		username: text(row.username),
		bias: text(row.bias),
		language: text(row.language),
		...counts,
		...(isAdmin ? { rating: num(row.rating) ?? 0 } : {})
	};
}

/** The public subset of a source row (name, handle, region, invite, avatar). */
export function publicSource(row: Row | null | undefined) {
	if (!row) return null;
	return {
		channelId: Number(row.channelId),
		channelName: text(row.channelName),
		displayName: text(row.displayName),
		username: text(row.username),
		bias: text(row.bias),
		language: text(row.language),
		invite: text(row.invite),
		avatar: text(row.avatar)
	};
}
