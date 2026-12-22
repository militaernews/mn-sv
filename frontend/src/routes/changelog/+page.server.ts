import { groupRelease, sortedReleases } from '#lib/changelog.js';

/** Every day, newest first, its changes by area with the new ones before the fixed ones. */
export const load = () => ({
	days: sortedReleases().map((release) => ({
		date: release.date,
		changes: groupRelease(release).flatMap((group) => group.kinds.flatMap((kind) => kind.changes))
	}))
});
