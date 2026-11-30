/**
 * Datenquellen-Service für externe APIs
 * - NASA FIRMS (Feuer- und Wärmequellen)
 * - ADS-B Exchange (Flugverkehr)
 * - Maritime Tracker (Schiffe)
 */

export interface FireData {
	lat: number;
	lng: number;
	confidence: number;
	date: string;
	source: 'MODIS' | 'VIIRS';
}

export interface FlightData {
	icao: string;
	callsign: string;
	lat: number;
	lng: number;
	altitude: number;
	speed: number;
	heading: number;
	timestamp: number;
}

export interface InfrastructureData {
	name: string;
	kind: string;
	lat: number;
	lng: number;
}

export interface VesselData {
	mmsi: string;
	name: string;
	lat: number;
	lng: number;
	speed: number;
	heading: number;
	timestamp: number;
	shipType: string;
}

/**
 * NASA EONET API - Feuer- und Wärmequellendaten (Kostenlose Alternative ohne Key)
 */
export async function fetchNASAEonetData(
	bounds: { north: number; south: number; east: number; west: number },
	daysBack: number = 20
): Promise<FireData[]> {
	try {
		const url = `https://eonet.gsfc.nasa.gov/api/v3/events?category=wildfires&status=open&days=${daysBack}&bbox=${bounds.west},${bounds.north},${bounds.east},${bounds.south}`;

		const response = await fetch(url);
		if (!response.ok) throw new Error(`NASA EONET API error: ${response.statusText}`);

		const data = await response.json();

		return (data.events || []).flatMap((event: any) => {
			return event.geometry.map((geom: any) => ({
				lat: geom.coordinates[1],
				lng: geom.coordinates[0],
				confidence: 100, // EONET liefert bestätigte Ereignisse
				date: geom.date || new Date().toISOString(),
				source: 'VIIRS'
			}));
		});
	} catch (error) {
		console.error('NASA EONET fetch error:', error);
		return [];
	}
}

/**
 * NASA FIRMS API - Feuer- und Wärmequellendaten
 * Benötigt: NASA API Key
 */
export async function fetchNASAFirmsData(
	bounds: { north: number; south: number; east: number; west: number },
	apiKey: string,
	daysBack: number = 7
): Promise<FireData[]> {
	// Falls kein Key vorhanden ist, nutze EONET
	if (!apiKey) return fetchNASAEonetData(bounds, daysBack);

	try {
		const endDate = new Date();
		const startDate = new Date(endDate.getTime() - daysBack * 24 * 60 * 60 * 1000);

		const formattedStart = startDate.toISOString().split('T')[0];

		const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${apiKey}/VIIRS_SNPP_NRT/${bounds.west},${bounds.south},${bounds.east},${bounds.north}/1/${formattedStart}`;

		const response = await fetch(url);
		if (!response.ok) throw new Error(`NASA FIRMS API error: ${response.statusText}`);

		const csv = await response.text();
		const lines = csv.split('\n').slice(1); // Skip header

		return lines
			.filter((line) => line.trim())
			.map((line) => {
				const parts = line.split(',');
				const lat = parts[2];
				const lng = parts[3];
				const confidence = parts[6];
				const date = parts[8];
				return {
					lat: parseFloat(lat),
					lng: parseFloat(lng),
					confidence: parseFloat(confidence) || 0,
					date: date?.trim() || new Date().toISOString(),
					source: 'VIIRS'
				};
			});
	} catch (error) {
		console.error('NASA FIRMS fetch error:', error);
		return fetchNASAEonetData(bounds, daysBack);
	}
}

/**
 * ADS-B Exchange API - Flugverkehrsdaten
 * Kostenlose API ohne Authentifizierung
 */
export async function fetchADSBExchangeData(bounds: {
	north: number;
	south: number;
	east: number;
	west: number;
}): Promise<FlightData[]> {
	try {
		// ADS-B Exchange API mit Bounding Box
		const url = `https://adsbexchange-api.abcs.io/api/aircraft/json?bounds=${bounds.south},${bounds.west},${bounds.north},${bounds.east}`;

		const response = await fetch(url, {
			headers: {
				'User-Agent': 'geo-sv-tracker/1.0'
			}
		});

		if (!response.ok) throw new Error(`ADS-B Exchange API error: ${response.statusText}`);

		const data = await response.json();

		return (data.ac || [])
			.filter((aircraft: any) => aircraft.lat && aircraft.lon)
			.map((aircraft: any) => ({
				icao: aircraft.icao || '',
				callsign: aircraft.flight?.trim() || 'N/A',
				lat: aircraft.lat,
				lng: aircraft.lon,
				altitude: aircraft.alt_baro || 0,
				speed: aircraft.gs || 0,
				heading: aircraft.track || 0,
				timestamp: Date.now()
			}));
	} catch (error) {
		console.error('ADS-B Exchange fetch error:', error);
		return [];
	}
}

/**
 * Maritime Tracker API - Schiffsverfolgungsdaten
 * Nutzt OpenSeaMap oder ähnliche öffentliche APIs
 */
