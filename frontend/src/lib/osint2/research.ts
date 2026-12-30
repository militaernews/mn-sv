/** A structured deep research pass for one entity.
 *
 * Built around the evidence-first workflow of the research repos: fix an
 * anchor, derive search variants, route queries by source, name the manual
 * targets, and keep every attempt - above all the negative ones - in the log.
 * Everything here is pure and local; opening a link is up to the analyst. */
import { RESEARCH_RESULTS } from './types.js';
import type { EntityType, OsintEntity, ResearchEntry, ResearchResult } from './types.js';
import { baseDomain, hostOf } from './transforms.js';

export type ResearchAccess = 'open' | 'limited' | 'manual';
export type ResearchGroup =
	'web' | 'people' | 'social' | 'registry' | 'archive' | 'technical' | 'map';

export interface ResearchQuery {
	id: string;
	group: ResearchGroup;
	source: string;
	variant: string;
	query: string;
	url: string;
	access: ResearchAccess;
}

export interface ResearchTarget {
	id: string;
	group: ResearchGroup;
	/** Message key of the target's name; the UI translates it. */
	labelKey: string;
	/** Message key of what to look for and what to note down. */
	noteKey: string;
	url?: string;
	access: ResearchAccess;
}

export interface ResearchPlan {
	entityId: string;
	variants: string[];
	queries: ResearchQuery[];
	targets: ResearchTarget[];
}

const enc = encodeURIComponent;
const clean = (value: string) => value.trim().replace(/\s+/g, ' ');

const UMLAUTS: Record<string, string> = {
	ä: 'ae',
	ö: 'oe',
	ü: 'ue',
	ß: 'ss',
	Ä: 'Ae',
	Ö: 'Oe',
	Ü: 'Ue'
};

function asciiFold(value: string): string {
	return value.normalize('NFKD').replace(/\p{M}/gu, '');
}

function umlautFold(value: string): string {
	return value.replace(/[äöüßÄÖÜ]/g, (letter) => UMLAUTS[letter] ?? letter);
}

/** Search spellings worth trying for one entity, most direct first. */
export function searchVariants(entity: Pick<OsintEntity, 'type' | 'label'>, limit = 5): string[] {
	const label = clean(entity.label);
	if (!label) return [];
	const out: string[] = [];
	const add = (value: string | undefined) => {
		const next = clean(value ?? '');
		if (next.length >= 2 && !out.includes(next)) out.push(next);
	};

	add(label);
	switch (entity.type) {
		case 'username': {
			const handle = label.replace(/^@+/, '');
			add(handle);
			if (handle !== handle.toLowerCase()) add(handle.toLowerCase());
			break;
		}
		case 'email': {
			const [local, domain] = label.split('@');
			if (local && local.length >= 3) add(local);
			if (domain) add(domain.toLowerCase());
			break;
		}
		case 'domain': {
			const host = hostOf(label);
			if (host) {
				add(host);
				add(baseDomain(host));
			}
			break;
		}
		case 'url': {
			const host = hostOf(label);
			if (host) {
				add(host);
				add(baseDomain(host));
			}
			break;
		}
		case 'phone': {
			const digits = label.replace(/[^\d+]/g, '');
			if (digits.length >= 3) {
				add(digits);
				add(digits.replace(/^\+/, ''));
			}
			break;
		}
		case 'coordinates':
			add(label.replace(/\s*,\s*/g, ', '));
			break;
		case 'person': {
			const words = label.split(/\s+/);
			if (words.length >= 2 && words.length <= 4) {
				add([...words.slice(1), words[0]].join(' '));
			}
			break;
		}
		default:
			break;
	}

	const lower = label.toLowerCase();
	if (lower !== label) add(lower);
	const ascii = asciiFold(label);
	if (ascii !== label) add(ascii);
	const digraph = umlautFold(label);
	if (digraph !== label) add(digraph);
	return out.slice(0, limit);
}

/** The most recent log entry for the same target, query and source. */
export function previousAttempt(
	log: ResearchEntry[],
	check: { targetId?: string; query: string; source: string }
): ResearchEntry | null {
	const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();
	const query = normalize(check.query);
	const source = normalize(check.source);
	if (!query && !source) return null;
	for (let index = log.length - 1; index >= 0; index--) {
		const entry = log[index];
		if (check.targetId && entry.targetId !== check.targetId) continue;
		if (normalize(entry.query) === query && normalize(entry.source) === source) return entry;
	}
	return null;
}

