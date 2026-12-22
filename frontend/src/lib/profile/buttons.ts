/** The buttons of the account pages, used on links and buttons alike. */
const PILL =
	'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 py-1.5 text-center text-[0.9375rem] leading-tight font-bold transition active:scale-[0.97] motion-reduce:active:scale-100 disabled:opacity-50';

export const PRIMARY = `${PILL} bg-[var(--accent)] text-[var(--accent-ink)] hover:brightness-110`;
export const QUIET = `${PILL} border border-[var(--line)] text-[var(--strong)] hover:border-[var(--accent)] hover:text-[var(--accent)]`;
/** Telegram's blue, dark enough for white text. */
export const TELEGRAM = `${PILL} bg-[#1b78a8] text-white hover:brightness-110`;