export async function fetchMaritimeTrackerData(bounds: {
	north: number;
	south: number;
	east: number;
	west: number;
}): Promise<VesselData[]> {
	try {
		// Schiffe im Bereich abrufen (vereinfachte API)
		const url = `https://www.marinetraffic.com/api/v3/json/absmproximitysearch?key=YOUR_KEY&timespan=60&box=${bounds.south},${bounds.west},${bounds.north},${bounds.east}`;

		// Alternative: Verwende AIS-Daten von öffentlichen Quellen
		// Für diese Demo verwenden wir einen Mock-Datensatz
		return getMockMaritimeData(bounds);
	} catch (error) {
		console.error('Maritime Tracker fetch error:', error);
		return getMockMaritimeData(bounds);
	}
}

/**
 * Mock-Daten für Maritime Tracker (für Demo ohne API-Key)
 */
function getMockMaritimeData(bounds: {
	north: number;
	south: number;
	east: number;
	west: number;
}): VesselData[] {
	return [
		{
			mmsi: '636019827',
			name: 'CONTAINER SHIP 1',
			lat: (bounds.north + bounds.south) / 2 + 0.1,
			lng: (bounds.east + bounds.west) / 2 - 0.1,
			speed: 15.5,
			heading: 45,
			timestamp: Date.now(),
			shipType: 'Cargo'
		},
		{
			mmsi: '636019828',
			name: 'TANKER 1',
			lat: (bounds.north + bounds.south) / 2 - 0.1,
			lng: (bounds.east + bounds.west) / 2 + 0.1,
			speed: 12.3,
			heading: 270,
			timestamp: Date.now(),
			shipType: 'Tanker'
		}
	];
}

/**
 * adsb.lol - free live aircraft positions (credited on minimap.technology/attributions/).
 */
export async function fetchADSBLolData(bounds: {
	north: number;
	south: number;
	east: number;
	west: number;
}): Promise<FlightData[]> {
	try {
		const lat = (bounds.north + bounds.south) / 2;
		const lon = (bounds.east + bounds.west) / 2;
		const distance = Math.max(
			10,
			Math.min(
				250,
				Math.ceil(Math.max(bounds.north - bounds.south, bounds.east - bounds.west) * 55)
			)
		);
		const response = await fetch(`https://api.adsb.lol/v2/lat/${lat}/lon/${lon}/dist/${distance}`);
		if (!response.ok) throw new Error(`adsb.lol API error: ${response.statusText}`);
		const data = await response.json();
		return (data.ac || [])
			.filter(
				(aircraft: any) => typeof aircraft.lat === 'number' && typeof aircraft.lon === 'number'
			)
			.map((aircraft: any) => ({
				icao: aircraft.hex || '',
				callsign: aircraft.flight?.trim() || aircraft.hex || 'N/A',
				lat: aircraft.lat,
				lng: aircraft.lon,
				altitude: aircraft.alt_baro || 0,
				speed: aircraft.gs || 0,
				heading: aircraft.track || 0,
				timestamp: Date.now()
			}));
	} catch (error) {
		console.error('adsb.lol fetch error:', error);
		return [];
	}
}

/**
 * OpenStreetMap infrastructure via Overpass: power plants, substations and data centres.
 */
export async function fetchOSMInfrastructure(bounds: {
	north: number;
	south: number;
	east: number;
	west: number;
}): Promise<InfrastructureData[]> {
	const query = `[out:json][timeout:20];(
    node["power"="plant"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
    node["power"="substation"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
    node["man_made"="data_centre"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
  );out center 200;`;
	try {
		const response = await fetch('https://overpass-api.de/api/interpreter', {
			method: 'POST',
			body: new URLSearchParams({ data: query }),
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
		});
		if (!response.ok) throw new Error(`Overpass API error: ${response.statusText}`);
		const data = await response.json();
		return (data.elements || [])
			.filter((element: any) => typeof element.lat === 'number' && typeof element.lon === 'number')
			.map((element: any) => ({
				name: element.tags?.name || element.tags?.['power'] || 'OSM object',
				kind: element.tags?.power || element.tags?.man_made || 'infrastructure',
				lat: element.lat,
				lng: element.lon
			}));
	} catch (error) {
		console.error('Overpass fetch error:', error);
		return [];
	}
}

/**
 * Kombinierte Datenabfrage für alle Quellen
 */
export async function fetchAllDataSources(
	bounds: { north: number; south: number; east: number; west: number },
	options: {
		nasaApiKey?: string;
		includeFires?: boolean;
		includeFlights?: boolean;
		includeVessels?: boolean;
		includeInfrastructure?: boolean;
	} = {}
): Promise<{
	fires: FireData[];
	flights: FlightData[];
	vessels: VesselData[];
	infrastructure: InfrastructureData[];
}> {
	const [fires, flights, vessels, infrastructure] = await Promise.all([
		options.includeFires && options.nasaApiKey
			? fetchNASAFirmsData(bounds, options.nasaApiKey)
			: Promise.resolve([]),
		options.includeFlights ? fetchADSBLolData(bounds) : Promise.resolve([]),
		options.includeVessels ? fetchMaritimeTrackerData(bounds) : Promise.resolve([]),
		options.includeInfrastructure ? fetchOSMInfrastructure(bounds) : Promise.resolve([])
	]);

	return {
		fires: fires || [],
		flights: flights || [],
		vessels: vessels || [],
		infrastructure: infrastructure || []
	};
}