interface QueryTemplate {
	id: string;
	label: string;
	group: ResearchGroup;
	access: ResearchAccess;
	url: (query: string, variant: string) => string;
}

function quoteIfNeeded(value: string): string {
	const trimmed = value.trim();
	if (/\s/.test(trimmed) && !/^".*"$/.test(trimmed)) return `"${trimmed.replace(/"/g, ' ')}"`;
	return trimmed;
}

const WEB_TEMPLATES: QueryTemplate[] = [
	{
		id: 'google',
		label: 'Google',
		group: 'web',
		access: 'open',
		url: (query) => `https://www.google.com/search?q=${enc(query)}`
	},
	{
		id: 'bing',
		label: 'Bing',
		group: 'web',
		access: 'open',
		url: (query) => `https://www.bing.com/search?q=${enc(query)}`
	},
	{
		id: 'ddg',
		label: 'DuckDuckGo',
		group: 'web',
		access: 'open',
		url: (query) => `https://duckduckgo.com/?q=${enc(query)}`
	}
];

const WIKIPEDIA: QueryTemplate = {
	id: 'wikipedia',
	label: 'Wikipedia',
	group: 'people',
	access: 'open',
	url: (query) => `https://en.wikipedia.org/w/index.php?search=${enc(query)}`
};

const INTERNET_ARCHIVE: QueryTemplate = {
	id: 'internet-archive',
	label: 'Internet Archive',
	group: 'archive',
	access: 'open',
	url: (query) => `https://archive.org/search?query=${enc(query)}`
};

function searchTemplatesFor(type: EntityType): QueryTemplate[] {
	switch (type) {
		case 'person':
			return [
				WIKIPEDIA,
				{
					id: 'x-search',
					label: 'X',
					group: 'social',
					access: 'limited',
					url: (query) => `https://x.com/search?q=${enc(query)}`
				},
				{
					id: 'linkedin',
					label: 'LinkedIn',
					group: 'people',
					access: 'limited',
					url: (query) => `https://www.linkedin.com/search/results/all/?keywords=${enc(query)}`
				}
			];
		case 'organization':
			return [
				WIKIPEDIA,
				{
					id: 'opencorporates',
					label: 'OpenCorporates',
					group: 'registry',
					access: 'open',
					url: (query) => `https://opencorporates.com/companies?q=${enc(query)}`
				},
				{
					id: 'linkedin-org',
					label: 'LinkedIn',
					group: 'registry',
					access: 'limited',
					url: (query) =>
						`https://www.linkedin.com/search/results/companies/?keywords=${enc(query)}`
				}
			];
		case 'location':
			return [
				{
					id: 'osm-search',
					label: 'OpenStreetMap',
					group: 'map',
					access: 'open',
					url: (query) => `https://www.openstreetmap.org/search?query=${enc(query)}`
				},
				WIKIPEDIA
			];
		case 'document':
			return [
				INTERNET_ARCHIVE,
				{
					id: 'google-books',
					label: 'Google Books',
					group: 'archive',
					access: 'open',
					url: (query) => `https://www.google.com/search?tbm=bks&q=${enc(query)}`
				}
			];
		case 'event':
			return [WIKIPEDIA, INTERNET_ARCHIVE];
		default:
			return [];
	}
}

function coordinatePair(entity: Pick<OsintEntity, 'label' | 'fields'>): string | null {
	const lat = entity.fields.lat ?? entity.label.split(',')[0]?.trim();
	const lng = entity.fields.lng ?? entity.label.split(',')[1]?.trim();
	if (!lat || !lng) return null;
	if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) return null;
	return `${Number(lat)},${Number(lng)}`;
}

