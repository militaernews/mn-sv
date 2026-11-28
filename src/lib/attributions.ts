/** Providers credited on https://minimap.technology/attributions/ and used by geo / the site. */
export interface Attribution {
	name: string;
	url: string;
	license: string;
	licenseUrl?: string;
	note: string;
	group: 'maps' | 'imagery' | 'data' | 'icons';
	/** true when geo has a live integration; false means a linked dataset/provider only. */
	integrated: boolean;
}

export const ATTRIBUTIONS: Attribution[] = [
	{
		name: 'OpenStreetMap contributors',
		url: 'https://www.openstreetmap.org/copyright',
		license: 'ODbL 1.0',
		licenseUrl: 'https://opendatacommons.org/licenses/odbl/1-0/',
		note: 'Base maps, boundaries, localities, energy infrastructure, data centres and semiconductor fabs.',
		group: 'maps',
		integrated: true
	},
	{
		name: 'adsb.lol',
		url: 'https://adsb.lol/',
		license: 'ODbL 1.0',
		licenseUrl: 'https://opendatacommons.org/licenses/odbl/1-0/',
		note: 'Live aircraft positions from a community ADS-B feeder network.',
		group: 'data',
		integrated: true
	},
	{
		name: 'Transport for London',
		url: 'https://tfl.gov.uk/info-for/open-data-users/our-open-data',
		license: 'TfL Open Data',
		note: 'London traffic camera locations and imagery; contains OS data © Crown copyright 2016 and Geomni UK Map data © 2019.',
		group: 'data',
		integrated: false
	},
	{
		name: 'Global Energy Monitor',
		url: 'https://globalenergymonitor.org/projects/global-coal-mine-tracker/',
		license: 'CC BY 4.0',
		licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
		note: 'Global Coal Mine Tracker (August 2026 release).',
		group: 'data',
		integrated: false
	},
	{
		name: 'World Bank and IMF',
		url: 'https://datacatalog.worldbank.org/search/dataset/0037580/global-shipping-traffic-density',
		license: 'CC BY 4.0',
		licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
		note: 'Global Shipping Traffic Density, January 2015 to February 2021.',
		group: 'data',
		integrated: false
	},
	{
		name: 'GeoNames',
		url: 'https://www.geonames.org/',
		license: 'CC BY 4.0',
		licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
		note: 'Locality and population data.',
		group: 'data',
		integrated: false
	},
	{
		name: 'Copernicus Sentinel-2',
		url: 'https://sentinels.copernicus.eu/',
		license: 'Sentinel Data Legal Notice',
		licenseUrl: 'https://cds.climate.copernicus.eu/licences/ec-sentinel',
		note: 'Contains modified Copernicus Sentinel data 2025–2026.',
		group: 'imagery',
		integrated: false
	},
	{
		name: 'Cesium ion and Bing Maps',
		url: 'https://cesium.com/learn/ion/content-usage-and-attribution-guide/',
		license: 'Provider credits',
		note: 'Base imagery supplied through Cesium ion; provider-specific credits apply.',
		group: 'imagery',
		integrated: false
	},
	{
		name: 'game-icons.net',
		url: 'https://game-icons.net/',
		license: 'CC BY 3.0',
		licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
		note: 'Icons by Delapouite, Lorc, Quoting, Skoll and sbed.',
		group: 'icons',
		integrated: false
	}
];

export const ATTRIBUTION_GROUPS = [
	{ key: 'maps', label: 'Maps and geographic data' },
	{ key: 'data', label: 'Live and open data' },
	{ key: 'imagery', label: 'Satellite and base imagery' },
	{ key: 'icons', label: 'Icons' }
] as const;
