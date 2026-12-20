<!-- +page.svelte -->
<script lang="ts">
	import { onMount } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { page } from '$app/state';
	import { applyExportFonts, ensureExportFonts } from '#lib/exportFonts.js';
	import { DEFAULT_CHART_WATERMARK, normalizeChartWatermark } from '#lib/brandWatermark.js';
	import Branding from '#lib/chart/Branding.svelte';
	import { Plot, BarX, BarY, Cell, RuleX, AxisX, AxisY, Line, Dot, Text, AreaY } from 'svelteplot';
	import IBarChart from '~icons/lucide/chart-column';
	import IColumnChart from '~icons/lucide/chart-bar';
	import ILineChart from '~icons/lucide/chart-line';
	import IAreaChart from '~icons/lucide/chart-area';
	import IScatterChart from '~icons/lucide/scatter-chart';
	import IStepChart from '~icons/lucide/chart-spline';
	import IHeatmap from '~icons/lucide/grid-3x3';
	import IPieChart from '~icons/lucide/chart-pie';
	import ICamera from '~icons/lucide/camera';
	import IDownload from '~icons/lucide/download';
	import IClipboard from '~icons/lucide/clipboard';
	import IDismiss from '~icons/lucide/x';
	import ISettings from '~icons/lucide/settings';
	import ILandscape from '~icons/lucide/rectangle-horizontal';
	import IPortrait from '~icons/lucide/rectangle-vertical';
	import ITune from '~icons/lucide/sliders-horizontal';
	import ITable from '~icons/lucide/table';

	type ChartMode = 'bar' | 'column' | 'pie' | 'heatmap' | 'line' | 'area' | 'step' | 'scatter';
	type Orientation = 'landscape' | 'portrait';
	type ColType = 'text' | 'number' | 'date';

	const COL_TYPE_CYCLE: ColType[] = ['text', 'number', 'date'];

	// Portrait keeps the figure narrow (good for phone/story-format shares);
	// landscape lets it fill the panel width (good for wide news-post images).
	// Line chart also grow taller in portrait since the width can't do the
	// work of conveying "tall" the way it does for bar-height-by-category.
	const PORTRAIT_MAX_WIDTH = 560;
	const LINE_HEIGHT: Record<Orientation, number> = { landscape: 300, portrait: 420 };

	// ── STATE

	let chartMode = $state<ChartMode>('bar');
	const isBarMode = $derived(['bar', 'column', 'pie', 'heatmap'].includes(chartMode));
	let orientation = $state<Orientation>('landscape');
	let { canSvgExport = true }: { canSvgExport?: boolean } = $props();
	const chartWatermark = $derived(
		page.data?.watermark ? normalizeChartWatermark(page.data.watermark) : DEFAULT_CHART_WATERMARK
	);
	let title = $state('Russian Losses in Kharkiv');
	let subtitle = $state('as of June 3, 2024');
	let paper = $state('');
	let maxScaleValue = $state(0);
	let showAxisLabels = $state(false);
	let xAxisLabel = $state('');
	let yAxisLabel = $state('');

	type TableState = {
		headers: string[];
		colTypes: ColType[];
		rows: string[][];
	};

	let barTable = $state<TableState>({
		headers: ['Category', 'Destroyed', 'Damaged'],
		colTypes: ['text', 'number', 'number'],
		rows: [
			['Panzer', '9', '0'],
			['Schützenpanzer', '13', '0'],
			['Gepanzerte Fahrzeuge', '1', '0'],
			['Mehrfachraktenwerfer', '0', '0'],
			['Selbstfahrlafetten', '0', '0'],
			['Gezogene Artillerie', '0', '0'],
			['Luftverteidigungssysteme', '2', '0'],
			['Führungsfahrzeuge', '0', '0'],
			['Pionierfahrzeuge', '10', '1'],
			['Radare und Jammer', '1', '0'],
			['Lastkraftwagen', '6', '1'],
			['Helikopter', '0', '0'],
			['UAVs', '0', '0']
		]
	});

	let lineTable = $state<TableState>({
		headers: ['Date', 'Tanks', 'AFVs', 'Artillery'],
		colTypes: ['date', 'number', 'number', 'number'],
		rows: [
			['2024-05-10', '2', '5', '1'],
			['2024-05-17', '5', '12', '3'],
			['2024-05-24', '9', '24', '6'],
			['2024-05-31', '14', '38', '9'],
			['2024-06-07', '18', '47', '12'],
			['2024-06-14', '22', '58', '15']
		]
	});

	let legendColors = $state<Record<string, string>>({
		Destroyed: '#ff0000',
		Damaged: '#ffaa00'
	});
	let lineColors = $state<Record<string, string>>({
		Tanks: '#ff4444',
		AFVs: '#ffaa00',
		Artillery: '#44aaff'
	});

	let chartElement = $state<HTMLElement | null>(null);
	let isExporting = $state(false);
	let isLoaded = $state(false);
	let csvPasteError = $state('');
	let toast = $state('');
	let examplePickerOpen = $state(false);
	let exampleDialog = $state<HTMLDialogElement>();
	$effect(() => {
		if (!exampleDialog) return;
		if (examplePickerOpen && !exampleDialog.open) exampleDialog.showModal();
		else if (!examplePickerOpen && exampleDialog.open) exampleDialog.close();
	});

	function notify(message: string) {
		toast = message;
		setTimeout(() => (toast = ''), 2600);
	}

	function normalizeTable(table: TableState): TableState {
		return {
			headers: table.headers.map((h) => h.trim() || 'Column'),
			colTypes: table.colTypes,
			rows: table.rows
				.map((row) => row.map((cell) => String(cell ?? '').trim()))
				.filter((row) => row.some((cell) => cell !== ''))
		};
	}

	function clearData() {
		if (isBarMode)
			barTable = { headers: ['Category', 'Value'], colTypes: ['text', 'number'], rows: [] };
		else lineTable = { headers: ['Date', 'Value'], colTypes: ['date', 'number'], rows: [] };
		notify('Data cleared');
	}

	async function pasteCSVFromClipboard() {
		csvPasteError = '';
		try {
			const text = await navigator.clipboard.readText();
			if (!text?.trim()) {
				csvPasteError = 'Clipboard is empty.';
				return;
			}
			const parsed = csvToTable(text);
			if (!parsed) {
				csvPasteError = 'Could not parse clipboard as CSV — need ≥2 columns and a header row.';
				return;
			}
			if (isBarMode) barTable = normalizeTable(parsed);
			else lineTable = normalizeTable(parsed);
			notify('CSV imported');
		} catch {
			csvPasteError = 'Clipboard access denied. Please allow clipboard permissions and try again.';
		}
	}
	// ── COLUMN SETTINGS MODAL ─────────────────────────────────────────────────

	let modalOpen = $state(false);
	/** The native dialog, so focus is trapped and Escape works while it is open. */
	let settingsDialog = $state<HTMLDialogElement>();
	$effect(() => {
		if (!settingsDialog) return;
		if (modalOpen && !settingsDialog.open) settingsDialog.showModal();
		else if (!modalOpen && settingsDialog.open) settingsDialog.close();
	});
	let modalColIdx = $state(0);

	const modalColType = $derived(
		isBarMode
			? (barTable.colTypes[modalColIdx] ?? 'text')
			: (lineTable.colTypes[modalColIdx] ?? 'text')
	);

	const modalColor = $derived(
		isBarMode
			? (legendColors[barTable.headers[modalColIdx]] ?? '#888888')
			: (lineColors[lineTable.headers[modalColIdx]] ?? '#888888')
	);

	function openColModal(e: MouseEvent, colIdx: number) {
		e.stopPropagation();
		e.preventDefault();
		modalColIdx = colIdx;
		modalOpen = true;
	}

	function setModalColType(t: ColType) {
		if (isBarMode) barTable.colTypes[modalColIdx] = t;
		else lineTable.colTypes[modalColIdx] = t;
	}

	function setModalColor(color: string) {
		const key = isBarMode ? barTable.headers[modalColIdx] : lineTable.headers[modalColIdx];
		if (!key) return;
		if (isBarMode) legendColors[key] = color;
		else lineColors[key] = color;
	}

	// ── TABLE MUTATIONS ───────────────────────────────────────────────────────

	function tbl(): TableState {
		return isBarMode ? barTable : lineTable;
	}

	function addRow() {
		const t = tbl();
		t.rows.push(
			t.headers.map((_, i) => {
				const type = t.colTypes[i] ?? 'text';
				if (i === 0 && type === 'text') return 'New';
				if (type === 'date') return new Date().toISOString().slice(0, 10);
				return '0';
			})
		);
	}

	function removeRow(idx: number) {
		tbl().rows.splice(idx, 1);
	}

	function addColumn() {
		const t = tbl();
		const name = `Col${t.headers.length}`;
		t.headers.push(name);
		t.colTypes.push('number');
		t.rows.forEach((r) => r.push('0'));
	}

	function removeColumn(colIdx: number) {
		const t = tbl();
		if (t.headers.length <= 2) return;
		t.headers.splice(colIdx, 1);
		t.colTypes.splice(colIdx, 1);
		t.rows.forEach((r) => r.splice(colIdx, 1));
	}

	// ── CSV ───

	const DATE_RE = /^\d{4}-\d{2}-\d{2}$|^\d{2}[./]\d{2}[./]\d{4}$/;

	function detectColType(values: string[]): ColType {
		const ne = values.filter((v) => v.trim() !== '');
		if (!ne.length) return 'text';
		if (ne.every((v) => DATE_RE.test(v.trim()))) return 'date';
		if (ne.every((v) => !isNaN(Number(v.trim())))) return 'number';
		return 'text';
	}

	function csvToTable(csv: string): TableState | null {
		const lines = csv.trim().split(/\r?\n/).filter(Boolean);
		if (lines.length < 2) return null;
		const headers = lines[0].split(',').map((s) => s.trim());
		if (headers.length < 2) return null;
		const rows = lines.slice(1).map((line) => {
			const cells = line.split(',');
			while (cells.length < headers.length) cells.push('');
			return cells.slice(0, headers.length).map((s) => s.trim());
		});
		const colTypes = headers.map((_, ci) => detectColType(rows.map((r) => r[ci] ?? '')));
		return { headers, colTypes, rows };
	}

	// ── BAR CHART DERIVED ─────────────────────────────────────────────────────

	const legendItems = $derived(barTable.headers.slice(1).filter((h) => h !== 'Total'));

	const parsedBarData = $derived.by(() =>
		barTable.rows
			.filter((row) => row[0]?.trim())
			.map((row) => {
				const obj: Record<string, any> = { Category: row[0] };
				barTable.headers.slice(1).forEach((h, i) => {
					obj[h] = Number(row[i + 1]) || 0;
				});
				return obj;
			})
	);

	const barChartData = $derived.by(() => {
		const rows: { category: string; type: string; value: number }[] = [];
		for (const item of parsedBarData)
			for (const key of legendItems)
				if ((item[key] || 0) > 0)
					rows.push({ category: item.Category, type: key, value: item[key] });
		return rows;
	});

	const heatmapData = $derived(
		parsedBarData.flatMap((item) =>
			legendItems.map((type) => ({
				category: item.Category,
				type,
				value: item[type] || 0
			}))
		)
	);
	const PIE_COLORS = [
		'#2ec5ff',
		'#4ade80',
		'#ff7a6b',
		'#ffb454',
		'#a78bfa',
		'#f472b6',
		'#9be7ff',
		'#ffdd00'
	];
	const pieData = $derived(
		parsedBarData
			.map((item) => ({
				label: item.Category,
				value: legendItems.reduce((sum, key) => sum + (item[key] || 0), 0)
			}))
			.filter((slice) => slice.value > 0)
	);
	const pieSlices = $derived.by(() => {
		const total = pieData.reduce((sum, slice) => sum + slice.value, 0) || 1;
		let angle = -Math.PI / 2;
		return pieData.map((slice, index) => {
			const sweep = (slice.value / total) * Math.PI * 2;
			const start = angle;
			const end = angle + sweep;
			angle = end;
			const point = (a: number) => `${120 + 100 * Math.cos(a)} ${120 + 100 * Math.sin(a)}`;
			const mid = (start + end) / 2;
			return {
				...slice,
				percent: ((slice.value / total) * 100).toFixed(1),
				color: PIE_COLORS[index % PIE_COLORS.length],
				path: `M 120 120 L ${point(start)} A 100 100 0 ${sweep > Math.PI ? 1 : 0} 1 ${point(end)} Z`,
				labelX: 120 + 62 * Math.cos(mid),
				labelY: 120 + 62 * Math.sin(mid)
			};
		});
	});
	const barCategories = $derived(parsedBarData.map((d) => d.Category));
	const barMaxValue = $derived.by(() => {
		const vals = parsedBarData.flatMap((d) => legendItems.map((k) => d[k] || 0));
		return vals.length > 0 ? Math.max(1, ...vals) : 1;
	});
	const effectiveBarMax = $derived(maxScaleValue > 0 ? maxScaleValue : barMaxValue);
	const colorFill = $derived((d: { type: string }) => legendColors[d.type] ?? '#888');

	const barSegmentLabels = $derived.by(() => {
		const labels: { category: string; x: number; label: string }[] = [];
		for (const item of parsedBarData) {
			let offset = 0;
			for (const key of legendItems) {
				const v = item[key] || 0;
				if (v > 0) {
					labels.push({ category: item.Category, x: offset + v / 2, label: String(v) });
					offset += v;
				}
			}
		}
		return labels;
	});

	const barTotalLabels = $derived.by(() =>
		parsedBarData
			.map((item) => {
				const total = legendItems.reduce((s, k) => s + (item[k] || 0), 0);
				return { category: item.Category, x: total, label: String(total) };
			})
			.filter((d) => d.label !== '0')
	);

	$effect(() => {
		const defaults = ['#ff0000', '#ffaa00', '#ffdd00', '#666666'];
		const missing = legendItems.filter((item) => !legendColors[item]);
		if (missing.length === 0) return;
		const c = { ...legendColors };
		missing.forEach((item, i) => {
			c[item] = defaults[legendItems.indexOf(item) % defaults.length];
		});
		legendColors = c;
	});

	// ── LINE CHART DERIVED ────────────────────────────────────────────────────

	const lineSeriesKeys = $derived(lineTable.headers.slice(1));

	const lineSeriesData = $derived.by(() =>
		lineSeriesKeys.map((key, ki) => ({
			key,
			color: lineColors[key] ?? '#888',
			points: lineTable.rows.map((row) => ({
				x: row[0],
				y: Number(row[ki + 1] ?? 0) || 0
			}))
		}))
	);

	const lineMaxY = $derived.by(() => {
		const vals = lineTable.rows.flatMap((row) =>
			lineSeriesKeys.map((_, i) => Number(row[i + 1] ?? 0) || 0)
		);
		return vals.length > 0 ? Math.max(1, ...vals) : 1;
	});

	const effectiveLineMax = $derived(maxScaleValue > 0 ? maxScaleValue : lineMaxY);
	const lineXDomain = $derived(lineTable.rows.map((r) => r[0]));

	/** Keep only five evenly spread markers: 0, ¼, ½, ¾ and the last value. */
	function quarterTicks<T>(values: T[]): T[] {
		if (values.length <= 5) return values;
		const last = values.length - 1;
		const indices = [
			...new Set([0, Math.round(last / 4), Math.round(last / 2), Math.round((last * 3) / 4), last])
		];
		return indices.map((index) => values[index]);
	}

	const lineXQuarterTicks = $derived(quarterTicks(lineXDomain));
	const barXQuarterTicks = $derived(
		quarterTicks(
			[0, 0.25, 0.5, 0.75, 1].map((part) => Math.round(effectiveBarMax * part * 100) / 100)
		)
	);

	$effect(() => {
		const defaults = ['#ff4444', '#ffaa00', '#44aaff', '#44ff88', '#cc44ff'];
		const missing = lineSeriesKeys.filter((k) => !lineColors[k]);
		if (missing.length === 0) return;
		const c = { ...lineColors };
		missing.forEach((k) => {
			c[k] = defaults[lineSeriesKeys.indexOf(k) % defaults.length];
		});
		lineColors = c;
	});

	// ── STORAGE ───────────────────────────────────────────────────────────────

	onMount(async () => {
		const flush = () => {
			if (pendingSave !== null) localStorage.setItem('chartDataV4', pendingSave);
			pendingSave = null;
		};
		window.addEventListener('pagehide', flush);
		const saved = localStorage.getItem('chartDataV4');
		if (saved) {
			try {
				const data = JSON.parse(saved);
				if (data.title) title = data.title;
				if (data.subtitle !== undefined) subtitle = data.subtitle;
				if (data.paper !== undefined) paper = data.paper;
				if (data.maxScaleValue !== undefined) maxScaleValue = data.maxScaleValue;
				if (data.showAxisLabels !== undefined) showAxisLabels = data.showAxisLabels;
				if (data.xAxisLabel !== undefined) xAxisLabel = data.xAxisLabel;
				if (data.yAxisLabel !== undefined) yAxisLabel = data.yAxisLabel;
				if (data.barTable) barTable = data.barTable;
				if (data.lineTable) lineTable = data.lineTable;
				if (data.legendColors) legendColors = data.legendColors;
				if (data.lineColors) lineColors = data.lineColors;
				if (data.chartMode) chartMode = data.chartMode;
				if (data.orientation) orientation = data.orientation;
			} catch {}
		}
		isLoaded = true;
	});

	let pendingSave: string | null = null;

	$effect(() => {
		if (!isLoaded) return;
		pendingSave = JSON.stringify({
			title,
			subtitle,
			paper,
			maxScaleValue,
			showAxisLabels,
			xAxisLabel,
			yAxisLabel,
			barTable,
			lineTable,
			legendColors,
			lineColors,
			chartMode,
			orientation
		});
		// Editing a table changes this on every keystroke; one write per pause is
		// enough. A pending write is flushed on pagehide.
		const timer = setTimeout(() => {
			if (pendingSave !== null) localStorage.setItem('chartDataV4', pendingSave);
			pendingSave = null;
		}, 300);
		return () => clearTimeout(timer);
	});

	// ── EXAMPLES ──────────────────────────────────────────────────────────────

	function loadBarExample1() {
		chartMode = 'bar';
		title = 'Russian Losses in Kharkiv';
		subtitle = 'June 3, 2024';
		barTable = {
			headers: ['Category', 'Destroyed', 'Damaged'],
			colTypes: ['text', 'number', 'number'],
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
	}
	function loadBarExample2() {
		chartMode = 'bar';
		title = 'Russian 2024 Kharkiv Offensive Losses';
		subtitle = 'as of 2024-08-26';
		barTable = {
			headers: ['Category', 'Destroyed', 'Abandoned', 'Captured', 'Damaged'],
			colTypes: ['text', 'number', 'number', 'number', 'number'],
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
	}
	function loadLineExample1() {
		chartMode = 'line';
		title = 'Russian Cumulative Losses — Kharkiv';
		subtitle = 'May–June 2024';
		lineTable = {
			headers: ['Date', 'Tanks', 'AFVs', 'Artillery'],
			colTypes: ['date', 'number', 'number', 'number'],
			rows: [
				['2024-05-10', '2', '5', '1'],
				['2024-05-17', '5', '12', '3'],
				['2024-05-24', '9', '24', '6'],
				['2024-05-31', '14', '38', '9'],
				['2024-06-07', '18', '47', '12'],
				['2024-06-14', '22', '58', '15']
			]
		};
	}
	function loadLineExample2() {
		chartMode = 'line';
		title = 'Frontline Change (km²) Over Time';
		subtitle = '2024 Eastern Front';
		lineTable = {
			headers: ['Week', 'Ukraine', 'Russia', 'Contested'],
			colTypes: ['text', 'number', 'number', 'number'],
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
	}

	const MODES: { id: ChartMode; label: string; icon: any }[] = [
		{ id: 'bar', label: 'Bar', icon: IBarChart },
		{ id: 'column', label: 'Column', icon: IColumnChart },
		{ id: 'pie', label: 'Pie', icon: IPieChart },
		{ id: 'heatmap', label: 'Heatmap', icon: IHeatmap },
		{ id: 'line', label: 'Line', icon: ILineChart },
		{ id: 'area', label: 'Area', icon: IAreaChart },
		{ id: 'step', label: 'Step', icon: IStepChart },
		{ id: 'scatter', label: 'Scatter', icon: IScatterChart }
	];
	const CurrentIcon = $derived(MODES.find((mode) => mode.id === chartMode)?.icon);

	// Examples are presets, not just buttons for the current mode: each one
	// carries its chart type and loads its own data and title.
	const EXAMPLES: { id: string; label: string; mode: ChartMode; icon: any; load: () => void }[] = [
		{
			id: 'bar-losses',
			label: 'Equipment losses',
			mode: 'bar',
			icon: IBarChart,
			load: loadBarExample1
		},
		{
			id: 'bar-offensive',
			label: 'Offensive losses',
			mode: 'bar',
			icon: IBarChart,
			load: loadBarExample2
		},
		{
			id: 'line-cumulative',
			label: 'Cumulative trend',
			mode: 'line',
			icon: ILineChart,
			load: loadLineExample1
		},
		{
			id: 'area-frontline',
			label: 'Frontline area',
			mode: 'area',
			icon: IAreaChart,
			load: () => {
				loadLineExample2();
				chartMode = 'area';
			}
		},
		{
			id: 'column-losses',
			label: 'Loss columns',
			mode: 'column',
			icon: IColumnChart,
			load: () => {
				loadBarExample1();
				chartMode = 'column';
			}
		},
		{
			id: 'pie-losses',
			label: 'Loss shares',
			mode: 'pie',
			icon: IPieChart,
			load: () => {
				loadBarExample2();
				chartMode = 'pie';
			}
		},
		{
			id: 'heatmap-offensive',
			label: 'Loss heatmap',
			mode: 'heatmap',
			icon: IHeatmap,
			load: () => {
				loadBarExample2();
				chartMode = 'heatmap';
			}
		},
		{
			id: 'step-cumulative',
			label: 'Cumulative steps',
			mode: 'step',
			icon: IStepChart,
			load: () => {
				loadLineExample1();
				chartMode = 'step';
			}
		},
		{
			id: 'scatter-frontline',
			label: 'Frontline scatter',
			mode: 'scatter',
			icon: IScatterChart,
			load: () => {
				loadLineExample2();
				chartMode = 'scatter';
			}
		}
	];

	// ── LAYOUT

	const figureStyle = $derived(
		orientation === 'portrait' ? `max-width:${PORTRAIT_MAX_WIDTH}px` : ''
	);
	const lineHeight = $derived(LINE_HEIGHT[orientation]);

	// ── EXPORT

	/** Saves a blob under the chart title, with the given file extension. */
	function download(blob: Blob, extension: string) {
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.download = `${title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.${extension}`;
		a.href = url;
		a.click();
		setTimeout(() => URL.revokeObjectURL(url), 100);
	}

	/** Presentation properties copied onto the SVG clone, so the file keeps its
	 *  look without the page stylesheet. */
	const SVG_STYLE_PROPERTIES = [
		'fill',
		'fill-opacity',
		'stroke',
		'stroke-width',
		'stroke-opacity',
		'stroke-dasharray',
		'stroke-linecap',
		'stroke-linejoin',
		'font-family',
		'font-size',
		'font-weight',
		'font-style',
		'letter-spacing',
		'text-anchor',
		'dominant-baseline',
		'opacity'
	];

	/** The chart's own SVG: the largest one in the export area (icons are small). */
	function chartSvg(): SVGSVGElement | null {
		if (!chartElement) return null;
		let best: SVGSVGElement | null = null;
		let bestArea = 0;
		for (const svg of chartElement.querySelectorAll('svg')) {
			const box = svg.getBoundingClientRect();
			const area = box.width * box.height;
			if (area > bestArea) {
				best = svg;
				bestArea = area;
			}
		}
		return best;
	}

	function inlineSvgStyles(source: Element, clone: Element) {
		const computed = getComputedStyle(source);
		const target = clone as SVGElement;
		for (const property of SVG_STYLE_PROPERTIES) {
			const value = computed.getPropertyValue(property);
			if (value) target.style.setProperty(property, value);
		}
		for (let index = 0; index < source.children.length; index++) {
			inlineSvgStyles(source.children[index], clone.children[index]);
		}
	}

	/** Vector export: the chart SVG with its title, on the dark background. */
	async function exportAsSvg() {
		if (!chartElement || isExporting) return;
		isExporting = true;
		try {
			const chart = chartSvg();
			if (!chart) throw new Error('No chart SVG to export');
			const box = chart.getBoundingClientRect();
			const width = Math.max(1, Math.round(box.width));
			const height = Math.max(1, Math.round(box.height));
			const pad = 16;
			const header = subtitle?.trim() ? 56 : 36;
			const totalWidth = width + pad * 2;
			const totalHeight = height + header + pad;
			const ns = 'http://www.w3.org/2000/svg';
			const root = document.createElementNS(ns, 'svg');
			root.setAttribute('xmlns', ns);
			root.setAttribute('width', String(totalWidth));
			root.setAttribute('height', String(totalHeight));
			root.setAttribute('viewBox', `0 0 ${totalWidth} ${totalHeight}`);
			const background = document.createElementNS(ns, 'rect');
			background.setAttribute('width', '100%');
			background.setAttribute('height', '100%');
			background.setAttribute('fill', '#06142a');
			root.appendChild(background);
			const heading = document.createElementNS(ns, 'text');
			heading.setAttribute('x', String(totalWidth / 2));
			heading.setAttribute('y', '22');
			heading.setAttribute('text-anchor', 'middle');
			heading.setAttribute('fill', '#e6f6ff');
			heading.setAttribute('font-family', 'sans-serif');
			heading.setAttribute('font-size', '14');
			heading.setAttribute('font-weight', '600');
			heading.textContent = title;
			root.appendChild(heading);
			if (subtitle?.trim()) {
				const sub = document.createElementNS(ns, 'text');
				sub.setAttribute('x', String(totalWidth / 2));
				sub.setAttribute('y', '42');
				sub.setAttribute('text-anchor', 'middle');
				sub.setAttribute('fill', '#9fb6c9');
				sub.setAttribute('font-family', 'sans-serif');
				sub.setAttribute('font-size', '11');
				sub.textContent = subtitle;
				root.appendChild(sub);
			}
			const corner = (x: number, anchor: string, text: string) => {
				const node = document.createElementNS(ns, 'text');
				node.setAttribute('x', String(x));
				node.setAttribute('y', '22');
				node.setAttribute('text-anchor', anchor);
				node.setAttribute('fill', '#9fb6c9');
				node.setAttribute('font-family', 'sans-serif');
				node.setAttribute('font-size', '12');
				node.setAttribute('font-weight', '700');
				node.textContent = text;
				root.appendChild(node);
			};
			if (chartWatermark.asset !== 'none') corner(totalWidth - pad, 'end', 'MILITÄRNEWS');
			if (paper?.trim()) corner(pad, 'start', paper.trim());
			const clone = chart.cloneNode(true) as SVGSVGElement;
			inlineSvgStyles(chart, clone);
			clone.setAttribute('width', String(width));
			clone.setAttribute('height', String(height));
			if (!clone.getAttribute('viewBox')) clone.setAttribute('viewBox', `0 0 ${width} ${height}`);
			clone.removeAttribute('class');
			const group = document.createElementNS(ns, 'g');
			group.setAttribute('transform', `translate(${pad} ${header})`);
			group.appendChild(clone);
			root.appendChild(group);
			const xml = new XMLSerializer().serializeToString(root);
			download(
				new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n`, xml], { type: 'image/svg+xml' }),
				'svg'
			);
		} catch (e) {
			console.error(e);
			alert('Export failed.');
		} finally {
			isExporting = false;
		}
	}

	async function exportAsImage() {
		if (!chartElement) return;
		isExporting = true;
		try {
			await ensureExportFonts();
			const { default: html2canvas } = await import('html2canvas-pro');
			const canvas = await html2canvas(chartElement, {
				backgroundColor: '#06142a',
				scale: 2,
				logging: false,
				useCORS: true,
				allowTaint: true,
				onclone: (doc: Document) => {
					const exportRoot = doc.querySelector('[data-export-chart]') as HTMLElement | null;
					if (exportRoot) exportRoot.style.borderRadius = '0';
					doc
						.querySelector('[data-export-chart]')
						?.querySelectorAll('*')
						.forEach((el: Element) => {
							const h = el as HTMLElement;
							const cs = window.getComputedStyle(h);
							if (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)')
								h.style.backgroundColor = cs.backgroundColor;
							if (cs.color) h.style.color = cs.color;
							// Exports are square-cornered, except for marked elements like legend swatches.
							if (!h.hasAttribute('data-keep-radius')) h.style.borderRadius = '0';
						});
					applyExportFonts(doc.querySelector('[data-export-chart]'));
				}
			});
			canvas.toBlob((blob: Blob | null) => {
				if (blob) download(blob, 'png');
			}, 'image/png');
		} catch (e) {
			console.error(e);
			alert('Export failed.');
		} finally {
			isExporting = false;
		}
	}
</script>

{#snippet dataTable(table: TableState)}
	<table class="ch-table">
		<thead>
			<tr>
				{#each table.headers as _h, colIdx (colIdx)}
					<th>
						<div class="flex items-center gap-0.5">
							<input
								type="text"
								bind:value={table.headers[colIdx]}
								aria-label="Column name"
								class="ch-cell is-head"
							/>
							<button
								type="button"
								class="ch-icon-button"
								onclick={(e) => openColModal(e, colIdx)}
								title="Column settings"
								aria-label="Column settings for {table.headers[colIdx] ?? 'column'}"
							>
								<ISettings class="size-3.5" aria-hidden="true" />
							</button>
						</div>
					</th>
				{/each}
				<th class="w-8"><span class="sr-only">Row actions</span></th>
			</tr>
		</thead>
		<tbody>
			{#each table.rows as row, rowIdx (row)}
				<tr class="group">
					{#each row as _cell, colIdx (colIdx)}
						{const colType = $derived(table.colTypes[colIdx] ?? 'text')}
						<td>
							<input
								type={colType === 'number' ? 'number' : colType === 'date' ? 'date' : 'text'}
								bind:value={row[colIdx]}
								class="ch-cell"
								class:text-right={colType === 'number'}
								aria-label="{table.headers[colIdx] ?? 'Value'}, row {rowIdx + 1}"
							/>
						</td>
					{/each}
					<td>
						<button
							type="button"
							class="ch-icon-button ch-delete"
							onclick={() => removeRow(rowIdx)}
							title="Delete row"
							aria-label="Delete row {rowIdx + 1}"
						>
							<IDismiss class="size-3.5" aria-hidden="true" />
						</button>
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
{/snippet}

<svelte:head>
	<title>MN Chart</title>
</svelte:head>

<main class="ch-shell">
	<header class="ch-header">
		<div class="min-w-0">
			<p class="ch-eyebrow">Tool · Chart</p>
			<h1 class="ch-title">Chart</h1>
			<p class="ch-lead">
				Paste a few rows, pick a chart type, and get a clean figure for your posts.
			</p>
		</div>
		<div class="ch-header-actions">
			<button
				type="button"
				class="ch-action is-primary"
				onclick={exportAsImage}
				disabled={isExporting}
			>
				{#if isExporting}
					<span class="loading loading-spinner loading-xs" aria-hidden="true"></span>
					Exporting…
				{:else}
					<ICamera class="size-4" aria-hidden="true" />
					PNG
				{/if}
			</button>
			{#if canSvgExport}
				<button type="button" class="ch-action" onclick={exportAsSvg} disabled={isExporting}>
					<IDownload class="size-4" aria-hidden="true" />
					SVG
				</button>
			{/if}
		</div>
	</header>

	<!-- ── COLUMN SETTINGS MODAL -->
	<!-- A click on the backdrop closes the dialog; Escape and the close button work for keyboards. -->
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<dialog
		id="col_settings_modal"
		class="modal"
		bind:this={settingsDialog}
		onclose={() => (modalOpen = false)}
		onclick={(event) => {
			if (event.target === event.currentTarget) modalOpen = false;
		}}
	>
		<div class="modal-box w-80">
			<div class="mb-4 flex items-center justify-between">
				<h3 class="text-base font-semibold">Column Settings</h3>
				<button
					type="button"
					class="btn btn-circle btn-ghost btn-xs"
					aria-label={m.uiClose()}
					onclick={() => (modalOpen = false)}
				>
					<IDismiss class="size-4" />
				</button>
			</div>

			<!-- Column name -->
			<div class="form-control mb-3 gap-1">
				<span class="label py-0"><span class="label-text text-xs">Column name</span></span>
				{#if isBarMode}
					<input
						type="text"
						aria-label="Column name"
						bind:value={barTable.headers[modalColIdx]}
						class="input-bordered input input-sm"
					/>
				{:else}
					<input
						type="text"
						aria-label="Column name"
						bind:value={lineTable.headers[modalColIdx]}
						class="input-bordered input input-sm"
					/>
				{/if}
			</div>

			<!-- Data type -->
			<div class="form-control mb-3 gap-1">
				<span class="label py-0"><span class="label-text text-xs">Data type</span></span>
				<div class="join w-full" role="group" aria-label="Data type">
					{#each COL_TYPE_CYCLE as t}
						<button
							type="button"
							class="btn btn-sm join-item flex-1 {modalColType === t
								? 'btn-primary'
								: 'btn-outline'}"
							onclick={() => setModalColType(t)}
						>
							{t === 'date' ? '📅' : t === 'number' ? '#' : 'T'}&nbsp;{t}
						</button>
					{/each}
				</div>
			</div>

			<!-- Series color -->
			{#if modalColIdx > 0}
				<div class="form-control mb-3 gap-1">
					<span class="label py-0"><span class="label-text text-xs">Series color</span></span>
					<div class="flex items-center gap-3">
						<input
							type="color"
							aria-label="Series color"
							value={modalColor}
							oninput={(e) => setModalColor((e.target as HTMLInputElement).value)}
							class="h-10 w-16 cursor-pointer rounded border"
						/>
						<span class="font-mono text-sm text-base-content/70">{modalColor}</span>
					</div>
				</div>
			{/if}

			<!-- Remove column -->
			{#if (isBarMode ? barTable.headers : lineTable.headers).length > 2 && modalColIdx > 0}
				<button
					type="button"
					class="btn btn-outline btn-error btn-sm mb-3 w-full"
					onclick={() => {
						removeColumn(modalColIdx);
						modalOpen = false;
					}}
				>
					<IDismiss class="mr-1 size-4" /> Remove this column
				</button>
			{/if}

			<button
				type="button"
				class="btn btn-primary btn-sm w-full"
				onclick={() => (modalOpen = false)}
			>
				Done
			</button>
		</div>

		<!-- Click backdrop to close -->
		<form method="dialog" class="modal-backdrop">
			<button onclick={() => (modalOpen = false)}>close</button>
		</form>
	</dialog>

	<div class="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(240px,280px)_minmax(0,1fr)]">
		<!-- ── CONFIG PANEL ── -->
		<aside class="ch-config" aria-labelledby="ch-config-title">
			<div class="ch-config-head">
				<h2 id="ch-config-title" class="ch-config-title">
					<ITune class="size-4 text-[var(--accent)]" aria-hidden="true" />
					Configuration
				</h2>
			</div>

			<div class="ch-config-body">
				<section class="ch-group" aria-labelledby="ch-type-title">
					<h3 id="ch-type-title" class="ch-group-title">Chart type</h3>
					<div class="ch-modes" role="radiogroup" aria-labelledby="ch-type-title">
						{#each MODES as mode (mode.id)}
							<button
								type="button"
								role="radio"
								aria-checked={chartMode === mode.id}
								title={mode.label}
								class="ch-mode"
								class:is-on={chartMode === mode.id}
								onclick={() => (chartMode = mode.id)}
							>
								<mode.icon class="size-4" aria-hidden="true" />
								<span>{mode.label}</span>
							</button>
						{/each}
					</div>
				</section>

				<section class="ch-group" aria-labelledby="ch-orientation-title">
					<h3 id="ch-orientation-title" class="ch-group-title">Orientation</h3>
					<div class="ch-seg" role="group" aria-labelledby="ch-orientation-title">
						<button
							type="button"
							class="ch-seg-item"
							class:is-on={orientation === 'landscape'}
							aria-pressed={orientation === 'landscape'}
							onclick={() => (orientation = 'landscape')}
						>
							<ILandscape class="size-4" aria-hidden="true" /> Landscape
						</button>
						<button
							type="button"
							class="ch-seg-item"
							class:is-on={orientation === 'portrait'}
							aria-pressed={orientation === 'portrait'}
							onclick={() => (orientation = 'portrait')}
						>
							<IPortrait class="size-4" aria-hidden="true" /> Portrait
						</button>
					</div>
				</section>

				<section class="ch-group" aria-labelledby="ch-text-title">
					<h3 id="ch-text-title" class="ch-group-title">Text</h3>
					<div class="ch-fields">
						<label class="ch-field">
							<span>Chart title</span>
							<input type="text" bind:value={title} class="ch-input" />
						</label>
						<label class="ch-field">
							<span>Subtitle / date</span>
							<input type="text" bind:value={subtitle} class="ch-input" />
						</label>
						<label class="ch-field">
							<span>Paper <em>optional</em></span>
							<input
								type="text"
								bind:value={paper}
								maxlength="40"
								placeholder="e.g. MilitärNews"
								class="ch-input"
							/>
						</label>
					</div>
				</section>

				<section class="ch-group" aria-labelledby="ch-axes-title">
					<div class="flex items-center justify-between gap-2">
						<h3 id="ch-axes-title" class="ch-group-title">Axis labels</h3>
						<label class="ch-switch">
							<input type="checkbox" bind:checked={showAxisLabels} class="sr-only" />
							<span class="ch-switch-track" class:is-on={showAxisLabels} aria-hidden="true">
								<span class="ch-switch-dot"></span>
							</span>
							<span class="sr-only">Show axis labels</span>
						</label>
					</div>
					{#if showAxisLabels}
						<div class="ch-fields mt-2">
							<label class="ch-field">
								<span>X-axis label</span>
								<input
									type="text"
									bind:value={xAxisLabel}
									placeholder="e.g. Equipment type"
									class="ch-input"
								/>
							</label>
							<label class="ch-field">
								<span>Y-axis label</span>
								<input
									type="text"
									bind:value={yAxisLabel}
									placeholder="e.g. Count"
									class="ch-input"
								/>
							</label>
						</div>
					{/if}
				</section>

				<section class="ch-group" aria-labelledby="ch-scale-title">
					<h3 id="ch-scale-title" class="ch-group-title">Scale</h3>
					<label class="ch-field">
						<span>Max scale <em>0 = auto</em></span>
						<input type="number" min="0" bind:value={maxScaleValue} class="ch-input" />
					</label>
				</section>

				<section class="ch-group" aria-labelledby="ch-data-title">
					<h3 id="ch-data-title" class="ch-group-title">Data</h3>
					<div class="grid grid-cols-2 gap-2">
						<button type="button" class="ch-action" onclick={() => (examplePickerOpen = true)}>
							Example
						</button>
						<button type="button" class="ch-action" onclick={clearData}>Clear</button>
					</div>
				</section>
			</div>
		</aside>

		<!-- ── CHART + TABLE PANEL ── -->
		<div class="flex min-w-0 flex-col gap-4">
			<!-- Chart -->
			<section class="ch-card" aria-labelledby="ch-chart-title">
				<div class="ch-card-head">
					<h2 id="ch-chart-title" class="ch-card-title">
						{#if CurrentIcon}<CurrentIcon class="size-4" aria-hidden="true" />{/if}
						{MODES.find((mode) => mode.id === chartMode)?.label} chart
					</h2>
					<span class="ch-card-meta">
						{orientation === 'landscape' ? 'Landscape' : 'Portrait'}
					</span>
				</div>
				<div class="ch-card-body">
					<div
						bind:this={chartElement}
						data-export-chart
						class="chart-frame relative w-full rounded-lg bg-[#06142a] p-4 pr-6 text-[#e6f6ff] ring-1 ring-[#1c3a63]"
						style={figureStyle}
					>
						<Branding isMobile={false} />
						{#if paper?.trim()}
							<div
								class="pointer-events-none absolute top-0 left-0 z-10 px-3 py-2 text-xl font-semibold text-[#e6f6ff]"
								style:font-family="'HP Simplified', sans-serif"
							>
								{paper}
							</div>
						{/if}
						<div class="mb-6 text-center">
							<h3 class="text-md font-semibold md:text-base">{title}</h3>
							{#if subtitle?.trim()}
								<div class="mx-auto my-2 h-px w-48 bg-[#1c3a63]"></div>
								<p class="text-xs text-[#9fb6c9] md:text-sm">{subtitle}</p>
							{/if}
						</div>

						{#if isBarMode}
							{#if barCategories.length > 0}
								<div class="relative">
									<!-- Y-axis label: rotated, positioned left of the chart -->
									{#if showAxisLabels && yAxisLabel?.trim()}
										<div
											class="pointer-events-none absolute inset-y-0 left-0 flex items-center"
											style="width:16px;"
										>
											<span
												class="axis-label whitespace-nowrap text-[#9fb6c9]"
												style="writing-mode: vertical-rl; transform: rotate(180deg); font-size: 10px; line-height:1;"
											>
												{yAxisLabel}
											</span>
										</div>
									{/if}
									{#if chartMode === 'bar'}
										<Plot
											height={Math.max(200, barCategories.length * 36 + 60)}
											marginLeft={showAxisLabels && yAxisLabel?.trim() ? 156 : 140}
											marginBottom={showAxisLabels && xAxisLabel?.trim() ? 50 : 30}
											marginRight={40}
											x={{ domain: [0, effectiveBarMax], grid: true, ticks: barXQuarterTicks }}
											y={{ domain: [...barCategories].reverse(), padding: 0.2 }}
											class="color-gray-400 font-size-12 bg-transparent"
										>
											<BarX data={barChartData} x="value" y="category" fill={colorFill} inset={1} />
											<Text
												data={barSegmentLabels}
												x="x"
												y="category"
												text="label"
												fill="#e6f6ff"
												fontSize={10}
												fontWeight="600"
												textAnchor="middle"
												dy={1}
											/>
											<Text
												data={barTotalLabels}
												x="x"
												y="category"
												text="label"
												fill="#9fb6c9"
												fontSize={11}
												fontWeight="700"
												textAnchor="start"
												dx={4}
												dy={1}
											/>
											<AxisX
												title={false}
												tickFormat={(d) => String(d)}
												style="color: #9fb6c9; font-size: 11px;"
											/>
											<AxisY title={false} style="color: #9be7ff; font-size: 11px;" />
											<RuleX x={0} />
										</Plot>
									{:else if chartMode === 'column'}
										<Plot
											height={Math.max(240, barCategories.length * 36)}
											marginLeft={showAxisLabels && yAxisLabel?.trim() ? 70 : 50}
											marginBottom={showAxisLabels && xAxisLabel?.trim() ? 60 : 45}
											marginRight={20}
											x={{
												domain: barCategories,
												padding: 0.2,
												ticks: quarterTicks(barCategories)
											}}
											y={{ domain: [0, effectiveBarMax], grid: true }}
											class="color-gray-400 font-size-12 bg-transparent"
										>
											<BarY
												data={barChartData}
												x="category"
												y="value"
												fill={colorFill}
												dodgeX="middle"
											/>
											<AxisX title={false} style="color: #9fb6c9; font-size: 11px;" />
											<AxisY title={false} style="color: #9be7ff; font-size: 11px;" />
										</Plot>
									{:else if chartMode === 'pie'}
										{#if pieSlices.length > 0}
											<svg
												viewBox="0 0 240 240"
												class="mx-auto h-auto w-full max-w-md"
												role="img"
												aria-label="Pie chart of category shares"
											>
												{#each pieSlices as slice (slice.label)}
													<path d={slice.path} fill={slice.color} stroke="#06142a" stroke-width="1">
														<title>{slice.label}: {slice.percent}%</title>
													</path>
													{#if Number(slice.percent) >= 5}
														<text
															x={slice.labelX}
															y={slice.labelY}
															text-anchor="middle"
															font-size="10"
															font-weight="700"
															fill="#06142a">{slice.percent}%</text
														>
													{/if}
												{/each}
											</svg>
										{:else}
											<p class="py-12 text-center text-sm text-base-content/40">
												No data to display
											</p>
										{/if}
									{:else}
										<Plot
											height={Math.max(240, barCategories.length * 34)}
											marginLeft={showAxisLabels && yAxisLabel?.trim() ? 110 : 90}
											marginBottom={showAxisLabels && xAxisLabel?.trim() ? 60 : 40}
											marginRight={20}
											x={{ domain: legendItems, padding: 0.1 }}
											y={{ domain: [...barCategories].reverse(), padding: 0.1 }}
											color={{ scheme: 'blues' }}
											class="color-gray-400 font-size-12 bg-transparent"
										>
											<Cell data={heatmapData} x="type" y="category" fill="value" />
											<Text
												data={heatmapData}
												x="type"
												y="category"
												text={(d) => String(d.value)}
												fill="#06142a"
												fontSize={10}
												textAnchor="middle"
											/>
											<AxisX title={false} style="color: #9fb6c9; font-size: 11px;" />
											<AxisY title={false} style="color: #9be7ff; font-size: 11px;" />
										</Plot>
									{/if}
									<!-- X-axis label below bar chart -->
									{#if showAxisLabels && xAxisLabel?.trim()}
										<div class="mt-1 text-center">
											<span class="axis-label text-[#9fb6c9]" style="font-size: 10px;"
												>{xAxisLabel}</span
											>
										</div>
									{/if}
								</div>
								<!-- end relative wrapper -->
							{:else}
								<p class="py-12 text-center text-sm text-base-content/40">No data to display</p>
							{/if}
							<div class="mt-4 flex flex-wrap justify-center gap-2 text-xs md:text-sm">
								{#if chartMode === 'pie'}
									{#each pieSlices as slice (slice.label)}
										<div class="flex items-center gap-2 rounded-full bg-[#0d2648] px-3 py-1">
											<div
												class="size-2.5 rounded-sm"
												data-keep-radius
												style="background-color: {slice.color}"
											></div>
											<span class="text-[#e6f6ff]">{slice.label} · {slice.percent}%</span>
										</div>
									{/each}
								{:else}
									{#each legendItems as item (item)}
										<div class="flex items-center gap-2 rounded-full bg-[#0d2648] px-3 py-1">
											<div
												class="size-2.5 rounded-sm"
												data-keep-radius
												style="background-color: {legendColors[item]}"
											></div>
											<span class="text-[#e6f6ff]">{item}</span>
										</div>
									{/each}
								{/if}
							</div>
						{:else}
							{#if lineXDomain.length > 0}
								<div class="relative">
									<!-- Y-axis label rotated left -->
									{#if showAxisLabels && yAxisLabel?.trim()}
										<div
											class="pointer-events-none absolute inset-y-0 left-0 flex items-center"
											style="width:16px;"
										>
											<span
												class="axis-label whitespace-nowrap text-[#9fb6c9]"
												style="writing-mode: vertical-rl; transform: rotate(180deg); font-size: 10px; line-height:1;"
											>
												{yAxisLabel}
											</span>
										</div>
									{/if}
									<Plot
										height={lineHeight}
										marginLeft={showAxisLabels && yAxisLabel?.trim() ? 70 : 50}
										marginBottom={showAxisLabels && xAxisLabel?.trim() ? 65 : 50}
										marginRight={20}
										marginTop={10}
										x={{ domain: lineXDomain, grid: true, padding: 0.05, ticks: lineXQuarterTicks }}
										y={{ domain: [0, effectiveLineMax], grid: true }}
										class="color-gray-400 font-size-12 bg-transparent"
									>
										{#each lineSeriesData as series (series.key)}
											{#if chartMode === 'area'}
												<AreaY
													data={series.points}
													x="x"
													y="y"
													fill={series.color}
													fillOpacity={0.28}
												/>
											{/if}
											{#if chartMode !== 'scatter'}
												<Line
													data={series.points}
													x="x"
													y="y"
													curve={chartMode === 'step' ? 'step-after' : undefined}
													stroke={series.color}
													strokeWidth={2}
												/>
											{/if}
											<Dot
												data={series.points}
												x="x"
												y="y"
												fill={series.color}
												r={chartMode === 'scatter' ? 5 : 3}
											/>
										{/each}
										<AxisX
											title={false}
											tickFormat={(d) => String(d)}
											style="color: #9fb6c9; font-size: 11px;"
										/>
										<AxisY title={false} ticks={6} style="color: #9be7ff; font-size: 11px;" />
									</Plot>
									<!-- X-axis label below line chart -->
									{#if showAxisLabels && xAxisLabel?.trim()}
										<div class="mt-1 text-center">
											<span class="axis-label text-[#9fb6c9]" style="font-size: 10px;"
												>{xAxisLabel}</span
											>
										</div>
									{/if}
								</div>
								<!-- end relative wrapper -->
							{:else}
								<p class="py-12 text-center text-sm text-base-content/40">No data to display</p>
							{/if}
							<div class="mt-3 flex flex-wrap justify-center gap-2 text-xs md:text-sm">
								{#each lineSeriesData as s (s.key)}
									<div class="flex items-center gap-2 rounded-full bg-[#0d2648] px-3 py-1">
										<div class="h-0.5 w-4 rounded" style="background-color:{s.color}"></div>
										<div class="size-2 rounded-full" style="background-color:{s.color}"></div>
										<span class="text-[#e6f6ff]">{s.key}</span>
									</div>
								{/each}
							</div>
						{/if}
					</div>
				</div>
			</section>

			<!-- Data Editor -->
			<section class="ch-card" aria-labelledby="ch-data-editor-title">
				<div class="ch-card-head">
					<h2 id="ch-data-editor-title" class="ch-card-title">
						<ITable class="size-4" aria-hidden="true" /> Data editor
					</h2>
					<div class="flex flex-wrap gap-1">
						<button type="button" class="ch-action ch-action-sm" onclick={addRow}>+ Row</button>
						<button type="button" class="ch-action ch-action-sm" onclick={addColumn}
							>+ Column</button
						>
						<button type="button" class="ch-action ch-action-sm" onclick={pasteCSVFromClipboard}>
							<IClipboard class="size-3.5" aria-hidden="true" /> Paste CSV
						</button>
					</div>
				</div>
				<div class="ch-card-body">
					{#if csvPasteError}
						<p class="mb-2 text-xs text-error" role="alert">{csvPasteError}</p>
					{/if}
					<div class="ch-table-wrap">
						{@render dataTable(isBarMode ? barTable : lineTable)}
					</div>
				</div>
			</section>
		</div>
	</div>
</main>

<dialog
	class="modal"
	bind:this={exampleDialog}
	onclose={() => (examplePickerOpen = false)}
	onclick={(event) => {
		if (event.target === event.currentTarget) examplePickerOpen = false;
	}}
>
	<div
		class="modal-box max-h-[80vh] overflow-y-auto sm:max-w-md"
		aria-label="Choose an example chart"
	>
		<div class="mb-4 flex items-center justify-between gap-3">
			<div>
				<h2 class="text-base font-bold">Choose an example</h2>
				<p class="text-xs opacity-60">Each preset loads its own data and chart type.</p>
			</div>
			<button
				type="button"
				class="btn btn-square btn-ghost btn-sm"
				aria-label="Close"
				onclick={() => (examplePickerOpen = false)}
			>
				<IDismiss class="size-4" />
			</button>
		</div>
		<div class="grid gap-2">
			{#each EXAMPLES as example (example.id)}
				{const Icon = $derived(example.icon)}
				<button
					type="button"
					class="btn btn-outline justify-start gap-3"
					onclick={() => {
						example.load();
						notify('Example loaded');
						examplePickerOpen = false;
					}}
				>
					<Icon class="size-4 shrink-0" />
					<span class="truncate">{example.label}</span>
				</button>
			{/each}
		</div>
	</div>
</dialog>

{#if toast}<div class="toast toast-end"><div class="alert alert-success">{toast}</div></div>{/if}

<style>
	.ch-shell {
		margin: 0 auto;
		width: 100%;
		max-width: 90rem;
		padding: 1.5rem 1rem 4rem;
	}
	@media (min-width: 40rem) {
		.ch-shell {
			padding: 2rem 1.5rem 4rem;
		}
	}
	.ch-header {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1.25rem;
	}
	.ch-eyebrow {
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--accent);
	}
	.ch-title {
		margin-top: 0.25rem;
		font-size: 1.9rem;
		font-weight: 800;
		letter-spacing: -0.02em;
		color: var(--strong);
	}
	.ch-lead {
		margin-top: 0.4rem;
		max-width: 40rem;
		font-size: 0.9rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.ch-header-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.ch-action {
		display: inline-flex;
		min-height: 2.5rem;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--card);
		padding: 0 0.9rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--ink);
		transition:
			border-color 150ms ease,
			color 150ms ease,
			background-color 150ms ease;
	}
	.ch-action:hover:not(:disabled) {
		border-color: var(--accent);
		color: var(--accent);
	}
	.ch-action:disabled {
		opacity: 0.6;
	}
	.ch-action.is-primary {
		border-color: transparent;
		background: var(--accent);
		color: var(--accent-ink);
	}
	.ch-action.is-primary:hover:not(:disabled) {
		filter: brightness(1.08);
		color: var(--accent-ink);
	}
	.ch-action-sm {
		min-height: 2rem;
		padding: 0 0.7rem;
		font-size: 0.72rem;
	}
	.ch-config {
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.04);
	}
	@media (min-width: 80rem) {
		.ch-config {
			position: sticky;
			top: calc(var(--site-header, 4rem) + 1rem);
		}
	}
	.ch-config-head {
		border-bottom: 1px solid var(--line);
		padding: 0.8rem 1rem;
	}
	.ch-config-title {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.95rem;
		font-weight: 800;
		color: var(--strong);
	}
	.ch-config-body {
		display: grid;
		gap: 1.1rem;
		padding: 1rem;
	}
	.ch-group {
		display: grid;
		gap: 0.5rem;
	}
	.ch-group-title {
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.ch-modes {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.35rem;
	}
	.ch-mode {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		border: 1px solid var(--line);
		border-radius: 0.6rem;
		padding: 0.4rem 0.5rem;
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--muted);
		transition:
			border-color 150ms ease,
			background-color 150ms ease,
			color 150ms ease;
	}
	.ch-mode:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.ch-mode.is-on {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent);
	}
	.ch-seg {
		display: flex;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0.15rem;
	}
	.ch-seg-item {
		display: inline-flex;
		min-height: 2rem;
		flex: 1;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--muted);
	}
	.ch-seg-item.is-on {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.ch-fields {
		display: grid;
		gap: 0.5rem;
	}
	.ch-field {
		display: grid;
		gap: 0.15rem;
		font-size: 0.72rem;
		font-weight: 600;
		color: var(--muted);
	}
	.ch-field em {
		font-style: normal;
		font-weight: 400;
		opacity: 0.7;
	}
	.ch-input {
		height: 2.25rem;
		width: 100%;
		border-radius: 0.55rem;
		border: 1px solid var(--line);
		background: var(--bg-2);
		padding: 0 0.65rem;
		font-size: 0.8rem;
		font-weight: 400;
		color: var(--ink);
	}
	.ch-input:focus {
		border-color: var(--accent);
		outline: none;
	}
	.ch-switch {
		position: relative;
		display: inline-flex;
		cursor: pointer;
	}
	.ch-switch-track {
		position: relative;
		width: 2.2rem;
		height: 1.25rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--bg-2);
		transition: background-color 150ms ease;
	}
	.ch-switch-dot {
		position: absolute;
		top: 0.14rem;
		left: 0.14rem;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 999px;
		background: var(--muted);
		transition:
			transform 150ms ease,
			background-color 150ms ease;
	}
	.ch-switch-track.is-on {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.ch-switch-track.is-on .ch-switch-dot {
		transform: translateX(0.9rem);
		background: var(--accent);
	}
	.ch-switch:has(:focus-visible) .ch-switch-track {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.ch-card {
		min-width: 0;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.04);
	}
	.ch-card-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		border-bottom: 1px solid var(--line);
		padding: 0.7rem 1rem;
	}
	.ch-card-title {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		font-size: 0.85rem;
		font-weight: 800;
		color: var(--strong);
	}
	.ch-card-meta {
		border-radius: 999px;
		border: 1px solid var(--line);
		padding: 0.1rem 0.55rem;
		font-size: 0.68rem;
		font-weight: 700;
		color: var(--muted);
	}
	.ch-card-body {
		padding: 1rem;
	}
	.chart-frame {
		/* The plot draws at a readable fixed width; narrow screens pan it
		   instead of letting it widen the whole page. */
		overflow-x: auto;
		overscroll-behavior-x: contain;
	}
	.ch-table-wrap {
		overflow-x: auto;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
	}
	.ch-table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.75rem;
	}
	.ch-table th {
		background: var(--bg-2);
		padding: 0.25rem;
		text-align: left;
	}
	.ch-table td {
		border-top: 1px solid var(--line);
		padding: 0;
	}
	.ch-cell {
		width: 100%;
		min-width: 3rem;
		border: 0;
		background: transparent;
		padding: 0.35rem 0.5rem;
		font-size: 0.75rem;
		color: var(--ink);
	}
	.ch-cell:focus {
		background: var(--card);
		outline: 1px solid var(--accent);
	}
	.ch-cell.is-head {
		font-weight: 700;
	}
	.ch-icon-button {
		display: inline-grid;
		width: 1.75rem;
		height: 1.75rem;
		place-items: center;
		border-radius: 0.45rem;
		color: var(--muted);
	}
	.ch-icon-button:hover {
		background: var(--card);
		color: var(--accent);
	}
	.ch-delete {
		opacity: 0.55;
	}
	.ch-delete:hover {
		opacity: 1;
		color: var(--color-error, #e5484d);
	}
	@media (prefers-reduced-motion: reduce) {
		.ch-action,
		.ch-mode,
		.ch-switch-track,
		.ch-switch-dot {
			transition: none;
		}
	}
</style>