function queriesFor(
	entity: Pick<OsintEntity, 'type' | 'label' | 'fields'>,
	variants: string[]
): ResearchQuery[] {
	const rows: ResearchQuery[] = [];
	const seenUrls = new Set<string>();
	const add = (
		id: string,
		group: ResearchGroup,
		source: string,
		variant: string,
		query: string,
		url: string,
		access: ResearchAccess
	) => {
		if (seenUrls.has(url)) return;
		seenUrls.add(url);
		rows.push({ id, group, source, variant, query, url, access });
	};

	const webVariants = variants.slice(0, 5);
	for (const variant of webVariants) {
		const query = quoteIfNeeded(variant);
		for (const template of WEB_TEMPLATES) {
			add(
				`${template.id}:${variant}`,
				template.group,
				template.label,
				variant,
				query,
				template.url(query, variant),
				template.access
			);
		}
	}

	for (const variant of webVariants.slice(0, 2)) {
		const query = quoteIfNeeded(variant);
		for (const template of searchTemplatesFor(entity.type)) {
			add(
				`${template.id}:${variant}`,
				template.group,
				template.label,
				variant,
				query,
				template.url(query, variant),
				template.access
			);
		}
	}

	const base = clean(entity.label);
	const direct = (
		id: string,
		group: ResearchGroup,
		source: string,
		query: string,
		url: string,
		access: ResearchAccess = 'open'
	) => add(id, group, source, base, query, url, access);

	switch (entity.type) {
		case 'username': {
			const handle = base.replace(/^@+/, '');
			if (/^[A-Za-z0-9_.-]{2,64}$/.test(handle)) {
				direct('github', 'social', 'GitHub', handle, `https://github.com/${enc(handle)}`);
				direct('x-profile', 'social', 'X', handle, `https://x.com/${enc(handle)}`, 'limited');
				direct('telegram', 'social', 'Telegram', handle, `https://t.me/${enc(handle)}`);
				direct(
					'reddit-user',
					'social',
					'Reddit',
					handle,
					`https://www.reddit.com/user/${enc(handle)}/`
				);
			}
			break;
		}
		case 'email': {
			const value = base.toLowerCase();
			direct(
				'hibp',
				'registry',
				'Have I Been Pwned',
				base,
				`https://haveibeenpwned.com/account/${enc(value)}`,
				'limited'
			);
			direct(
				'hunter',
				'registry',
				'Hunter',
				base,
				`https://hunter.io/email-verifier/${enc(value)}`,
				'limited'
			);
			break;
		}
		case 'phone': {
			const digits = base.replace(/[^\d]/g, '');
			if (digits.length >= 3) {
				direct(
					'syncme',
					'registry',
					'sync.me',
					base,
					`https://sync.me/search/?number=${enc(digits)}`,
					'limited'
				);
				direct('whatsapp', 'registry', 'WhatsApp', base, `https://wa.me/${enc(digits)}`);
			}
			break;
		}
		case 'domain': {
			const value = hostOf(base) ?? base.toLowerCase();
			direct('crtsh', 'technical', 'crt.sh', base, `https://crt.sh/?q=${enc(`%.${value}`)}`);
			direct('whois', 'technical', 'who.is', base, `https://who.is/whois/${enc(value)}`);
			direct(
				'urlscan-domain',
				'technical',
				'urlscan',
				base,
				`https://urlscan.io/domain/${enc(value)}`
			);
			direct(
				'virustotal-domain',
				'technical',
				'VirusTotal',
				base,
				`https://www.virustotal.com/gui/domain/${enc(value)}`
			);
			direct(
				'wayback-domain',
				'archive',
				'Wayback Machine',
				base,
				`https://web.archive.org/web/*/${enc(value)}`
			);
			break;
		}
		case 'url': {
			direct(
				'wayback-url',
				'archive',
				'Wayback Machine',
				base,
				`https://web.archive.org/web/*/${enc(base)}`
			);
			direct(
				'urlscan-url',
				'technical',
				'urlscan',
				base,
				`https://urlscan.io/search/#${enc(base)}`
			);
			break;
		}
		case 'ip': {
			direct('ipinfo', 'technical', 'ipinfo', base, `https://ipinfo.io/${enc(base)}`);
			direct('shodan', 'technical', 'Shodan', base, `https://www.shodan.io/host/${enc(base)}`);
			direct(
				'abuseipdb',
				'technical',
				'AbuseIPDB',
				base,
				`https://www.abuseipdb.com/check/${enc(base)}`
			);
			direct(
				'virustotal-ip',
				'technical',
				'VirusTotal',
				base,
				`https://www.virustotal.com/gui/ip-address/${enc(base)}`
			);
			break;
		}
		case 'asn': {
			const asn = base.toUpperCase().startsWith('AS') ? base.toUpperCase() : `AS${base}`;
			direct('bgp-he', 'technical', 'bgp.he.net', asn, `https://bgp.he.net/${enc(asn)}`);
			break;
		}
		case 'hash': {
			direct(
				'virustotal-hash',
				'technical',
				'VirusTotal',
				base,
				`https://www.virustotal.com/gui/search/${enc(base)}`
			);
			direct(
				'malwarebazaar',
				'technical',
				'MalwareBazaar',
				base,
				`https://bazaar.abuse.ch/sample/${enc(base)}/`
			);
			direct(
				'hybrid-analysis',
				'technical',
				'Hybrid Analysis',
				base,
				`https://www.hybrid-analysis.com/search?query=${enc(base)}`
			);
			break;
		}
		case 'crypto': {
			if (/^0x/i.test(base)) {
				direct(
					'etherscan',
					'technical',
					'Etherscan',
					base,
					`https://etherscan.io/address/${enc(base)}`
				);
			} else {
				direct(
					'blockchain-explorer',
					'technical',
					'Blockchain.com',
					base,
					`https://blockchain.com/btc/address/${enc(base)}`
				);
			}
			break;
		}
		case 'iban': {
			direct(
				'wise-iban',
				'technical',
				'Wise IBAN checker',
				base,
				`https://wise.com/iban-checker?iban=${enc(base)}`
			);
			break;
		}
		case 'coordinates':
		case 'location': {
			const pair = coordinatePair(entity);
			if (!pair) break;
			const [lat, lng] = pair.split(',');
			direct(
				'osm',
				'map',
				'OpenStreetMap',
				base,
				`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=15/${pair}`
			);
			direct(
				'google-maps',
				'map',
				'Google Maps',
				base,
				`https://www.google.com/maps?q=${enc(pair)}`
			);
			direct('bing-maps', 'map', 'Bing Maps', base, `https://www.bing.com/maps?q=${enc(pair)}`);
			break;
		}
		default:
			break;
	}

	return rows;
}

