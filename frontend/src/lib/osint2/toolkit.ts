/** Where an entity can be looked up further, outside this tool.
 *
 * Links only: nothing is fetched here. The catalog stays short on purpose -
 * one working search per purpose beats a wall of dead services - and every
 * value is URL-encoded before it enters a template. */
import type { OsintEntity } from './types.js';

export interface ExternalLink {
	label: string;
	url: string;
	/** A direct page for this value, or a search that needs the label. */
	kind: 'direct' | 'search';
}

const enc = encodeURIComponent;
const search = (engine: string, value: string) => `${engine}${enc(value)}`;
const GOOGLE = 'https://www.google.com/search?q=';
const BING = 'https://www.bing.com/search?q=';
const DUCK = 'https://duckduckgo.com/?q=';
const WIKI = 'https://en.wikipedia.org/w/index.php?search=';

function coordinates(entity: OsintEntity): string | null {
	const lat = entity.fields.lat ?? entity.label.split(',')[0]?.trim();
	const lng = entity.fields.lng ?? entity.label.split(',')[1]?.trim();
	return lat && lng && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))
		? `${Number(lat)},${Number(lng)}`
		: null;
}

/** Links that fit the entity's type. Always returns at least the search engines. */
export function externalLinks(entity: OsintEntity): ExternalLink[] {
	const value = entity.label.trim();
	const base: ExternalLink[] = [
		{ label: 'Google', url: search(GOOGLE, `"${value}"`), kind: 'search' },
		{ label: 'Bing', url: search(BING, `"${value}"`), kind: 'search' },
		{ label: 'DuckDuckGo', url: search(DUCK, `"${value}"`), kind: 'search' }
	];
	const add = (...links: ExternalLink[]) => [...base, ...links];

	switch (entity.type) {
		case 'person':
		case 'organization':
			return add(
				{ label: 'Wikipedia', url: search(WIKI, value), kind: 'search' },
				{ label: 'X', url: search('https://x.com/search?q=', value), kind: 'search' },
				{
					label: 'LinkedIn',
					url: search('https://www.linkedin.com/search/results/all/?keywords=', value),
					kind: 'search'
				}
			);
		case 'username':
			return add(
				{
					label: 'GitHub',
					url: `https://github.com/${enc(value.replace(/^@/, ''))}`,
					kind: 'direct'
				},
				{ label: 'X', url: `https://x.com/${enc(value.replace(/^@/, ''))}`, kind: 'direct' },
				{ label: 'Telegram', url: `https://t.me/${enc(value.replace(/^@/, ''))}`, kind: 'direct' }
			);
		case 'email':
			return add(
				{
					label: 'Have I Been Pwned',
					url: `https://haveibeenpwned.com/account/${enc(value)}`,
					kind: 'direct'
				},
				{ label: 'Hunter', url: `https://hunter.io/email-verifier/${enc(value)}`, kind: 'direct' }
			);
		case 'phone': {
			const digits = value.replace(/[^\d]/g, '');
			return add(
				{ label: 'sync.me', url: `https://sync.me/search/?number=${enc(digits)}`, kind: 'direct' },
				{ label: 'WhatsApp', url: `https://wa.me/${enc(digits)}`, kind: 'direct' }
			);
		}
		case 'domain':
			return add(
				{ label: 'crt.sh', url: `https://crt.sh/?q=${enc(`%.${value}`)}`, kind: 'direct' },
				{ label: 'who.is', url: `https://who.is/whois/${enc(value)}`, kind: 'direct' },
				{ label: 'urlscan', url: `https://urlscan.io/domain/${enc(value)}`, kind: 'direct' },
				{
					label: 'VirusTotal',
					url: `https://www.virustotal.com/gui/domain/${enc(value)}`,
					kind: 'direct'
				},
				{
					label: 'Wayback Machine',
					url: `https://web.archive.org/web/*/${enc(value)}`,
					kind: 'direct'
				}
			);
		case 'url':
			return add(
				{
					label: 'Wayback Machine',
					url: `https://web.archive.org/web/*/${enc(value)}`,
					kind: 'direct'
				},
				{ label: 'urlscan', url: `https://urlscan.io/search/#${enc(value)}`, kind: 'direct' }
			);
		case 'ip':
			return add(
				{ label: 'ipinfo', url: `https://ipinfo.io/${enc(value)}`, kind: 'direct' },
				{ label: 'Shodan', url: `https://www.shodan.io/host/${enc(value)}`, kind: 'direct' },
				{
					label: 'AbuseIPDB',
					url: `https://www.abuseipdb.com/check/${enc(value)}`,
					kind: 'direct'
				},
				{
					label: 'VirusTotal',
					url: `https://www.virustotal.com/gui/ip-address/${enc(value)}`,
					kind: 'direct'
				}
			);
		case 'asn':
			return add({
				label: 'bgp.he.net',
				url: `https://bgp.he.net/${enc(value.startsWith('AS') ? value.toUpperCase() : `AS${value}`)}`,
				kind: 'direct'
			});
		case 'hash':
			return add(
				{
					label: 'VirusTotal',
					url: `https://www.virustotal.com/gui/search/${enc(value)}`,
					kind: 'direct'
				},
				{
					label: 'MalwareBazaar',
					url: `https://bazaar.abuse.ch/sample/${enc(value)}/`,
					kind: 'direct'
				},
				{
					label: 'Hybrid Analysis',
					url: `https://www.hybrid-analysis.com/search?query=${enc(value)}`,
					kind: 'direct'
				}
			);
		case 'crypto':
			return add({
				label: /^0x/i.test(value) ? 'Etherscan' : 'Blockchain.com',
				url: /^0x/i.test(value)
					? `https://etherscan.io/address/${enc(value)}`
					: `https://blockchain.com/btc/address/${enc(value)}`,
				kind: 'direct'
			});
		case 'iban':
			return add({
				label: 'Wise IBAN checker',
				url: `https://wise.com/iban-checker?iban=${enc(value)}`,
				kind: 'direct'
			});
		case 'coordinates':
		case 'location': {
			const pair = coordinates(entity);
			if (!pair) return base;
			return add(
				{
					label: 'OpenStreetMap',
					url: `https://www.openstreetmap.org/?mlat=${pair.split(',')[0]}&mlon=${pair.split(',')[1]}#map=15/${pair}`,
					kind: 'direct'
				},
				{ label: 'Google Maps', url: `https://www.google.com/maps?q=${enc(pair)}`, kind: 'direct' },
				{ label: 'Bing Maps', url: `https://www.bing.com/maps?q=${enc(pair)}`, kind: 'direct' }
			);
		}
		default:
			return base;
	}
}
