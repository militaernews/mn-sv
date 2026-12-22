/** Licences for the libraries, tools and data sources used by MilitärNews.
 * npm licences come from the installed package metadata; Python licences from
 * PyPI/classifiers; data providers from their own attribution pages. */
export interface Attribution {
	name: string;
	url: string;
	license: string;
	licenseUrl?: string;
	note: string;
	group: 'framework' | 'libraries' | 'icons' | 'data' | 'imagery' | 'bots';
	/** true when the package/provider is actually used by a deployed app. */
	integrated: boolean;
}

const MIT = 'https://opensource.org/license/mit';
const APACHE = 'https://www.apache.org/licenses/LICENSE-2.0';
const BSD3 = 'https://opensource.org/license/bsd-3-clause';
const ISC = 'https://opensource.org/license/isc-license';
const CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/';
const LGPL = 'https://www.gnu.org/licenses/lgpl-3.0.html';
const CCBY = 'https://creativecommons.org/licenses/by/4.0/';
const CCBYSA = 'https://creativecommons.org/licenses/by-sa/3.0/';
const ODBL = 'https://opendatacommons.org/licenses/odbl/1-0/';

export const ATTRIBUTIONS: Attribution[] = [
	// ── Frameworks and build tools ────────────────────────────────────────────
	{
		name: 'Svelte',
		url: 'https://svelte.dev',
		license: 'MIT',
		licenseUrl: MIT,
		note: 'UI framework for the site and all three app subpages.',
		group: 'framework',
		integrated: true
	},
	{
		name: 'SvelteKit',
		url: 'https://kit.svelte.dev',
		license: 'MIT',
		licenseUrl: MIT,
		note: 'Routing, server rendering and form actions.',
		group: 'framework',
		integrated: true
	},
	{
		name: 'Vite',
		url: 'https://vite.dev',
		license: 'MIT',
		licenseUrl: MIT,
		note: 'Development server and production bundler.',
		group: 'framework',
		integrated: true
	},
	{
		name: 'Tailwind CSS',
		url: 'https://tailwindcss.com',
		license: 'MIT',
		licenseUrl: MIT,
		note: 'Utility CSS for the site, Newsmix and the brand editor.',
		group: 'framework',
		integrated: true
	},
	{
		name: 'daisyUI',
		url: 'https://daisyui.com',
		license: 'MIT',
		licenseUrl: MIT,
		note: 'Component classes used by the native app subpages.',
		group: 'framework',
		integrated: true
	},
	{
		name: 'Paraglide JS',
		url: 'https://inlang.com/m/gerre34r/library-inlang-paraglideJs',
		license: 'MIT',
		licenseUrl: MIT,
		note: 'German and English translations.',
		group: 'framework',
		integrated: true
	},
	{
		name: 'TypeScript',
		url: 'https://www.typescriptlang.org',
		license: 'Apache-2.0',
		licenseUrl: APACHE,
		note: 'Type checking across the monorepo.',
		group: 'framework',
		integrated: true
	},

	// ── Runtime libraries ─────────────────────────────────────────────────────
	{
		name: 'MapLibre GL JS',
		url: 'https://maplibre.org',
		license: 'BSD-3-Clause',
		licenseUrl: BSD3,
		note: 'The maps in geo and on the source map.',
		group: 'libraries',
		integrated: true
	},
	{
		name: 'D3 (scale, time-format)',
		url: 'https://d3js.org',
		license: 'ISC',
		licenseUrl: ISC,
		note: 'Scales and time axes in chart.',
		group: 'libraries',
		integrated: true
	},
	{
		name: 'sharp',
		url: 'https://sharp.pixelplumbing.com',
		license: 'Apache-2.0',
		licenseUrl: APACHE,
		note: 'PNG rendering for the brand editor.',
		group: 'libraries',
		integrated: true
	},
	{
		name: 'opentype.js',
		url: 'https://opentype.js.org',
		license: 'MIT',
		licenseUrl: MIT,
		note: 'Outlined glyphs for PNG brand exports.',
		group: 'libraries',
		integrated: true
	},
	{
		name: 'AWS SDK for JavaScript',
		url: 'https://aws.amazon.com/sdk-for-javascript/',
		license: 'Apache-2.0',
		licenseUrl: APACHE,
		note: 'S3-compatible avatar and thumbnail storage.',
		group: 'libraries',
		integrated: true
	},
	{
		name: 'Arctic',
		url: 'https://github.com/pilcrowOnPaper/arctic',
		license: 'MIT',
		licenseUrl: MIT,
		note: 'Google OAuth flow.',
		group: 'libraries',
		integrated: true
	},
	{
		name: 'Oslo',
		url: 'https://oslojs.dev',
		license: 'MIT',
		licenseUrl: MIT,
		note: 'Token encoding and hashing for sessions.',
		group: 'libraries',
		integrated: true
	},
	{
		name: 'Valibot / Zod',
		url: 'https://valibot.dev',
		license: 'MIT',
		licenseUrl: MIT,
		note: 'Form and MCP input validation.',
		group: 'libraries',
		integrated: true
	},
	{
		name: 'sveltekit-superforms',
		url: 'https://superforms.rocks',
		license: 'MIT',
		licenseUrl: MIT,
		note: 'Progressive enhancement for Newsmix forms.',
		group: 'libraries',
		integrated: true
	},
	{
		name: 'Iconify for Svelte',
		url: 'https://iconify.design',
		license: 'MIT',
		licenseUrl: MIT,
		note: 'Icon component; the icon sets are listed below.',
		group: 'libraries',
		integrated: true
	},
	{
		name: 'sveltekit-cookie-manager',
		url: 'https://www.npmjs.com/package/@boxfish-studio/sveltekit-cookie-manager',
		license: 'See package',
		note: 'Consent banner in Newsmix; the package does not declare an SPDX licence.',
		group: 'libraries',
		integrated: true
	},

	// ── Icon sets ─────────────────────────────────────────────────────────────
	{
		name: 'Lucide',
		url: 'https://lucide.dev',
		license: 'ISC',
		licenseUrl: ISC,
		note: 'Interface icons across the site.',
		group: 'icons',
		integrated: true
	},
	{
		name: 'Fluent / Fluent Emoji',
		url: 'https://github.com/microsoft/fluentui-system-icons',
		license: 'MIT',
		licenseUrl: MIT,
		note: 'Newsmix and chart icons.',
		group: 'icons',
		integrated: true
	},
	{
		name: 'Material Symbols / Material Design Icons',
		url: 'https://fonts.google.com/icons',
		license: 'Apache-2.0',
		licenseUrl: APACHE,
		note: 'viz icons.',
		group: 'icons',
		integrated: true
	},
	{
		name: 'Simple Icons / Logos',
		url: 'https://simpleicons.org',
		license: 'CC0-1.0',
		licenseUrl: CC0,
		note: 'Brand glyphs in the tool overview.',
		group: 'icons',
		integrated: true
	},

	// ── Bots and server-side Python ───────────────────────────────────────────
	{
		name: 'python-telegram-bot',
		url: 'https://python-telegram-bot.org',
		license: 'LGPL-3.0',
		licenseUrl: LGPL,
		note: 'All Telegram bots in this repository.',
		group: 'bots',
		integrated: true
	},
	{
		name: 'ptb-kit',
		url: 'https://github.com/militaernews/ptb-kit',
		license: 'MIT',
		licenseUrl: MIT,
		note: 'Shared bot setup helpers.',
		group: 'bots',
		integrated: true
	},
	{
		name: 'Kurigram',
		url: 'https://pypi.org/project/kurigram',
		license: 'LGPL-3.0',
		licenseUrl: LGPL,
		note: 'Telegram MTProto client used by the ingest backend.',
		group: 'bots',
		integrated: true
	},
	{
		name: 'psycopg2-binary',
		url: 'https://www.psycopg.org',
		license: 'LGPL with exceptions',
		licenseUrl: LGPL,
		note: 'Postgres driver for the server-side data API.',
		group: 'bots',
		integrated: true
	},
	{
		name: 'asyncpg',
		url: 'https://github.com/MagicStack/asyncpg',
		license: 'Apache-2.0',
		licenseUrl: APACHE,
		note: 'Async Postgres driver for the collector bots.',
		group: 'bots',
		integrated: true
	},
	{
		name: 'PyYAML',
		url: 'https://pyyaml.org',
		license: 'MIT',
		licenseUrl: MIT,
		note: 'Configuration files.',
		group: 'bots',
		integrated: true
	},
	{
		name: 'python-dotenv',
		url: 'https://github.com/theskumar/python-dotenv',
		license: 'BSD-3-Clause',
		licenseUrl: BSD3,
		note: 'Local environment files.',
		group: 'bots',
		integrated: true
	},
	{
		name: 'httpx',
		url: 'https://www.python-httpx.org',
		license: 'BSD-3-Clause',
		licenseUrl: BSD3,
		note: 'HTTP client in the bots.',
		group: 'bots',
		integrated: true
	},
	{
		name: 'Pillow',
		url: 'https://python-pillow.org',
		license: 'HPND',
		licenseUrl: 'https://opensource.org/license/hpnd',
		note: 'Image processing in the bots.',
		group: 'bots',
		integrated: true
	},
	{
		name: 'regex',
		url: 'https://github.com/mrabarnett/mrab-regex',
		license: 'Apache-2.0',
		licenseUrl: APACHE,
		note: 'Pattern matching in the bots.',
		group: 'bots',
		integrated: true
	},
	{
		name: 'Beautiful Soup',
		url: 'https://www.crummy.com/software/BeautifulSoup',
		license: 'MIT',
		licenseUrl: MIT,
		note: 'HTML parsing for link previews.',
		group: 'bots',
		integrated: true
	},
	{
		name: 'DeepL API / deepl',
		url: 'https://github.com/DeepLcom/deepl-python',
		license: 'MIT',
		licenseUrl: MIT,
		note: 'Translation in the collector.',
		group: 'bots',
		integrated: true
	},
	{
		name: 'deep-translator / googletrans',
		url: 'https://github.com/nidhaloff/deep-translator',
		license: 'MIT',
		licenseUrl: MIT,
		note: 'Fallback translation providers.',
		group: 'bots',
		integrated: true
	},
	{
		name: 'pytube',
		url: 'https://github.com/pytube/pytube',
		license: 'Unlicense',
		licenseUrl: 'https://unlicense.org/',
		note: 'Media lookup in the collector.',
		group: 'bots',
		integrated: true
	},

	// ── Data providers (kept from the geo attribution requirements) ───────────
	{
		name: 'OpenStreetMap contributors',
		url: 'https://www.openstreetmap.org/copyright',
		license: 'ODbL 1.0',
		licenseUrl: ODBL,
		note: 'Base maps, boundaries, localities, energy infrastructure and fabs.',
		group: 'data',
		integrated: true
	},
	{
		name: 'OpenFreeMap and OpenMapTiles',
		url: 'https://openfreemap.org',
		license: 'MIT / CC BY 4.0',
		licenseUrl: CCBY,
		note: 'Vector tiles of the base maps in geo, made from OpenStreetMap data.',
		group: 'data',
		integrated: true
	},
	{
		name: 'Photon by komoot',
		url: 'https://photon.komoot.io',
		license: 'Apache-2.0',
		licenseUrl: APACHE,
		note: 'Search for places in geo, on OpenStreetMap data.',
		group: 'data',
		integrated: true
	},
	{
		name: 'Overpass API (private.coffee, OpenStreetMap France)',
		url: 'https://wiki.openstreetmap.org/wiki/Overpass_API',
		license: 'ODbL 1.0',
		licenseUrl: ODBL,
		note: 'Search for landmarks around a place in geo.',
		group: 'data',
		integrated: true
	},
	{
		name: 'OpenSeaMap',
		url: 'https://www.openseamap.org',
		license: 'CC BY-SA 2.0',
		licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0/',
		note: 'Buoys, lights and harbours in geo.',
		group: 'data',
		integrated: true
	},
	{
		name: 'Tilezen terrain tiles',
		url: 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md',
		license: 'Provider credits',
		note: 'Relief in geo, from SRTM, GMTED2010, ETOPO1, EU-DEM and other elevation models.',
		group: 'data',
		integrated: true
	},
	{
		name: 'adsb.lol',
		url: 'https://adsb.lol',
		license: 'ODbL 1.0',
		licenseUrl: ODBL,
		note: 'Live aircraft positions from a community ADS-B network.',
		group: 'data',
		integrated: true
	},
	{
		name: 'Transport for London',
		url: 'https://tfl.gov.uk/info-for/open-data-users/our-open-data',
		license: 'TfL Open Data',
		note: 'London traffic cameras; contains OS data © Crown copyright and Geomni UK Map data.',
		group: 'data',
		integrated: false
	},
	{
		name: 'Global Energy Monitor',
		url: 'https://globalenergymonitor.org/projects/global-coal-mine-tracker/',
		license: 'CC BY 4.0',
		licenseUrl: CCBY,
		note: 'Global Coal Mine Tracker.',
		group: 'data',
		integrated: false
	},
	{
		name: 'World Bank and IMF',
		url: 'https://datacatalog.worldbank.org/search/dataset/0037580/global-shipping-traffic-density',
		license: 'CC BY 4.0',
		licenseUrl: CCBY,
		note: 'Global shipping traffic density.',
		group: 'data',
		integrated: false
	},
	{
		name: 'GeoNames',
		url: 'https://www.geonames.org',
		license: 'CC BY 4.0',
		licenseUrl: CCBY,
		note: 'Locality and population data.',
		group: 'data',
		integrated: false
	},
	{
		name: 'Esri World Imagery',
		url: 'https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9',
		license: 'Provider credits',
		note: 'Satellite map in geo. Sources: Esri, Maxar, Earthstar Geographics and the GIS User Community.',
		group: 'imagery',
		integrated: true
	},
	{
		name: 'OpenTopoMap',
		url: 'https://opentopomap.org',
		license: 'CC BY-SA 3.0',
		licenseUrl: CCBYSA,
		note: 'Topographic map in geo. Map data: OpenStreetMap contributors and SRTM.',
		group: 'imagery',
		integrated: true
	},
	{
		name: 'NASA GIBS and FIRMS',
		url: 'https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api',
		license: 'NASA open data',
		note: 'Daily satellite pictures and heat seen from space in geo. We acknowledge the use of imagery from NASA’s Global Imagery Browse Services and data from FIRMS, both part of NASA’s Earth science data system.',
		group: 'imagery',
		integrated: true
	},
	{
		name: 'Copernicus Sentinel-2',
		url: 'https://sentinels.copernicus.eu',
		license: 'Sentinel Data Legal Notice',
		licenseUrl: 'https://cds.climate.copernicus.eu/licences/ec-sentinel',
		note: 'Contains modified Copernicus Sentinel data.',
		group: 'imagery',
		integrated: false
	}
];

export const ATTRIBUTION_GROUPS = [
	{ key: 'framework', label: 'Frameworks and build tools' },
	{ key: 'libraries', label: 'Libraries' },
	{ key: 'icons', label: 'Icon sets' },
	{ key: 'bots', label: 'Bots and server-side' },
	{ key: 'data', label: 'Maps and open data' },
	{ key: 'imagery', label: 'Satellite and base imagery' }
] as const;
