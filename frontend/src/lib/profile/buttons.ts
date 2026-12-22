/** The two buttons of the profile cards, used on links and buttons alike. */
const PILL =
	'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-[0.9375rem] font-bold transition active:scale-[0.97] motion-reduce:active:scale-100 disabled:opacity-50';

export const PRIMARY = `${PILL} bg-[var(--accent)] text-[var(--accent-ink)] hover:brightness-110`;
export const QUIET = `${PILL} border border-[var(--line)] text-[var(--strong)] hover:border-[var(--accent)] hover:text-[var(--accent)]`;
