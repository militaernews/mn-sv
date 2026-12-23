/** What the figures of a channel are called in lists: the unit after the number. */
import { m } from '#lib/paraglide/messages.js';
import type { ChannelSort } from './sortChannels.js';

const LABELS: Record<Exclude<ChannelSort, 'name'>, () => string> = {
	cited: m.nmFigureCited,
	subscribers: m.nmFigureSubscribers,
	active: m.nmFigureActive,
	posts: m.nmFigurePosts
};

export const figureLabel = (key: Exclude<ChannelSort, 'name'>): string => LABELS[key]();
