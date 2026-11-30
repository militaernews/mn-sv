import { CHANGELOG, changesByScope } from '#lib/changelog.js';

export const load = () => ({
	releases: CHANGELOG.map((release) => ({
		date: release.date,
		groups: changesByScope(release)
	}))
});
