import { CHANGELOG } from '#lib/changelog.js';
import { DOCS } from '#lib/docs.js';
import { PAPERS } from '#lib/research.js';

// The changelog, the guides and the papers are large modules; the page needs two entries of the
// first and the names of the others, so they travel in the page data.
export const load = () => ({
	recent: CHANGELOG.slice(0, 2).map(({ date, title, changes }) => ({
		date,
		text: title ?? changes[0]?.text ?? ''
	})),
	guides: {
		de: Object.fromEntries(DOCS.map((doc) => [doc.slug, doc.text.de.name])),
		en: Object.fromEntries(DOCS.map((doc) => [doc.slug, doc.text.en.name]))
	},
	papers: Object.fromEntries(PAPERS.map(({ slug, title }) => [slug, title]))
});
