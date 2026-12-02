import type { LayoutServerLoad } from './$types';
import { litfassEnv, telegramUid } from '#lib/server/litfass.js';

// Signed-in tool: who may manage what is checked per request, never baked into a build.
export const prerender = false;

export const load: LayoutServerLoad = ({ locals }) => {
	const env = litfassEnv();
	return {
		signedIn: Boolean(locals.viewer?.signedIn),
		// Only Telegram accounts can buy Stars (through the bot); everyone can manage adverts.
		hasTelegram: telegramUid(locals.viewer) !== null,
		configured: Boolean(env.origin && env.siteToken)
	};
};
