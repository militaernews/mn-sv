/** Editorial context for well-known sources; other channels fall back to registry data. */
export interface ChannelNote {
	heading: string;
	paragraphs: string[];
	topics: string[];
}

const NOTES: Record<string, ChannelNote> = {
	militaernews: {
		heading: 'About MilitärNews',
		paragraphs: [
			'The German-language flagship channel of the network. It reports on military affairs, geopolitics, protests and the economy, translating and cross-checking reports from sources around the world.',
			'Newsmix tracks the channel’s posts, citation links and audience figures so editors can see what it publishes and where its reporting is picked up.'
		],
		topics: ['Military', 'Geopolitics', 'Protests', 'Economy']
	},
	blog_itisinteresting: {
		heading: 'About IT is interesting',
		paragraphs: [
			'A community channel for cybersecurity, artificial intelligence and technology news, published in German and English. It is one of the topic sources aggregated by Newsmix.',
			'The channel is useful for tracking how technical stories move between language communities and how often other sources refer back to them.'
		],
		topics: ['Cybersecurity', 'AI', 'Technology']
	}
};

export function channelNote(username: string | null | undefined): ChannelNote | null {
	if (!username) return null;
	return NOTES[username.replace(/^@/, '').toLowerCase()] ?? null;
}
