export interface Channel {
	channelId: number;
	channelName: string;
	username: string | null;
	bias: string;
	displayName?: string | null;
	avatar?: string | null;
	invite?: string | null;
}
