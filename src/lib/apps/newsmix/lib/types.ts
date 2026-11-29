// @ts-nocheck - migrated from the standalone Newsmix app.
export interface Channel {
	channelId: number;
	channelName: string;
	username: string | null;
	bias: string;
	displayName?: string | null;
	avatar?: string;
	invite?: string;
}
