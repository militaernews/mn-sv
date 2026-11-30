export interface Channel {
	channelId: number;
	channelName: string;
	username: string | null;
	bias: string;
	language?: string | null;
	displayName?: string | null;
	avatar?: string | null;
	invite?: string | null;
}
