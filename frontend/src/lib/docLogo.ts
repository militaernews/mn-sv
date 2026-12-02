import { PROJECTS } from './projects.js';
import type { DocMeta } from './docsMeta.js';

/** The tool's own logo for a page about a tool (`app:` in its frontmatter), if it has one. */
export function docLogo(doc: Pick<DocMeta, 'app'>): string | undefined {
	return doc.app ? PROJECTS.find((project) => project.href === doc.app)?.image : undefined;
}
