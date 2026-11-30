import { CHANGELOG, changesByKind } from '#lib/changelog.js';

export const load = () => ({
	releases: CHANGELOG.map((release) => ({
		date: release.date,
		groups: changesByKind(release)
	}))
});
