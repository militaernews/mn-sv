/** Ready-made charts to start from. Titles and figures are content, so they stay as written. */
import type { ChartDoc, Table } from './model.js';

const kharkivJune: Table = {
	headers: ['Category', 'Destroyed', 'Damaged'],
	types: ['text', 'number', 'number'],
	rows: [
		['Panzer', '9', '0'],
		['Schützenpanzer', '13', '0'],
		['Gepanzerte Fahrzeuge', '1', '0'],
		['Mehrfachraktenwerfer', '0', '0'],
		['Selbstfahrlafetten', '0', '0'],
		['Pionierfahrzeuge', '10', '1'],
		['Radare und Jammer', '1', '0'],
		['Lastkraftwagen', '6', '1']
	]
};

const kharkivAugust: Table = {
	headers: ['Category', 'Destroyed', 'Abandoned', 'Captured', 'Damaged'],
	types: ['text', 'number', 'number', 'number', 'number'],
	rows: [
		['Tanks', '22', '0', '2', '0'],
		['AFVs', '58', '0', '0', '1'],
		['IMVs', '4', '0', '0', '0'],
		['MLRS', '1', '0', '0', '0'],
		['SP Artillery', '1', '0', '0', '2'],
		['AA Systems', '3', '0', '0', '0'],
		['Engineering', '22', '1', '0', '3'],
		['Radars', '1', '0', '0', '1'],
		['Trucks', '36', '0', '0', '1'],
		['Drones', '3', '0', '0', '0']
	]
};

const cumulative: Table = {
	headers: ['Date', 'Tanks', 'AFVs', 'Artillery'],
	types: ['date', 'number', 'number', 'number'],
	rows: [
		['2024-05-10', '2', '5', '1'],
		['2024-05-17', '5', '12', '3'],
		['2024-05-24', '9', '24', '6'],
		['2024-05-31', '14', '38', '9'],
		['2024-06-07', '18', '47', '12'],
		['2024-06-14', '22', '58', '15']
	]
};

const frontline: Table = {
	headers: ['Week', 'Ukraine', 'Russia', 'Contested'],
	types: ['text', 'number', 'number', 'number'],
	rows: [
		['W1', '42000', '38000', '1200'],
		['W2', '41800', '38100', '1250'],
		['W3', '41500', '38300', '1300'],
		['W4', '41200', '38500', '1400'],
		['W5', '41000', '38700', '1350'],
		['W6', '40900', '38900', '1200'],
		['W7', '40700', '39000', '1100']
	]
};

const june = { title: 'Russian Losses in Kharkiv', subtitle: 'June 3, 2024', table: kharkivJune };
const august = {
	title: 'Russian 2024 Kharkiv Offensive Losses',
	subtitle: 'as of 2024-08-26',
	table: kharkivAugust
};
const trend = {
	title: 'Russian Cumulative Losses — Kharkiv',
	subtitle: 'May–June 2024',
	table: cumulative
};
const front = {
	title: 'Frontline Change (km²) Over Time',
	subtitle: '2024 Eastern Front',
	table: frontline
};

export const EXAMPLES: { id: string; doc: Partial<ChartDoc> }[] = [
	{ id: 'losses', doc: { ...june, type: 'bar', palette: 'losses' } },
	{ id: 'offensive', doc: { ...august, type: 'bar', palette: 'losses', order: 'largest' } },
	{ id: 'cumulative', doc: { ...trend, type: 'line' } },
	{ id: 'frontline', doc: { ...front, type: 'area', palette: 'sides', layout: 'share' } },
	{ id: 'columns', doc: { ...june, type: 'column', palette: 'losses', format: 'square' } },
	{ id: 'shares', doc: { ...august, type: 'pie', order: 'largest', limit: 5 } },
	{ id: 'heatmap', doc: { ...august, type: 'heatmap' } },
	{ id: 'steps', doc: { ...trend, type: 'step', format: 'square' } },
	{ id: 'scatter', doc: { ...trend, type: 'scatter' } }
];

/** Shown on the first visit, so the page never starts empty. */
export const FIRST = EXAMPLES[1].doc;
