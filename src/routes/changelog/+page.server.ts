import { marked } from 'marked';
import changelog from '#lib/changelog.md?raw';
import { formatDate } from '#lib/date.js';

export const load = () => ({
	sections: changelog
		.split(/^## /m)
		.slice(1)
		.map((section) => {
			const [date, ...body] = section.split('\n');
			return {
				date: formatDate(date.trim()),
				html: marked.parse(body.join('\n').trim(), { async: false }) as string
			};
		})
});
