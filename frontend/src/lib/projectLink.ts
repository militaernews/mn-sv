/** Following a link to a tool, bot or game. */
import { prefs } from './prefs.svelte.js';
import { recentTools } from './recent.svelte.js';
import { openExternal } from './telegram.js';
import type { Project } from './projects.js';

/** Remembers the tool for "recently used". Telegram handles other sites itself; a
 *  `target="_blank"` would open a separate browser there. */
export function followProject(event: MouseEvent, project: Project) {
	recentTools.add(project.id);
	if (!prefs.telegram || project.href.startsWith('/')) return;
	event.preventDefault();
	openExternal(project.href);
}
