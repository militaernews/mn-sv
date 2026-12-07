import { groupRelease, sortedReleases } from '#lib/changelog.js';

export const load = () => ({
	releases: sortedReleases().map((release) => ({
		date: release.date,
		title: release.title,
		first: release.changes[0]?.text ?? '',
		scopes: groupRelease(release)
	}))
});
