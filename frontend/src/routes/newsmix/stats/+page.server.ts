import { readAccess } from '#lib/server/auth/access.js';
import { getChannelStats } from '#lib/server/data/dataApi.js';
import { REACH } from '#lib/reach.js';

export const prerender = false;

export const load = async ({ cookies }) => {
	const plan = readAccess(cookies)?.plan ?? 'free';
	const paid = plan !== 'free';
	return {
		paid,
		samples: paid ? await getChannelStats('MilitaerNews', 24) : [],
		metrics: paid
			? {
					citationIndex: REACH.citationIndex,
					mentioningChannels: REACH.mentioningChannels,
					mentions: REACH.mentions,
					forwards: REACH.forwards,
					chatMentions: REACH.chatMentions,
					chatForwards: REACH.chatForwards
				}
			: null
	};
};
