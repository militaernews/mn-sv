/** Account deletion: the typed confirmation and the warnings shown with it. */

/** The phrase a user has to type to delete their account. */
export const DELETE_PHRASE = 'DELETE ME';

/** Whether the typed confirmation allows the deletion (case and outer spaces forgiven). */
export function confirmsDelete(value: string): boolean {
	return value.trim().toUpperCase() === DELETE_PHRASE;
}

/** Whether a pass still runs, given its expiry in milliseconds. */
export function passStillRuns(expires: number | null | undefined, now = Date.now()): boolean {
	return typeof expires === 'number' && expires > now;
}
