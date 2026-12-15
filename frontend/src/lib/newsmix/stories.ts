/** A story: the same event as several channels reported it. */

/** One channel's earliest report of a story. */
export interface StoryChannel {
	channelId: number;
	name: string;
	username: string | null;
	/** The stored `bias` of the channel, if it has one. */
	bias: string | null;
	messageId: number;
	postedAt: number;
}

export interface Story {
	/** The earliest report, one line. */
	title: string;
	/** Unix seconds of the first and latest report. */
	firstAt: number;
	lastAt: number;
	channels: StoryChannel[];
}

/** The `/newsmix/stories` payload. */
export interface Stories {
	stories: Story[];
	/** How many reports were clustered. */
	reports: number;
}

/** The original post on Telegram, or the channel page when it has no public handle. */
export function storyLink(channel: StoryChannel): string {
	return channel.username
		? `https://t.me/${channel.username}/${channel.messageId}`
		: `/newsmix/channel/${channel.channelId}`;
}
