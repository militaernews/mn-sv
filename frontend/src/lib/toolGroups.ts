/** How the tools page and the home page group the projects. Pure. */
import type { Project } from './projects.js';

export type ToolGroupId = 'site' | 'bots' | 'games' | 'more';

export interface ToolGroup {
	id: ToolGroupId;
	projects: Project[];
}

/** Which group a project belongs to: tools on this site, Telegram bots, games, and the rest
 * (open-source code, guides and other external tools). */
export function toolGroupOf(project: Project): ToolGroupId {
	if (project.kind === 'tool' && project.href.startsWith('/')) return 'site';
	if (project.kind === 'bot') return 'bots';
	if (project.kind === 'game') return 'games';
	return 'more';
}

/** The non-empty groups in a fixed order, each keeping the projects' own order. */
export function toolGroups(projects: Project[]): ToolGroup[] {
	const order: ToolGroupId[] = ['site', 'bots', 'games', 'more'];
	return order
		.map((id) => ({ id, projects: projects.filter((project) => toolGroupOf(project) === id) }))
		.filter((group) => group.projects.length > 0);
}

/** Featured projects first (in the given order), then everything else. */
export function featuredFirst(projects: Project[], featured: string[]) {
	const picked = featured
		.map((id) => projects.find((project) => project.id === id))
		.filter((project): project is Project => Boolean(project));
	const rest = projects.filter((project) => !featured.includes(project.id));
	return { featured: picked, rest };
}
