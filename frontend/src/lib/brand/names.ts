/** Names shared by the parts of the brand page. */
import type { WatermarkPosition } from '../brandWatermark.js';
import { m } from '../paraglide/messages.js';
import type { FontId } from './draft.js';

export const FONT_NAMES: Record<FontId, string> = {
	blackout: 'BlackedOut',
	hp: 'HP Simplified',
	noto: 'Noto Sans'
};

export const CORNER_NAMES: Record<WatermarkPosition, () => string> = {
	'top-left': m.brandPosTopLeft,
	'top-right': m.brandPosTopRight,
	'bottom-left': m.brandPosBottomLeft,
	'bottom-right': m.brandPosBottomRight
};