function manualTarget(
	id: string,
	group: ResearchGroup,
	labelKey: string,
	noteKey: string,
	access: ResearchAccess,
	url?: string
): ResearchTarget {
	return { id, group, labelKey, noteKey, access, ...(url ? { url } : {}) };
}

const WAYBACK_TARGET = manualTarget(
	'wayback',
	'archive',
	'osintResearchTargetWayback',
	'osintResearchTargetWaybackNote',
	'limited',
	'https://web.archive.org/'
);

function manualTargetsFor(type: EntityType): ResearchTarget[] {
	switch (type) {
		case 'person':
			return [
				manualTarget(
					'records',
					'archive',
					'osintResearchTargetRecords',
					'osintResearchTargetRecordsNote',
					'manual'
				),
				manualTarget(
					'archive',
					'archive',
					'osintResearchTargetArchive',
					'osintResearchTargetArchiveNote',
					'manual'
				),
				WAYBACK_TARGET
			];
		case 'organization':
			return [
				manualTarget(
					'register',
					'registry',
					'osintResearchTargetRegister',
					'osintResearchTargetRegisterNote',
					'manual'
				),
				WAYBACK_TARGET
			];
		case 'username':
			return [
				manualTarget(
					'profile',
					'social',
					'osintResearchTargetProfile',
					'osintResearchTargetProfileNote',
					'manual'
				),
				WAYBACK_TARGET
			];
		case 'location':
		case 'coordinates':
			return [
				manualTarget(
					'maps',
					'map',
					'osintResearchTargetMaps',
					'osintResearchTargetMapsNote',
					'manual'
				),
				WAYBACK_TARGET
			];
		case 'document':
		case 'event':
			return [
				manualTarget(
					'catalog',
					'archive',
					'osintResearchTargetCatalog',
					'osintResearchTargetCatalogNote',
					'manual'
				),
				WAYBACK_TARGET
			];
		default:
			return [WAYBACK_TARGET];
	}
}

/** What a deep research pass on this entity should cover. */
export function buildResearchPlan(
	entity: Pick<OsintEntity, 'id' | 'type' | 'label' | 'fields'>
): ResearchPlan {
	const variants = searchVariants(entity, 5);
	return {
		entityId: entity.id,
		variants,
		queries: queriesFor(entity, variants),
		targets: manualTargetsFor(entity.type)
	};
}

export function isResearchResult(value: unknown): value is ResearchResult {
	return RESEARCH_RESULTS.includes(value as ResearchResult);
}
