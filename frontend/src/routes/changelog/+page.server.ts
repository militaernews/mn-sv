import { groupRelease, sortedReleases } from '#lib/changelog.js';

export const load = () => ({
	releases: sortedReleases().map((release) => ({
		date: release.date,
		scopes: groupRelease(release)
	}))
});
