/** Takes tracking parameters and redirects out of links. Pure and testable. */

/** Parameters that only say where a click came from, on any site. */
const TRACKERS =
	/^(utm_\w+|mtm_\w+|pk_\w+|piwik_\w+|hsa_\w+|at_(medium|campaign|link_\w+|format|ptr_\w+|bbc_\w+)|fbclid|fb_(action_ids|action_types|source|ref)|mibextid|__cft__.*|__tn__|gclid|gclsrc|gbraid|wbraid|dclid|srsltid|_ga|_gl|msclkid|yclid|ysclid|_openstat|twclid|ttclid|li_fat_id|igshid|igsh|epik|sc_(campaign|channel|cid|content|country|geo|medium|outcome)|mc_(cid|eid)|mkt_tok|_hsenc|_hsmi|hsctatracking|vero_(id|conv)|oly_(enc|anon)_id|wt_(mc|zmc)|wickedid|cmpid|ncid|ref_(src|url)|rb_clickid|s_cid|spm|scm|si)$/i;

/** Parameters that track on one site but may mean something elsewhere. */
const BY_SITE: [RegExp, RegExp][] = [
	[/(^|\.)(x|twitter)\.com$/, /^(s|t|cn|cxt)$/],
	[
		/(^|\.)tiktok\.com$/,
		/^(_t|_r|is_from_webapp|sender_device|web_id|is_copy_url|share_\w+|u_code)$/
	],
	[/(^|\.)(youtube\.com|youtu\.be)$/, /^(feature|pp|ab_channel)$/],
	[/(^|\.)instagram\.com$/, /^(igs|igshid|ig_\w+)$/],
	[/(^|\.)facebook\.com$/, /^(ref|refsrc|refid|sfnsn|rdid|share_url|paipv|eav|_rdr)$/],
	[/(^|\.)linkedin\.com$/, /^(trackingId|trk|lipi|rcm|originalSubdomain|midToken|midSig)$/i],
	[/(^|\.)reddit\.com$/, /^(share_id|ref_source|rdt|context_src)$/],
	[
		/(^|\.)amazon\.[a-z.]+$/,
		/^(ref_?|pd_rd_\w+|pf_rd_\w+|psc|qid|sr|crid|sprefix|dib|dib_tag|linkcode|tag)$/i
	],
	[
		/(^|\.)google\.[a-z.]+$/,
		/^(ved|ei|sca_esv|sxsrf|gs_lcp|gs_lcrp|gs_l|usg|sa|sclient|oq|biw|bih|iflsig|uact|sei)$/
	]
];

/** Services that wrap a link to count the click, and where they keep the real address. */
const WRAPPERS: [RegExp, RegExp | null, string[]][] = [
	[/^(l|lm|l\.messenger)\.(facebook|instagram|threads|messenger)\.(com|net)$/, null, ['u']],
	[/(^|\.)google\.[a-z.]+$/, /^\/url$/, ['q', 'url']],
	[/(^|\.)youtube\.com$/, /^\/redirect$/, ['q']],
	[/(^|\.)vk\.(com|ru)$/, /^\/away(\.php)?$/, ['to']],
	[/^out\.reddit\.com$/, null, ['url']],
	[/(^|\.)linkedin\.com$/, /^\/(redir\/redirect|safety\/go)\/?$/, ['url']],
	[/(^|\.)duckduckgo\.com$/, /^\/l\/?$/, ['uddg']],
	[/(^|\.)steamcommunity\.com$/, /^\/linkfilter\/?$/, ['u', 'url']],
	[/^t\.umblr\.com$/, /^\/redirect$/, ['z']],
	[/^slack-redir\.net$/, /^\/link$/, ['url']],
	[/(^|\.)safelinks\.protection\.outlook\.com$/, null, ['url']],
	[/^t(elegram)?\.me$/, /^\/iv$/, ['url']]
];

/** Turns `xn--80ak6aa92e.com` back into the letters it stands for (RFC 3492). */
export function readableHost(host: string): string {
	return host
		.split('.')
		.map((part) => (part.startsWith('xn--') ? (fromPunycode(part.slice(4)) ?? part) : part))
		.join('.');
}

