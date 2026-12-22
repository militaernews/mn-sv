/** Names, explanations and icons for the choices an advert offers. */
import IconBot from '~icons/lucide/bot';
import IconCpu from '~icons/lucide/cpu';
import IconGamepad from '~icons/lucide/gamepad-2';
import IconGift from '~icons/lucide/gift';
import IconGlobe from '~icons/lucide/globe';
import IconGraduationCap from '~icons/lucide/graduation-cap';
import IconLandmark from '~icons/lucide/landmark';
import IconLaugh from '~icons/lucide/laugh';
import IconMessageCircle from '~icons/lucide/message-circle';
import IconNewspaper from '~icons/lucide/newspaper';
import IconRectangle from '~icons/lucide/rectangle-horizontal';
import IconSend from '~icons/lucide/send';
import IconShield from '~icons/lucide/shield';
import IconUsers from '~icons/lucide/users';
import { m } from '../paraglide/messages.js';
import type { CATEGORIES, Draft, DraftStep, Lang, PLACEMENTS } from './adForm.js';
import type { AdState, obstacle } from './adList.js';

/** The bot that also manages adverts and placements, and its page for buying Stars. */
export const BOT = 'https://t.me/litfass_advertisement_bot';
export const BUY_STARS = `${BOT}?start=stars`;

export const LANG_NAMES: Record<Lang, () => string> = {
	en: m.litfassLangEn,
	de: m.litfassLangDe,
	uk: m.litfassLangUk
};

export const SHAPES = [
	{ id: 'card', label: m.litfassVariantCard, hint: m.litfassVariantCardHint },
	{ id: 'banner', label: m.litfassVariantBanner, hint: m.litfassVariantBannerHint },
	{ id: 'poster', label: m.litfassVariantPoster, hint: m.litfassVariantPosterHint }
] as const;

export const PRESET_NAMES: Record<string, () => string> = {
	navy: m.litfassPresetNavy,
	night: m.litfassPresetNight,
	paper: m.litfassPresetPaper,
	forest: m.litfassPresetForest,
	crimson: m.litfassPresetCrimson,
	mono: m.litfassPresetMono
};

export const PLACEMENT_NAMES = {
	rewarded: {
		label: m.litfassPlacementRewarded,
		hint: m.litfassPlacementRewardedHint,
		icon: IconGift
	},
	banner: {
		label: m.litfassPlacementBanner,
		hint: m.litfassPlacementBannerHint,
		icon: IconRectangle
	},
	chat: {
		label: m.litfassPlacementChat,
		hint: m.litfassPlacementChatHint,
		icon: IconMessageCircle
	}
} satisfies Record<(typeof PLACEMENTS)[number], object>;

export const CATEGORY_NAMES = {
	news: { label: m.litfassCatNews, icon: IconNewspaper },
	military: { label: m.litfassCatMilitary, icon: IconShield },
	politics: { label: m.litfassCatPolitics, icon: IconLandmark },
	gaming: { label: m.litfassCatGaming, icon: IconGamepad },
	tech: { label: m.litfassCatTech, icon: IconCpu },
	humor: { label: m.litfassCatHumor, icon: IconLaugh },
	community: { label: m.litfassCatCommunity, icon: IconUsers },
	education: { label: m.litfassCatEducation, icon: IconGraduationCap }
} satisfies Record<(typeof CATEGORIES)[number], object>;

/** The names of categories as one line; unknown ones stay as they are. */
export const categoryNames = (keys: readonly string[] = []) =>
	keys.map((key) => CATEGORY_NAMES[key as keyof typeof CATEGORY_NAMES]?.label() ?? key).join(', ');

export const STEP_NAMES: Record<DraftStep, () => string> = {
	link: m.litfassStepLink,
	texts: m.litfassStepTexts,
	look: m.litfassStepLook,
	plan: m.litfassStepPlan
};

export const STATE_NAMES: Record<AdState, () => string> = {
	live: m.litfassStateLive,
	scheduled: m.litfassStateScheduled,
	paused: m.litfassStatePaused,
	ended: m.litfassStateEnded,
	unfinished: m.litfassStateUnfinished
};

/** The kinds of placements the bot registers, and the spot adverts take there. */
export const PLACE_KINDS = {
	web: { label: m.litfassKindWeb, icon: IconGlobe, spot: 'banner' },
	bot: { label: m.litfassKindBot, icon: IconBot, spot: 'chat' },
	channel: { label: m.litfassKindChannel, icon: IconSend, spot: 'chat' }
} as const satisfies Record<string, { spot: (typeof PLACEMENTS)[number]; [key: string]: unknown }>;

/** Why a placement does not show an advert. */
export const OBSTACLES: Record<NonNullable<ReturnType<typeof obstacle>>, () => string> = {
	blocked: m.litfassWhyBlocked,
	paidOnly: m.litfassWhyPaidOnly,
	boostOnly: m.litfassWhyBoostOnly,
	content: m.litfassWhyContent
};

const PARTS = { title: m.litfassTitleLabel, body: m.litfassBodyLabel, cta: m.litfassButtonLabel };
const FIELDS: Partial<Record<keyof Draft, () => string>> = {
	url: m.litfassLink,
	emoji: m.litfassEmoji,
	video: m.litfassVideoField,
	taskChat: m.litfassTaskField,
	en: m.litfassEnglishText,
	de: m.litfassGermanText,
	uk: m.litfassUkrainianText,
	ab: m.litfassAbVariant,
	variant: m.litfassVariant,
	background: m.litfassBackground,
	color: m.litfassTextColor,
	accent: m.litfassAccent,
	placements: m.litfassPlacements,
	categories: m.litfassCategories,
	weight: m.litfassWeightLabel,
	start: m.litfassStart,
	end: m.litfassEnd,
	paused: m.litfassStartPaused,
	paid: m.litfassPaidCampaign
};

/** `url` → "Link", `de.title` → "German text · Title". */
export function fieldName(field: string): string {
	const [key, part] = field.split('.') as [keyof Draft, keyof typeof PARTS | undefined];
	const name = FIELDS[key]?.() ?? key;
	return part ? `${name} · ${PARTS[part]()}` : name;
}

/** The id of a field's control, so a list of problems can lead there. */
export const fieldId = (field: string) => `lf-${field.replace('.', '-')}`;
