/** A worked case to learn the tool with: who is behind an account?
 *
 * Everything in it is made up. Domains, addresses and the handle come from the ranges
 * reserved for documentation, so nothing here can point at a real person or company.
 * One observation is left unlinked and ungraded on purpose: finishing it is the exercise. */
import type {
	AdmiraltyGrade,
	EntityType,
	OsintEdge,
	OsintEntity,
	Point,
	RelationType
} from './types.js';

export interface SeedEntity {
	key: string;
	type: EntityType;
	label: string;
	notes?: string;
	fields?: Record<string, string>;
	admiralty?: AdmiraltyGrade;
	point: Point;
}

export interface SeedEdge {
	from: string;
	to: string;
	relation: RelationType;
	confidence: number;
}

export interface CaseSeed {
	name: string;
	entities: SeedEntity[];
	edges: SeedEdge[];
}

export interface ExampleTexts {
	name: string;
	company: string;
	bridge: string;
	photo: string;
	accountNote: string;
	mailNote: string;
	companyNote: string;
	photoNote: string;
}

/** The two ends of the question the example asks. */
export const EXAMPLE_FROM = 'account';
export const EXAMPLE_TO = 'company';

export function exampleSeed(texts: ExampleTexts): CaseSeed {
	return {
		name: texts.name,
		entities: [
			{
				key: 'account',
				type: 'username',
				label: '@front_watch_demo',
				fields: { platform: 'Telegram' },
				notes: texts.accountNote,
				admiralty: { source: 'C', credibility: 3 },
				point: { x: 130, y: 330 }
			},
			{
				key: 'site',
				type: 'domain',
				label: 'front-watch.example',
				admiralty: { source: 'B', credibility: 2 },
				point: { x: 320, y: 200 }
			},
			{
				key: 'mail',
				type: 'email',
				label: 'office@haulage.example',
				notes: texts.mailNote,
				admiralty: { source: 'B', credibility: 3 },
				point: { x: 510, y: 390 }
			},
			{
				key: 'firm-site',
				type: 'domain',
				label: 'haulage.example',
				admiralty: { source: 'B', credibility: 2 },
				point: { x: 680, y: 180 }
			},
			{
				key: 'company',
				type: 'organization',
				label: texts.company,
				notes: texts.companyNote,
				admiralty: { source: 'A', credibility: 1 },
				point: { x: 840, y: 330 }
			},
			{
				key: 'server',
				type: 'ip',
				label: '192.0.2.10',
				admiralty: { source: 'B', credibility: 2 },
				point: { x: 520, y: 80 }
			},
			{
				key: 'bridge',
				type: 'location',
				label: texts.bridge,
				admiralty: { source: 'C', credibility: 4 },
				point: { x: 210, y: 560 }
			},
			{
				key: 'photo',
				type: 'note',
				label: texts.photo,
				notes: texts.photoNote,
				point: { x: 770, y: 560 }
			}
		],
		edges: [
			{ from: 'account', to: 'site', relation: 'mentioned', confidence: 0.9 },
			{ from: 'site', to: 'mail', relation: 'uses', confidence: 0.5 },
			{ from: 'mail', to: 'firm-site', relation: 'related', confidence: 0.95 },
			{ from: 'company', to: 'firm-site', relation: 'owns', confidence: 0.9 },
			{ from: 'server', to: 'site', relation: 'hosts', confidence: 0.8 },
			{ from: 'account', to: 'bridge', relation: 'mentioned', confidence: 0.6 }
		]
	};
}

/** The seed as it would look in a case, for drawing it before anything is saved. */
export function previewOf(seed: CaseSeed): {
	entities: OsintEntity[];
	edges: OsintEdge[];
	positions: Record<string, Point>;
} {
	const at = new Date(0).toISOString();
	return {
		entities: seed.entities.map((item) => ({
			id: item.key,
			type: item.type,
			label: item.label,
			fields: item.fields ?? {},
			notes: item.notes ?? '',
			admiralty: item.admiralty ?? null,
			provenance: [],
			createdAt: at,
			updatedAt: at
		})),
		edges: seed.edges.map((item) => ({
			...item,
			id: `${item.from}-${item.to}`,
			notes: '',
			provenance: [],
			createdAt: at
		})),
		positions: Object.fromEntries(seed.entities.map((item) => [item.key, item.point]))
	};
}