function fromPunycode(text: string): string | null {
	const cut = text.lastIndexOf('-');
	const out = cut > 0 ? [...text.slice(0, cut)].map((char) => char.codePointAt(0)!) : [];
	let [code, index, bias] = [128, 0, 72];
	let at = cut > 0 ? cut + 1 : 0;
	while (at < text.length) {
		const before = index;
		for (let weight = 1, k = 36; ; k += 36) {
			const char = text.charCodeAt(at++) | 32;
			const digit =
				char >= 97 && char <= 122 ? char - 97 : char >= 48 && char <= 57 ? char - 22 : -1;
			if (digit < 0) return null;
			index += digit * weight;
			const limit = Math.min(26, Math.max(1, k - bias));
			if (digit < limit) break;
			weight *= 36 - limit;
		}
		const size = out.length + 1;
		let delta = Math.floor((index - before) / (before ? 2 : 700));
		delta += Math.floor(delta / size);
		let k = 0;
		for (; delta > 455; k += 36) delta = Math.floor(delta / 35);
		bias = k + Math.floor((36 * delta) / (delta + 38));
		code += Math.floor(index / size);
		index %= size;
		if (code > 0x10ffff) return null;
		out.splice(index++, 0, code);
	}
	return String.fromCodePoint(...out);
}

export interface LinkPart {
	text: string;
	/** Taken out of the clean link. */
	cut: boolean;
}

export interface CleanLink {
	/** The link without trackers. */
	url: string;
	host: string;
	/** Names of the parameters that were taken out. */
	removed: string[];
	/** The service the real link was wrapped in, e.g. `l.facebook.com`. */
	wrapper?: string;
	/** The real link before cleaning, piece by piece. */
	parts: LinkPart[];
}

/** An http address, also without `https://` in front. Null for anything else, so the result
 *  is always safe to open. */
export function readUrl(text: string): URL | null {
	const raw = text.trim();
	if (!raw || /\s/.test(raw)) return null;
	const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(raw) && !/^[\w.-]+:\d+(\/|$)/.test(raw);
	if (!hasScheme && !/^[^/?#@:]+\.(\p{L}{2,}|xn--[\w-]+)(?=[/?#:]|$)/iu.test(raw)) return null;
	try {
		const url = new URL(hasScheme ? raw : `https://${raw}`);
		return /^https?:$/.test(url.protocol) && url.hostname.includes('.') ? url : null;
	} catch {
		return null;
	}
}

function unwrap(url: URL): URL | null {
	const wrapper = WRAPPERS.find(
		([host, path]) => host.test(url.hostname) && (!path || path.test(url.pathname))
	);
	if (!wrapper) return null;
	for (const key of wrapper[2]) {
		const inner = readUrl(url.searchParams.get(key) ?? '');
		if (inner) return inner;
	}
	return null;
}

const nameOf = (pair: string) => {
	const name = pair.split('=')[0].replaceAll('+', ' ');
	try {
		return decodeURIComponent(name);
	} catch {
		return name;
	}
};

export function cleanLink(text: string): CleanLink | null {
	let url = readUrl(text);
	if (!url) return null;
	let wrapper: string | undefined;
	// A wrapped link can be wrapped again, but not for ever.
	for (let depth = 0; depth < 4; depth++) {
		const inner = unwrap(url);
		if (!inner) break;
		wrapper ??= url.hostname;
		url = inner;
	}
	const host = url.hostname;
	const local = BY_SITE.filter(([site]) => site.test(host)).map(([, names]) => names);
	const isTracker = (name: string) =>
		TRACKERS.test(name) || local.some((names) => names.test(name));

	// Cut from the text itself: rebuilding the query would rewrite the parts that stay.
	const pairs = url.search.slice(1).split('&').filter(Boolean);
	const kept = pairs.filter((pair) => !isTracker(nameOf(pair)));
	const base = url.href.slice(0, url.href.length - url.search.length - url.hash.length);
	const parts: LinkPart[] = [{ text: base, cut: false }];
	pairs.forEach((pair, index) => {
		parts.push({ text: `${index ? '&' : '?'}${pair}`, cut: isTracker(nameOf(pair)) });
	});
	if (url.hash) parts.push({ text: url.hash, cut: false });
	return {
		url: base + (kept.length ? `?${kept.join('&')}` : '') + url.hash,
		host: host.replace(/^www\./, ''),
		removed: [...new Set(pairs.map(nameOf).filter(isTracker))],
		...(wrapper ? { wrapper } : {}),
		parts
	};
}
