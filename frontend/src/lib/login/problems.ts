/** Why a sign-in came back without an account, by the code the server puts into the address. */
import { m } from '../paraglide/messages.js';

export interface Problem {
	title: () => string;
	help: () => string;
}

const google: Problem = { title: m.loginErrGoogle, help: m.loginErrGoogleHelp };

const PROBLEMS: Record<string, Problem> = {
	/** The cookies of the attempt were gone, wrong or older than ten minutes. */
	state: { title: m.loginErrState, help: m.loginErrStateHelp },
	/** Google answered, but not with an account. */
	google,
	/** Also what arrives when somebody presses "Cancel" at Google. */
	'google-config': google,
	/** Telegram's signed link was changed or older than a day. */
	telegram: { title: m.loginErrTelegram, help: m.loginErrTelegramHelp }
};

export function problemOf(code: string | null): Problem | null {
	if (!code) return null;
	return Object.hasOwn(PROBLEMS, code)
		? PROBLEMS[code]
		: { title: m.loginError, help: m.loginErrHelp };
}
