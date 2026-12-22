/** What people come here to do, each with the tool for it. The home page searches this
 *  list, so somebody who does not know the names of the tools still finds the right one. */
import { m } from './paraglide/messages.js';
import { PROJECTS, type Project } from './projects.js';

export interface Task {
	id: string;
	label: () => string;
	project: Project;
	/** The page inside the tool, when it is not the tool's own start page. */
	href: string;
	/** Other words for the same wish, in any language. */
	keywords: string;
}

const LIST: { id: string; label: () => string; tool: string; href?: string; keywords: string }[] = [
	{
		id: 'follow',
		label: m.taskFollow,
		tool: 'newsmix',
		keywords:
			'read watch monitor telegram sources world latest feed nachrichten quellen lesen mitlesen новини джерела читати'
	},
	{
		id: 'source',
		label: m.taskSource,
		tool: 'viz',
		keywords:
			'photo image video verify fake check original reverse search osint foto bilder prüfen echt quelle фото відео перевірити фейк'
	},
	{
		id: 'map',
		label: m.taskMap,
		tool: 'geo',
		keywords:
			'front line frontline markers arrows place location karte frontverlauf markieren ort мапа фронт позначити місце'
	},
	{
		id: 'chart',
		label: m.taskChart,
		tool: 'chart',
		keywords:
			'graph diagram bar line pie losses statistics visualise balken linie statistik verluste графік статистика втрати'
	},
	{
		id: 'region',
		label: m.taskRegion,
		tool: 'intel',
		keywords:
			'country world ukraine israel africa asia live reports activity land länder welt lage країна світ ситуація'
	},
	{
		id: 'convert',
		label: m.taskConvert,
		tool: 'socmed',
		href: '/socmed/converters',
		keywords:
			'unix utc time zone gps dms decimal distance calculator uhrzeit zeitzone rechner entfernung часовий пояс відстань'
	},
	{
		id: 'accounts',
		label: m.taskAccounts,
		tool: 'socmed',
		keywords:
			'twitter instagram facebook tiktok profile user people person search osint nutzer suchen personen профіль людина пошук'
	},
	{
		id: 'compare',
		label: m.taskCompare,
		tool: 'newsmix',
		href: '/newsmix/compare',
		keywords:
			'versus difference reach subscribers unterschied reichweite abonnenten gegenüber різниця підписники'
	},
	{
		id: 'advert',
		label: m.taskAdvert,
		tool: 'litfass',
		keywords:
			'ad ads campaign promote banner short link sponsor werbung kampagne bewerben kurzlink реклама кампанія банер'
	},
	{
		id: 'sign',
		label: m.taskSign,
		tool: 'footer',
		keywords: 'signature footer channel bot link unterschrift fußzeile signatur підпис канал'
	},
	{
		id: 'spam',
		label: m.taskSpam,
		tool: 'tartaros',
		keywords:
			'spam scam scammers ban block moderation group chat betrüger sperren blockieren спам шахраї блокувати'
	},
	{
		id: 'read',
		label: m.taskRead,
		tool: 'newsmix',
		href: '/research',
		keywords: 'papers study analysis pdf science studie analyse wissenschaft стаття аналіз наука'
	},
	{
		id: 'play',
		label: m.taskPlay,
		tool: 'ww3',
		keywords: 'fun satire oil ships spass spaß öl schiffe satire гра сатира нафта'
	},
	{
		id: 'build',
		label: m.taskBuild,
		tool: 'ptb-kit',
		keywords: 'python code developer open source library entwickeln programmieren код розробка'
	},
	{
		id: 'learn',
		label: m.taskLearn,
		tool: 'docs',
		keywords: 'help guide manual tutorial api mcp hilfe anleitung довідка посібник'
	}
];

export const TASKS: readonly Task[] = LIST.flatMap(({ tool, href, ...task }) => {
	const project = PROJECTS.find((item) => item.id === tool);
	return project ? [{ ...task, project, href: href ?? project.href }] : [];
});
