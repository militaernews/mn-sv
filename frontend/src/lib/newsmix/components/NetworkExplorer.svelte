<script lang="ts">
	/** Explore the citation network as bubbles: positions and communities come
	 * precomputed from the server; this component sizes, colours, highlights,
	 * zooms and pans. */
	import { untrack } from 'svelte';
	import { fly } from 'svelte/transition';
	import IconSearch from '~icons/lucide/search';
	import IconFilter from '~icons/lucide/filter';
	import IconX from '~icons/lucide/x';
	import IconPlus from '~icons/lucide/plus';
	import IconMinus from '~icons/lucide/minus';
	import IconMaximize from '~icons/lucide/maximize-2';
	import IconMinimize from '~icons/lucide/minimize-2';
	import IconCrosshair from '~icons/lucide/crosshair';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import { fold } from '#lib/newsmix/query.js';
	import { channelLink } from '#lib/newsmix/links.js';
	import { RELIABILITY_SCORES, scoreColor, score } from '#lib/newsmix/reliability.js';
	import { bubbleRadius } from '#lib/newsmix/bubbleLayout.js';
	import {
		activeFilters,
		facets,
		filterNodes,
		NO_FILTERS,
		SUBSCRIBER_STEPS,
		type NetworkFilters
	} from '#lib/newsmix/networkFilter.js';
	import {
		communityColor,
		COMMUNITY_SLOTS,
		initials,
		linkPath,
		partners,
		pickInDirection,
		placeLabels,
		summarise,
		weightSteps,
		type Direction
	} from '#lib/newsmix/networkUi.js';
	import type { NetworkCommunity, NetworkNode, NetworkView } from '#lib/newsmix/types.js';
	import ChannelAvatar from './ChannelAvatar.svelte';
	import ChannelLink from './ChannelLink.svelte';
	import NetworkChannelPanel from './NetworkChannelPanel.svelte';
	import NetworkCommunityList from './NetworkCommunityList.svelte';

	let { view: data }: { view: NetworkView } = $props();

	const uid = $props.id();
	const locale = $derived(localeState.value);
	const nodes = $derived(data.nodes);
	const edges = $derived(data.edges);
	const bounds = $derived(data.bounds);

	type SizeBy = 'subscribers' | 'influence';
	type ColorBy = 'community' | 'region' | 'reliability';
	type Mode = 'map' | 'list';

	// Size by audience when most channels have a known one.
	const knownAudience = $derived(
		nodes.filter((node) => node.subscribers != null).length * 2 >= nodes.length
	);
	let sizeChoice = $state<SizeBy | null>(null);
	const sizeBy = $derived<SizeBy>(sizeChoice ?? (knownAudience ? 'subscribers' : 'influence'));
	let colorBy = $state<ColorBy>('community');
	let mode = $state<Mode>('map');
	let mapSection = $state<HTMLElement>();
	let fullscreen = $state(false);

	/** Fullscreen on the whole map card, so the controls stay usable. */
	async function toggleFullscreen() {
		if (!mapSection) return;
		try {
			if (document.fullscreenElement === mapSection) await document.exitFullscreen();
			else await mapSection.requestFullscreen();
		} catch {
			// Fullscreen can be refused (permissions, iOS Safari); the map still works inline.
		}
	}
	$effect(() => {
		const onChange = () => (fullscreen = document.fullscreenElement === mapSection);
		document.addEventListener('fullscreenchange', onChange);
		return () => document.removeEventListener('fullscreenchange', onChange);
	});
	let query = $state('');
	let focusId = $state<number | null>(null);
	let hoverId = $state<number | null>(null);
	let keyboardId = $state<number | null>(null);
	let tabStop = $state<number | null>(null);
	// The visible part of the layout. Server-rendered with the whole map in view.
	let camera = $state(untrack(() => ({ ...data.bounds })));
	let boxWidth = $state(0);
	let boxHeight = $state(0);
	let reducedMotion = $state(false);
	let zoomHint = $state(false);

	/** Height per width of the drawing box; the camera always has the same shape,
	 * so one layout unit is `scale` pixels both ways and nothing is letterboxed. */
	const ratio = $derived(boxWidth && boxHeight ? boxHeight / boxWidth : bounds.h / bounds.w || 1);
	/** A camera of the box's shape showing all of `rect`. */
	function fit(rect: { x: number; y: number; w: number; h: number }) {
		const w = Math.max(rect.w, rect.h / ratio);
		const h = w * ratio;
		return { x: rect.x + rect.w / 2 - w / 2, y: rect.y + rect.h / 2 - h / 2, w, h };
	}
	// New data: show everything. New box shape: keep the centre and zoom.
	let fittedTo: NetworkView['bounds'] | null = null;
	/** Whether the whole map is shown and should stay so when the box changes shape. */
	let fitted = true;
	$effect.pre(() => {
		const shape = ratio;
		const target = bounds;
		untrack(() => {
			if (fittedTo !== target || fitted) {
				fittedTo = target;
				fitted = true;
				camera = fit(target);
				return;
			}
			const cx = camera.x + camera.w / 2;
			const cy = camera.y + camera.h / 2;
			camera = {
				x: cx - camera.w / 2,
				y: cy - (camera.w * shape) / 2,
				w: camera.w,
				h: camera.w * shape
			};
		});
	});
	$effect(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reducedMotion = query.matches;
		const update = () => (reducedMotion = query.matches);
		query.addEventListener('change', update);
		return () => query.removeEventListener('change', update);
	});

	const byId = $derived(new Map(nodes.map((node) => [node.id, node])));
	const focus = $derived(focusId == null ? null : (byId.get(focusId) ?? null));
	const active = $derived(hoverId ?? keyboardId ?? focusId);

	// Filters: faceted over the loaded view, so the map filters instantly
	// without a server round trip or a new layout.
	let filters = $state<NetworkFilters>({ ...NO_FILTERS });
	let filtersOpen = $state(false);
	/** The search box is also the free-text filter. */
	const effective = $derived<NetworkFilters>({ ...filters, text: query });
	const facetList = $derived(facets(nodes));
	const filterCount = $derived(activeFilters(effective));
	const visible = $derived(filterNodes(nodes, effective));
	const visibleIds = $derived(new Set(visible.map((node) => node.id)));
	const visibleEdges = $derived(
		edges.filter(([from, to]) => visibleIds.has(from) && visibleIds.has(to))
	);
	/** Only communities that still have a visible member keep their outline. */
	const shownCommunities = $derived(
		data.communities.filter((community) => visible.some((node) => node.community === community.id))
	);
	function toggleFacet(list: string[], value: string): string[] {
		return list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value];
	}
	function resetFilters() {
		filters = { ...NO_FILTERS };
	}
	/** The set filters as removable chips, in the order they apply. */
	const activeChips = $derived([
		...filters.regions.map((value) => ({
			key: `region:${value}`,
			label: `${regionFlag(value) ?? ''} ${regionName(value, locale)}`.trim(),
			clear: () => (filters.regions = toggleFacet(filters.regions, value))
		})),
		...filters.languages.map((value) => ({
			key: `language:${value}`,
			label: value,
			clear: () => (filters.languages = toggleFacet(filters.languages, value))
		})),
		...filters.categories.map((value) => ({
			key: `category:${value}`,
			label: value,
			clear: () => (filters.categories = toggleFacet(filters.categories, value))
		})),
		...(filters.inFeeds
			? [{ key: 'feeds', label: m.nmFilterInFeeds(), clear: () => (filters.inFeeds = false) }]
			: []),
		...(filters.official
			? [{ key: 'official', label: m.nmFilterOfficial(), clear: () => (filters.official = false) }]
			: []),
		...(filters.minReliability
			? [
					{
						key: 'reliability',
						label: `${m.nmReliability()} ≥ ${filters.minReliability}`,
						clear: () => (filters.minReliability = 0)
					}
				]
			: []),
		...(filters.minSubscribers
			? [
					{
						key: 'subscribers',
						label: `≥ ${full(filters.minSubscribers, locale)} ${m.nmSubscribers()}`,
						clear: () => (filters.minSubscribers = 0)
					}
				]
			: [])
	]);

	/** Screen pixels per layout unit. */
	const scale = $derived(boxWidth ? boxWidth / camera.w : 1);
	const zoomed = $derived(camera.w < fit(bounds).w * 0.95);
	/** Wide boxes show the channel panel over the map's right side; narrow ones use a sheet. */
	const overlay = $derived(mode === 'map' && boxWidth >= 640);
	const PANEL = 336;

	// Sizes
	const maxSubscribers = $derived(Math.max(0, ...nodes.map((node) => node.subscribers ?? 0)));
	const radius = $derived.by(() => {
		const map = new Map<number, number>();
		for (const node of nodes)
			map.set(
				node.id,
				sizeBy === 'subscribers'
					? bubbleRadius(node.subscribers, maxSubscribers)
					: bubbleRadius(node.influence, 100)
			);
		return map;
	});
	const r = (node: NetworkNode) => radius.get(node.id) ?? 6;

	// Communities
	const summaries = $derived(summarise(visible, visibleEdges, data.communities));
	const shorten = (name: string, max = 22) =>
		name.length > max ? `${name.slice(0, max - 1).trimEnd()}…` : name;
	function communityLabel(id: number): string {
		if (id < 0) return m.nmNetLoose();
		const lead = byId.get(data.communities[id]?.lead ?? -1);
		return lead ? m.nmNetCommunityAround({ name: shorten(lead.name) }) : m.nmNetCommunity();
	}

	// Colours
	const regions = $derived.by(() => {
		const counts = new Map<string, number>();
		// Every country of a channel counts; the colour follows its primary (first) one.
		for (const node of nodes)
			for (const region of node.regions ?? []) counts.set(region, (counts.get(region) ?? 0) + 1);
		return [...counts.entries()].toSorted((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
	});
	/** The three biggest regions get a colour each, the rest share a neutral one. */
	const regionColor = $derived(
		new Map(regions.slice(0, 3).map(([region], index) => [region, communityColor(index)]))
	);
	function fill(node: NetworkNode): string {
		if (colorBy === 'community') return communityColor(node.community);
		if (colorBy === 'region') return regionColor.get(node.regions?.[0] ?? '') ?? 'var(--nm-other)';
		return node.reliability ? scoreColor(score(node.reliability)) : 'var(--nm-other)';
	}
	const regionLabel = (region: string | null) =>
		region ? `${regionFlag(region) ?? ''} ${regionName(region, locale)}`.trim() : m.nmNetNoRegion();

	// Links
	const maxWeight = $derived(Math.max(1, ...edges.map((edge) => edge[2])));
	const steps = $derived(weightSteps(maxWeight));
	let stepIndex = $state(0);
	const minWeight = $derived(steps[Math.min(stepIndex, steps.length - 1)]);
	const links = $derived.by(() =>
		edges
			.filter(([from, to, weight]) => weight >= minWeight && byId.has(from) && byId.has(to))
			.map(([from, to, weight]) => {
				const a = byId.get(from)!;
				const b = byId.get(to)!;
				const share = Math.sqrt(weight / maxWeight);
				return {
					key: `${from}-${to}`,
					from,
					to,
					share,
					same: a.community >= 0 && a.community === b.community ? a.community : -1,
					d: linkPath({ x: a.x, y: a.y, r: r(a) }, { x: b.x, y: b.y, r: r(b) })
				};
			})
			.filter((link) => link.d)
	);
	const visibleLinks = $derived(
		links.filter((link) => visibleIds.has(link.from) && visibleIds.has(link.to))
	);
	// A focused channel filtered away would leave its panel over an empty spot.
	$effect(() => {
		if (focusId != null && !visibleIds.has(focusId)) focusId = null;
	});
	const highlighted = $derived(
		active == null ? [] : visibleLinks.filter((link) => link.from === active || link.to === active)
	);
	const neighbours = $derived.by(() => {
		const ids = new Set<number>();
		if (active == null) return ids;
		for (const [from, to] of edges) {
			if (from === active) ids.add(to);
			if (to === active) ids.add(from);
		}
		return ids;
	});
	const focusPartners = $derived(focus ? partners(edges, focus.id) : null);

	/** Channels linking to the same channels as the focused one (Jaccard over partners). */
	const similar = $derived.by(() => {
		if (!focus) return [];
		const sets = new Map<number, Set<number>>();
		for (const [from, to] of edges) {
			if (!sets.has(from)) sets.set(from, new Set());
			if (!sets.has(to)) sets.set(to, new Set());
			sets.get(from)!.add(to);
			sets.get(to)!.add(from);
		}
		const own = sets.get(focus.id);
		if (!own?.size) return [];
		return [...sets.entries()]
			.filter(([id]) => id !== focus.id && !own.has(id))
			.map(([id, set]) => {
				let shared = 0;
				for (const partner of set) if (own.has(partner)) shared++;
				return { node: byId.get(id)!, value: shared / (own.size + set.size - shared) };
			})
			.filter((entry) => entry.node && entry.value > 0)
			.sort((a, b) => b.value - a.value)
			.slice(0, 5);
	});

	// Labels: community names first, then channel names by importance, never overlapping.
	const FONT = 12;
	// Collisions depend on how wide a label really is; measure with the page
	// font once per string instead of estimating from the character count.
	const widthCache = new Map<string, number>();
	let measure: CanvasRenderingContext2D | null | undefined;
	function textWidth(text: string, weight = 600): number {
		const key = `${weight}:${text}`;
		const cached = widthCache.get(key);
		if (cached != null) return cached;
		let width = text.length * 6.4;
		if (typeof document !== 'undefined') {
			measure ??= document.createElement('canvas').getContext('2d');
			if (measure) {
				measure.font = `${weight} ${FONT}px ${getComputedStyle(document.body).fontFamily}`;
				width = measure.measureText(text).width;
			}
		}
		widthCache.set(key, width);
		return width;
	}
	/** Screen width of a community name pill (dot, name, padding). */
	const pillWidth = (text: string) => textWidth(text, 700) + 26;
	/** Where a community's pill sits horizontally, kept inside the view. */
	function pillX(community: NetworkCommunity) {
		const half = (pillWidth(communityLabel(community.id)) / 2 + 4) / scale;
		if (camera.w <= half * 2) return community.labelX;
		return Math.min(Math.max(community.labelX, camera.x + half), camera.x + camera.w - half);
	}
	const inView = (x: number, y: number, pad = 0) =>
		x >= camera.x - pad &&
		x <= camera.x + camera.w + pad &&
		y >= camera.y - pad &&
		y <= camera.y + camera.h + pad;
	const communityLabels = $derived(
		shownCommunities.filter(
			(community) => community.size >= 3 && inView(community.labelX, community.labelY)
		)
	);
	const labelled = $derived.by(() => {
		const boxes = communityLabels.map((community) => ({
			id: -1 - community.id,
			x: (pillX(community) - camera.x) * scale,
			y: (community.labelY - camera.y) * scale,
			width: pillWidth(communityLabel(community.id)),
			height: FONT + 8
		}));
		const priority = (node: NetworkNode) =>
			node.id === active ? 1e9 : neighbours.has(node.id) ? 1e6 + r(node) : r(node);
		const candidates = nodes
			.filter(
				(node) =>
					inView(node.x, node.y) &&
					(r(node) * scale >= 15 || node.id === active || neighbours.has(node.id))
			)
			.sort((a, b) => priority(b) - priority(a) || a.id - b.id)
			.slice(0, 40);
		const kept = placeLabels([
			...boxes,
			...candidates.map((node) => ({
				id: node.id,
				x: (node.x - camera.x) * scale,
				y: (node.y + r(node) - camera.y) * scale + FONT * 0.9,
				width: textWidth(shorten(node.name, 40)),
				height: FONT + 2
			}))
		]);
		return kept;
	});

	let tableOpen = $state(false);

	// Search
	const matches = $derived.by(() => {
		const terms = fold(query).split(/\s+/).filter(Boolean);
		if (!terms.length) return [];
		return nodes
			.filter((node) => {
				const text = fold(`${node.name} ${node.username ?? ''}`);
				return terms.every((term) => text.includes(term));
			})
			.slice(0, 8);
	});
	/** The keyboard-highlighted match, clamped to the list. */
	let matchIndex = $state(0);
	const activeMatch = $derived(matches[Math.min(matchIndex, Math.max(0, matches.length - 1))]);

	/** Arrow keys walk the matches, Enter opens one, Escape clears. */
	function onSearchKey(event: KeyboardEvent) {
		if (!matches.length) return;
		if (event.key === 'ArrowDown') {
			event.preventDefault();
			matchIndex = (Math.min(matchIndex, matches.length - 1) + 1) % matches.length;
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			matchIndex = (Math.min(matchIndex, matches.length - 1) - 1 + matches.length) % matches.length;
		} else if (event.key === 'Enter') {
			event.preventDefault();
			if (activeMatch) {
				select(activeMatch, { centre: true });
				query = '';
			}
		} else if (event.key === 'Escape') {
			query = '';
		}
	}

	// Camera
	const MIN_ZOOM = 0.12;
	const MAX_OUT = 1.5;
	let animation = 0;
	$effect(() => () => cancelAnimationFrame(animation));
	function moveTo(target: { x: number; y: number; w: number; h: number }) {
		fitted = false;
		cancelAnimationFrame(animation);
		if (reducedMotion) {
			camera = target;
			return;
		}
		const start = { ...camera };
		const began = performance.now();
		const step = (now: number) => {
			const t = Math.min(1, (now - began) / 350);
			const ease = 1 - (1 - t) ** 3;
			camera = {
				x: start.x + (target.x - start.x) * ease,
				y: start.y + (target.y - start.y) * ease,
				w: start.w + (target.w - start.w) * ease,
				h: start.h + (target.h - start.h) * ease
			};
			if (t < 1) animation = requestAnimationFrame(step);
		};
		animation = requestAnimationFrame(step);
	}
	/** Zoom by `factor` (<1 = in) around the layout point (cx, cy). */
	function zoomAt(factor: number, cx: number, cy: number, animate = false) {
		const w = Math.min(fit(bounds).w * MAX_OUT, Math.max(bounds.w * MIN_ZOOM, camera.w * factor));
		const k = w / camera.w;
		const target = {
			x: cx - (cx - camera.x) * k,
			y: cy - (cy - camera.y) * k,
			w,
			h: camera.h * k
		};
		if (animate) moveTo(target);
		else {
			cancelAnimationFrame(animation);
			fitted = false;
			camera = target;
		}
	}
	const zoomCentre = (factor: number) =>
		zoomAt(factor, camera.x + camera.w / 2, camera.y + camera.h / 2, true);
	function reset() {
		moveTo(fit(bounds));
		fitted = true;
	}
	/** Pixels on the right covered by the channel panel. */
	const covered = () => (overlay && focusId != null ? PANEL + 24 : 0);
	/** Centre on `node` in the uncovered part of the map, zooming in a little
	 * if the whole map is shown. */
	function centreOn(node: NetworkNode, zoomIn = true) {
		const w = zoomIn ? Math.min(camera.w, bounds.w * 0.5) : camera.w;
		const h = w * ratio;
		const shift = covered() / 2 / (boxWidth / w || 1);
		moveTo({ x: node.x - w / 2 + shift, y: node.y - h / 2, w, h });
	}
	function ensureVisible(node: NetworkNode) {
		const pad = r(node) + 20 / scale;
		if (
			node.x - pad < camera.x ||
			node.x + pad > camera.x + camera.w - covered() / scale ||
			node.y - pad < camera.y ||
			node.y + pad > camera.y + camera.h
		)
			centreOn(node, false);
	}
	function showCommunity(id: number) {
		mode = 'map';
		const members = nodes.filter((node) => node.community === id);
		if (!members.length) return;
		const minX = Math.min(...members.map((node) => node.x - r(node))) - 30;
		const maxX = Math.max(...members.map((node) => node.x + r(node))) + 30;
		const minY = Math.min(...members.map((node) => node.y - r(node))) - 50;
		const maxY = Math.max(...members.map((node) => node.y + r(node))) + 30;
		const view = fit({ x: minX, y: minY, w: maxX - minX, h: maxY - minY });
		const w = Math.max(view.w, bounds.w * MIN_ZOOM);
		moveTo(
			fit({
				x: view.x + view.w / 2 - w / 2,
				y: view.y + view.h / 2 - (w * ratio) / 2,
				w,
				h: w * ratio
			})
		);
	}

	function select(node: NetworkNode | null, { centre = false } = {}) {
		focusId = node?.id ?? null;
		if (node) tabStop = node.id;
		query = '';
		if (node && centre) {
			mode = 'map';
			centreOn(node);
		} else if (node && mode === 'map') ensureVisible(node);
	}
	const toggle = (node: NetworkNode) => select(focusId === node.id ? null : node);

	// Pointer input: mouse drag pans; on touch one finger pans once zoomed in
	// (at full view it scrolls the page) and two fingers pinch.
	let svg = $state<SVGSVGElement>();
	const pointers = new Map<number, { x: number; y: number }>();
	let dragged = false;
	let travelled = 0;
	function toLayout(clientX: number, clientY: number) {
		const matrix = svg?.getScreenCTM();
		if (!matrix) return { x: camera.x, y: camera.y };
		const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
		return { x: point.x, y: point.y };
	}
	function onPointerDown(event: PointerEvent) {
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (event.pointerType !== 'mouse' && !zoomed && pointers.size === 0) {
			// Might be a page scroll; only track it to allow a second finger.
			pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
			travelled = 0;
			dragged = false;
			return;
		}
		pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
		if (pointers.size === 1) {
			travelled = 0;
			dragged = false;
		}
	}
	function onPointerMove(event: PointerEvent) {
		const previous = pointers.get(event.pointerId);
		if (!previous || !svg) return;
		if (pointers.size === 1) {
			if (event.pointerType !== 'mouse' && !zoomed) return;
			const dx = event.clientX - previous.x;
			const dy = event.clientY - previous.y;
			travelled += Math.abs(dx) + Math.abs(dy);
			pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
			if (travelled < 4) return;
			if (!dragged) {
				dragged = true;
				svg.setPointerCapture(event.pointerId);
			}
			cancelAnimationFrame(animation);
			fitted = false;
			camera = { ...camera, x: camera.x - dx / scale, y: camera.y - dy / scale };
			return;
		}
		if (pointers.size === 2) {
			const [a, b] = [...pointers.values()];
			const before = {
				x: (a.x + b.x) / 2,
				y: (a.y + b.y) / 2,
				d: Math.hypot(a.x - b.x, a.y - b.y)
			};
			pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
			const [c, e] = [...pointers.values()];
			const after = { x: (c.x + e.x) / 2, y: (c.y + e.y) / 2, d: Math.hypot(c.x - e.x, c.y - e.y) };
			dragged = true;
			event.preventDefault();
			cancelAnimationFrame(animation);
			camera = {
				...camera,
				x: camera.x - (after.x - before.x) / scale,
				y: camera.y - (after.y - before.y) / scale
			};
			if (before.d > 0 && after.d > 0) {
				const point = toLayout(after.x, after.y);
				zoomAt(before.d / after.d, point.x, point.y);
			}
		}
	}
	function onPointerUp(event: PointerEvent) {
		pointers.delete(event.pointerId);
		if (svg?.hasPointerCapture(event.pointerId)) svg.releasePointerCapture(event.pointerId);
	}
	/** A drag must not end in a click on whatever is under the pointer. */
	function onClickCapture(event: MouseEvent) {
		if (!dragged) return;
		dragged = false;
		event.stopPropagation();
		event.preventDefault();
	}
	let hintTimer: ReturnType<typeof setTimeout> | undefined;
	function wheel(node: SVGSVGElement) {
		const handler = (event: WheelEvent) => {
			if (!event.ctrlKey && !event.metaKey) {
				zoomHint = true;
				clearTimeout(hintTimer);
				hintTimer = setTimeout(() => (zoomHint = false), 1500);
				return;
			}
			event.preventDefault();
			zoomHint = false;
			const point = toLayout(event.clientX, event.clientY);
			zoomAt(Math.exp(Math.max(-1, Math.min(1, event.deltaY / 100)) * 0.25), point.x, point.y);
		};
		node.addEventListener('wheel', handler, { passive: false });
		return () => {
			node.removeEventListener('wheel', handler);
			clearTimeout(hintTimer);
		};
	}

	// Keyboard: one tab stop for the bubbles; arrow keys move by position.
	const firstStop = $derived(
		nodes.toSorted((a, b) => b.influence - a.influence || a.id - b.id)[0]?.id ?? null
	);
	const stop = $derived(tabStop != null && byId.has(tabStop) ? tabStop : firstStop);
	const DIRECTIONS: Record<string, Direction> = {
		ArrowUp: 'up',
		ArrowDown: 'down',
		ArrowLeft: 'left',
		ArrowRight: 'right'
	};
	function onBubbleKey(event: KeyboardEvent, node: NetworkNode) {
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			toggle(node);
			return;
		}
		if (event.key === 'Escape' && focusId != null) {
			event.preventDefault();
			focusId = null;
			return;
		}
		const direction = DIRECTIONS[event.key];
		if (!direction || !svg) return;
		const discs = [...svg.querySelectorAll<SVGCircleElement>('circle[data-disc]')];
		const own = discs.find((disc) => Number(disc.dataset.disc) === node.id);
		if (!own) return;
		const next = pickInDirection(
			own.getBoundingClientRect(),
			discs
				.filter((disc) => disc !== own && disc.checkVisibility())
				.map((disc) => ({ item: Number(disc.dataset.disc), rect: disc.getBoundingClientRect() })),
			direction
		);
		if (next == null) return;
		event.preventDefault();
		tabStop = next;
		svg.querySelector<SVGGElement>(`[data-node="${next}"]`)?.focus({ preventScroll: true });
		const target = byId.get(next);
		if (target) ensureVisible(target);
	}

	function onWindowKey(event: KeyboardEvent) {
		if (event.key === 'Escape' && focusId != null && !event.defaultPrevented) focusId = null;
	}

	// Stats
	const outside = $derived(nodes.filter((node) => !node.inFeeds).length);
	const topCited = $derived(nodes.toSorted((a, b) => b.cited - a.cited || a.id - b.id).slice(0, 3));
	const rankings = $derived([
		{
			key: 'influence' as const,
			label: m.nmNetInfluence(),
			list: nodes.toSorted((a, b) => b.influence - a.influence).slice(0, 5)
		},
		{
			key: 'citing' as const,
			label: m.nmMetricCiting(),
			list: nodes.toSorted((a, b) => b.citing - a.citing).slice(0, 5)
		}
	]);
	const sizeLabel = $derived(sizeBy === 'subscribers' ? m.nmSubscribers() : m.nmNetInfluence());
	const metricValue = (node: NetworkNode) =>
		sizeBy === 'subscribers' ? node.subscribers : node.influence;
	const ariaLabel = (node: NetworkNode) => {
		const value = metricValue(node);
		return [
			node.name,
			communityLabel(node.community),
			value == null ? null : `${sizeLabel} ${full(value, locale)}`,
			node.inFeeds ? null : m.nmNetNotInFeeds()
		]
			.filter(Boolean)
			.join(', ');
	};
	const linkOf = (node: NetworkNode) => channelLink(node.id, node.username);
	const focusCommunity = $derived(
		focus
			? { label: communityLabel(focus.community), color: communityColor(focus.community) }
			: null
	);
</script>

<svelte:window onkeydown={onWindowKey} />

<!-- Names in the lists open the channel; the crosshair shows it on the map instead. -->
{#snippet locate(node: NetworkNode)}
	<button
		type="button"
		class="btn btn-square btn-ghost btn-xs pointer-coarse:btn-sm shrink-0"
		aria-label="{m.nmNetShowOnMap()}: {node.name}"
		title={m.nmNetShowOnMap()}
		onclick={() => select(node, { centre: true })}
	>
		<IconCrosshair class="size-3.5" aria-hidden="true" />
	</button>
{/snippet}

<div class="network">
	<!-- Stats -->
	<dl class="mb-3 grid grid-cols-2 gap-2 sm:mb-4 sm:grid-cols-4">
		<div class="n-card p-2.5">
			<dt class="n-stat-label">{m.nmNetStatChannels()}</dt>
			<dd class="n-stat-value">{full(nodes.length, locale)}</dd>
			{#if outside}
				<dd class="n-stat-hint">{m.nmNetStatOutside({ count: full(outside, locale) })}</dd>
			{/if}
		</div>
		<div class="n-card p-2.5">
			<dt class="n-stat-label">{m.nmNetStatLinks()}</dt>
			<dd class="n-stat-value">{full(edges.length, locale)}</dd>
			<dd class="n-stat-hint">
				{m.nmNetForwardsMentions({
					forwards: full(data.totals.forwards, locale),
					mentions: full(data.totals.mentions, locale)
				})}
			</dd>
		</div>
		<div class="n-card p-2.5">
			<dt class="n-stat-label">{m.nmNetStatCommunities()}</dt>
			<dd class="n-stat-value">{full(data.communities.length, locale)}</dd>
			<dd class="n-stat-hint">{m.nmNetStatCommunitiesHint()}</dd>
		</div>
		<div class="n-card col-span-2 p-2.5 sm:col-span-1">
			<dt class="n-stat-label">{m.nmNetStatTopCited()}</dt>
			<dd>
				<ol class="mt-1.5 space-y-1">
					{#each topCited as node (node.id)}
						<li class="flex items-center gap-1.5 rounded-md px-1 text-sm hover:bg-base-200">
							<ChannelLink
								link={linkOf(node)}
								class="flex min-w-0 flex-1 items-center gap-1.5 hover:underline"
							>
								<ChannelAvatar
									username={node.username}
									name={node.name}
									avatarUrl={node.avatar}
									size="xs"
								/>
								<span class="min-w-0 flex-1 truncate">{node.name}</span>
							</ChannelLink>
							<span class="text-xs text-base-content/60 tabular-nums"
								>{full(node.cited, locale)}</span
							>
							{@render locate(node)}
						</li>
					{/each}
				</ol>
			</dd>
		</div>
	</dl>

	<section
		bind:this={mapSection}
		class="n-card min-w-0 overflow-hidden"
		aria-label={m.nmNetworkTitle()}
	>
		<!-- Controls -->
		<div class="flex flex-wrap items-center gap-2 border-b border-base-300/40 p-3">
			<div class="relative min-w-0 flex-1 basis-40">
				<label class="input w-full input-sm">
					<IconSearch class="size-4 opacity-60" aria-hidden="true" />
					<input
						type="search"
						bind:value={query}
						placeholder={m.nmNetSearch()}
						aria-label={m.nmNetSearch()}
						autocomplete="off"
						role="combobox"
						aria-expanded={matches.length > 0}
						aria-controls="nm-network-matches"
						aria-autocomplete="list"
						aria-activedescendant={activeMatch ? `nm-match-${activeMatch.id}` : undefined}
						oninput={() => (matchIndex = 0)}
						onkeydown={onSearchKey}
					/>
				</label>
				{#if matches.length}
					<ul
						id="nm-network-matches"
						role="listbox"
						aria-label={m.nmNetSearch()}
						class="menu absolute inset-x-0 top-full z-10 mt-1 rounded-box border border-base-300 bg-base-100 p-1 shadow-lg"
					>
						{#each matches as node, index (node.id)}
							<li role="presentation">
								<button
									id="nm-match-{node.id}"
									type="button"
									role="option"
									aria-selected={index === Math.min(matchIndex, matches.length - 1)}
									class:bg-base-200={index === Math.min(matchIndex, matches.length - 1)}
									onmousedown={(event) => event.preventDefault()}
									onclick={() => {
										select(node, { centre: true });
										query = '';
									}}
								>
									<span class="min-w-0 flex-1 truncate">{node.name}</span>
									{#if node.username}<span class="min-w-0 truncate text-xs opacity-60"
											>@{node.username}</span
										>{/if}
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
			<div class="join" role="group" aria-label={m.nmNetViewAs()}>
				<button
					type="button"
					class="btn btn-sm join-item {mode === 'map' ? 'btn-active' : ''}"
					aria-pressed={mode === 'map'}
					onclick={() => (mode = 'map')}>{m.nmNetMap()}</button
				>
				<button
					type="button"
					class="btn btn-sm join-item {mode === 'list' ? 'btn-active' : ''}"
					aria-pressed={mode === 'list'}
					onclick={() => (mode = 'list')}>{m.nmNetCommunities()}</button
				>
			</div>
			{#if mode === 'map'}
				<button
					type="button"
					class="btn btn-square btn-ghost btn-sm"
					aria-pressed={fullscreen}
					aria-label={m.nmNetFullscreen()}
					title={m.nmNetFullscreen()}
					onclick={toggleFullscreen}
				>
					{#if fullscreen}
						<IconMinimize class="size-4" aria-hidden="true" />
					{:else}
						<IconMaximize class="size-4" aria-hidden="true" />
					{/if}
				</button>
			{/if}
			{#if mode === 'map'}
				<div class="flex w-full flex-wrap items-center gap-2">
					<select
						class="select w-auto select-sm"
						value={sizeBy}
						onchange={(event) => (sizeChoice = event.currentTarget.value as SizeBy)}
						aria-label={m.nmNetSize()}
					>
						<option value="subscribers">{m.nmNetSize()}: {m.nmSubscribers()}</option>
						<option value="influence">{m.nmNetSize()}: {m.nmNetInfluence()}</option>
					</select>
					<select class="select w-auto select-sm" bind:value={colorBy} aria-label={m.nmNetColor()}>
						<option value="community">{m.nmNetColor()}: {m.nmNetCommunity()}</option>
						<option value="region">{m.nmNetColor()}: {m.nmNetRegion()}</option>
						<option value="reliability">{m.nmNetColor()}: {m.nmReliability()}</option>
					</select>
					{#if steps.length > 1}
						<label class="flex min-w-0 flex-1 basis-56 items-center gap-2 text-xs">
							<span class="shrink-0">{m.nmNetMinWeight()}</span>
							<input
								type="range"
								class="range min-w-0 flex-1 range-xs"
								min="0"
								max={steps.length - 1}
								step="1"
								bind:value={stepIndex}
								aria-valuetext={m.nmNetMinWeightValue({ count: full(minWeight, locale) })}
							/>
							<span class="w-8 shrink-0 text-right tabular-nums">≥{full(minWeight, locale)}</span>
						</label>
					{/if}
				</div>
			{/if}

			<!-- Filters: every facet is a toggle, the map narrows as you go. -->
			<div class="flex w-full flex-wrap items-center gap-2 border-t border-base-300/40 pt-2">
				<button
					type="button"
					class="btn btn-sm gap-1.5"
					aria-expanded={filtersOpen}
					aria-controls="nm-network-filters"
					onclick={() => (filtersOpen = !filtersOpen)}
				>
					<IconFilter class="size-4" aria-hidden="true" />
					{m.nmFilterTitle()}
					{#if filterCount}
						<span class="badge badge-primary badge-sm">{filterCount}</span>
					{/if}
				</button>
				<span class="text-xs text-base-content/60" aria-live="polite">
					{m.nmFilterShowing({
						shown: full(visible.length, locale),
						total: full(nodes.length, locale)
					})}
				</span>
				{#if filterCount}
					<button type="button" class="btn btn-ghost btn-xs" onclick={resetFilters}>
						{m.nmFilterReset()}
					</button>
				{/if}
				{#if !filtersOpen}
					{#each activeChips as chip (chip.key)}
						<button
							type="button"
							class="chip"
							aria-pressed="true"
							aria-label={m.nmFilterRemove({ name: chip.label })}
							onclick={chip.clear}
						>
							{chip.label}
							<IconX class="size-3" aria-hidden="true" />
						</button>
					{/each}
				{/if}
			</div>

			{#if filtersOpen}
				<div
					id="nm-network-filters"
					class="grid w-full gap-2.5 rounded-box border border-base-300/60 bg-base-200/30 p-3"
				>
					{#if facetList.regions.length}
						<div class="filter-row">
							<span class="filter-label">{m.nmNetRegion()}</span>
							<div class="flex flex-wrap gap-1">
								{#each facetList.regions as facet (facet.value)}
									<button
										type="button"
										class="chip"
										aria-pressed={filters.regions.includes(facet.value)}
										onclick={() => (filters.regions = toggleFacet(filters.regions, facet.value))}
									>
										<span aria-hidden="true">{regionFlag(facet.value) ?? '🌐'}</span>
										{regionName(facet.value, locale)}
										<span class="chip-count">{facet.count}</span>
									</button>
								{/each}
							</div>
						</div>
					{/if}
					{#if facetList.languages.length}
						<div class="filter-row">
							<span class="filter-label">{m.nmFilterLanguage()}</span>
							<div class="flex flex-wrap gap-1">
								{#each facetList.languages as facet (facet.value)}
									<button
										type="button"
										class="chip"
										aria-pressed={filters.languages.includes(facet.value)}
										onclick={() =>
											(filters.languages = toggleFacet(filters.languages, facet.value))}
									>
										{facet.value}
										<span class="chip-count">{facet.count}</span>
									</button>
								{/each}
							</div>
						</div>
					{/if}
					{#if facetList.categories.length}
						<div class="filter-row">
							<span class="filter-label">{m.nmCategory()}</span>
							<div class="flex flex-wrap gap-1">
								{#each facetList.categories as facet (facet.value)}
									<button
										type="button"
										class="chip"
										aria-pressed={filters.categories.includes(facet.value)}
										onclick={() =>
											(filters.categories = toggleFacet(filters.categories, facet.value))}
									>
										{facet.value}
										<span class="chip-count">{facet.count}</span>
									</button>
								{/each}
							</div>
						</div>
					{/if}
					<div class="filter-row">
						<span class="filter-label">{m.nmFilterMore()}</span>
						<div class="flex flex-wrap items-center gap-1">
							<button
								type="button"
								class="chip"
								aria-pressed={filters.inFeeds}
								onclick={() => (filters.inFeeds = !filters.inFeeds)}
							>
								{m.nmFilterInFeeds()}
							</button>
							<button
								type="button"
								class="chip"
								aria-pressed={filters.official}
								onclick={() => (filters.official = !filters.official)}
							>
								{m.nmFilterOfficial()}
							</button>
							<span class="mx-1 inline-flex items-center gap-1">
								<span class="text-xs text-base-content/60">{m.nmReliability()}</span>
								<span class="join">
									{#each RELIABILITY_SCORES as value (value)}
										<button
											type="button"
											class="btn join-item btn-xs"
											class:btn-active={filters.minReliability === value}
											aria-pressed={filters.minReliability === value}
											aria-label="{m.nmReliability()} ≥ {value}"
											onclick={() =>
												(filters.minReliability = filters.minReliability === value ? 0 : value)}
										>
											{value}
										</button>
									{/each}
								</span>
							</span>
							<label class="ml-1 inline-flex items-center gap-1 text-xs text-base-content/60">
								{m.nmSubscribers()}
								<select
									class="select w-auto select-xs"
									bind:value={filters.minSubscribers}
									aria-label={m.nmSubscribers()}
								>
									{#each SUBSCRIBER_STEPS as step (step)}
										<option value={step}
											>{step === 0 ? m.nmFilterAny() : `≥ ${full(step, locale)}`}</option
										>
									{/each}
								</select>
							</label>
						</div>
					</div>
				</div>
			{/if}
		</div>

		{#if mode === 'map'}
			<div class="map relative w-full" bind:clientWidth={boxWidth} bind:clientHeight={boxHeight}>
				<svg
					bind:this={svg}
					viewBox="{camera.x} {camera.y} {camera.w} {camera.h}"
					class="absolute inset-0 block size-full cursor-grab select-none"
					style:touch-action={zoomed ? 'none' : 'pan-x pan-y'}
					aria-label={m.nmNetworkTitle()}
					role="group"
					{@attach wheel}
					onpointerdown={onPointerDown}
					onpointermove={onPointerMove}
					onpointerup={onPointerUp}
					onpointercancel={onPointerUp}
					onclickcapture={onClickCapture}
				>
					<defs>
						<clipPath id="{uid}-clip" clipPathUnits="objectBoundingBox">
							<circle cx="0.5" cy="0.5" r="0.5" />
						</clipPath>
						{#each ['in', 'out', 'link'] as kind (kind)}
							<marker
								id="{uid}-{kind}"
								viewBox="0 0 10 10"
								refX="10"
								refY="5"
								markerUnits="userSpaceOnUse"
								markerWidth={(kind === 'link' ? 6 : 8) / scale}
								markerHeight={(kind === 'link' ? 6 : 8) / scale}
								orient="auto"
							>
								<path
									d="M0 0L10 5L0 10z"
									fill={kind === 'link' ? 'var(--nm-link)' : `var(--nm-${kind})`}
								/>
							</marker>
						{/each}
					</defs>
					<!-- svelte-ignore a11y_click_events_have_key_events (Escape clears the selection) -->
					<rect
						x={camera.x - camera.w}
						y={camera.y - camera.h}
						width={camera.w * 3}
						height={camera.h * 3}
						fill="transparent"
						onclick={() => (focusId = null)}
						role="presentation"
					/>

					<!-- Community outlines -->
					<g class="blobs">
						{#each shownCommunities as community (community.id)}
							{const color = $derived(
								colorBy === 'community' ? communityColor(community.id) : 'var(--nm-other)'
							)}
							{const dim = $derived(active != null && byId.get(active)?.community !== community.id)}
							<path
								d={community.path}
								fill={color}
								fill-opacity={dim ? 0.03 : 0.1}
								stroke={color}
								stroke-opacity={dim ? 0.12 : 0.45}
								stroke-width={1.2 / scale}
							/>
						{/each}
					</g>

					<!-- Links: faded at rest -->
					<g fill="none" stroke-linecap="round" class="links" class:quiet={active != null}>
						{#each visibleLinks as link (link.key)}
							<path
								d={link.d}
								stroke={link.same >= 0 && colorBy === 'community'
									? communityColor(link.same)
									: 'var(--nm-link)'}
								stroke-width={0.6 + link.share * 3}
								opacity={0.1 + link.share * 0.35}
								marker-end="url(#{uid}-link)"
							/>
						{/each}
					</g>
					<!-- Links of the active channel, with direction -->
					<g fill="none" stroke-linecap="round">
						{#each highlighted as link (link.key)}
							{const kind = $derived(link.to === active ? 'in' : 'out')}
							<path
								d={link.d}
								stroke="var(--nm-{kind})"
								stroke-width={Math.max(1.2 / scale, 1 + link.share * 4)}
								opacity="0.9"
								marker-end="url(#{uid}-{kind})"
							/>
						{/each}
					</g>

					<!-- Bubbles -->
					<g role="listbox" aria-label={m.nmNetGraphLabel()}>
						{#each visible as node (node.id)}
							{const radiusUnits = $derived(r(node))}
							{const screen = $derived(radiusUnits * scale)}
							{const color = $derived(fill(node))}
							{const dim = $derived(
								active != null && node.id !== active && !neighbours.has(node.id)
							)}
							{const avatar = $derived(node.avatar && screen >= 12)}
							<g
								class="bubble"
								class:untracked={!node.tracked}
								transform="translate({node.x} {node.y})"
								data-node={node.id}
								role="option"
								aria-selected={node.id === focusId}
								aria-label={ariaLabel(node)}
								tabindex={node.id === stop ? 0 : -1}
								opacity={dim ? 0.18 : 1}
								onclick={() => toggle(node)}
								onkeydown={(event) => onBubbleKey(event, node)}
								onfocus={() => {
									keyboardId = node.id;
									tabStop = node.id;
								}}
								onblur={() => (keyboardId = null)}
								onpointerenter={(event) => {
									if (event.pointerType === 'mouse') hoverId = node.id;
								}}
								onpointerleave={() => (hoverId = null)}
							>
								<circle
									class="hit"
									r={Math.max(radiusUnits, Math.min(11, screen + 4) / scale)}
									fill="transparent"
								/>
								<circle
									class="disc"
									data-disc={node.id}
									r={radiusUnits}
									fill={color}
									fill-opacity={node.inFeeds ? 1 : 0.4}
									stroke={node.inFeeds ? 'var(--card)' : color}
									stroke-width={(node.inFeeds ? 1.5 : 1.8) / Math.max(scale, 0.5)}
									stroke-dasharray={node.inFeeds
										? undefined
										: node.tracked
											? `${3 / scale} ${2 / scale}`
											: `${1 / scale} ${2.5 / scale}`}
								/>
								{#if avatar}
									<image
										href={node.avatar}
										x={-radiusUnits + 1.5 / scale}
										y={-radiusUnits + 1.5 / scale}
										width={(radiusUnits - 1.5 / scale) * 2}
										height={(radiusUnits - 1.5 / scale) * 2}
										clip-path="url(#{uid}-clip)"
										preserveAspectRatio="xMidYMid slice"
										opacity={node.inFeeds ? 1 : 0.55}
										pointer-events="none"
									/>
								{:else if screen >= 9}
									<text
										class="initials"
										text-anchor="middle"
										dominant-baseline="central"
										font-size={radiusUnits * (initials(node.name).length > 1 ? 0.72 : 0.9)}
										pointer-events="none">{initials(node.name)}</text
									>
								{/if}
								{#if node.id === focusId}
									<circle
										r={radiusUnits + 3 / scale}
										fill="none"
										stroke="var(--ink)"
										stroke-width={2.5 / scale}
									/>
								{/if}
								<circle
									class="focus-ring"
									r={radiusUnits + 5 / scale}
									fill="none"
									stroke="var(--accent)"
									stroke-width={2.5 / scale}
								/>
								<title>{ariaLabel(node)}</title>
							</g>
						{/each}
					</g>

					<!-- Labels -->
					<g class="pointer-events-none" font-size={FONT / scale}>
						{#each communityLabels as community (community.id)}
							{#if labelled.has(-1 - community.id)}
								{const text = $derived(communityLabel(community.id))}
								{const width = $derived(pillWidth(text) / scale)}
								<g
									transform="translate({pillX(community)} {community.labelY})"
									opacity={active != null && byId.get(active)?.community !== community.id ? 0.3 : 1}
								>
									<rect
										x={-width / 2}
										y={-(FONT + 8) / 2 / scale}
										{width}
										height={(FONT + 8) / scale}
										rx={(FONT + 8) / 2 / scale}
										class="pill"
										stroke-width={1 / scale}
									/>
									<circle
										cx={-width / 2 + 10 / scale}
										r={4 / scale}
										fill={colorBy === 'community'
											? communityColor(community.id)
											: 'var(--nm-other)'}
									/>
									<text
										class="community-label"
										x={6 / scale}
										text-anchor="middle"
										dominant-baseline="central"
										font-weight="700">{text}</text
									>
								</g>
							{/if}
						{/each}
						{#each visible as node (node.id)}
							{#if labelled.has(node.id)}
								<text
									class="label"
									x={node.x}
									y={node.y + r(node) + (FONT * 1.1) / scale}
									text-anchor="middle"
									font-weight={node.id === active ? 800 : 600}
									opacity={active != null && node.id !== active && !neighbours.has(node.id)
										? 0.3
										: 1}>{shorten(node.name, 40)}</text
								>
							{/if}
						{/each}
					</g>
				</svg>

				{#if zoomHint}
					<p
						class="pointer-events-none absolute inset-x-0 top-3 mx-auto w-fit rounded-full bg-base-content/80 px-3 py-1 text-xs text-base-100"
						role="status"
					>
						{m.nmNetZoomHint()}
					</p>
				{/if}
				{#if overlay && focus && focusPartners}
					<section
						class="panel absolute top-2 right-2 bottom-2 overflow-y-auto rounded-box border border-base-300/70 bg-base-100 p-4 shadow-xl"
						style:width="{PANEL}px"
						aria-label={focus.name}
						transition:fly={{ x: 40, duration: reducedMotion ? 0 : 200 }}
					>
						<NetworkChannelPanel
							node={focus}
							{byId}
							incoming={focusPartners.incoming}
							outgoing={focusPartners.outgoing}
							{similar}
							community={focusCommunity}
							onselect={(node) => select(node, { centre: true })}
							onclose={() => (focusId = null)}
						/>
					</section>
				{/if}
				<div class="absolute bottom-2 left-2 flex flex-col gap-1">
					<button
						type="button"
						class="btn btn-square btn-sm pointer-coarse:btn-md"
						onclick={() => zoomCentre(1 / 1.5)}
						aria-label={m.nmNetZoomIn()}
					>
						<IconPlus class="size-4" aria-hidden="true" />
					</button>
					<button
						type="button"
						class="btn btn-square btn-sm pointer-coarse:btn-md"
						onclick={() => zoomCentre(1.5)}
						aria-label={m.nmNetZoomOut()}
					>
						<IconMinus class="size-4" aria-hidden="true" />
					</button>
					<button
						type="button"
						class="btn btn-square btn-sm pointer-coarse:btn-md"
						onclick={reset}
						aria-label={m.nmNetReset()}
					>
						<IconMaximize class="size-4" aria-hidden="true" />
					</button>
				</div>
			</div>

			<!-- Legend -->
			<div
				class="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-base-300/40 px-3 py-2 text-xs"
			>
				{#if colorBy === 'community'}
					{#each data.communities.slice(0, COMMUNITY_SLOTS) as community (community.id)}
						<button
							type="button"
							class="flex items-center gap-1.5 rounded hover:underline"
							onclick={() => showCommunity(community.id)}
							title={m.nmNetShowOnMap()}
						>
							<span
								class="size-2.5 rounded-full"
								style:background={communityColor(community.id)}
								aria-hidden="true"
							></span>
							{communityLabel(community.id)}
						</button>
					{/each}
					{#if data.communities.length > COMMUNITY_SLOTS || nodes.some((node) => node.community < 0)}
						<span class="flex items-center gap-1.5">
							<span class="size-2.5 rounded-full" style:background="var(--nm-other)"></span>
							{m.nmNetOtherCommunities()}
						</span>
					{/if}
				{:else if colorBy === 'region'}
					{#each regions.slice(0, 3) as [region] (region)}
						<span class="flex items-center gap-1.5">
							<span class="size-2.5 rounded-full" style:background={regionColor.get(region)}></span>
							{regionLabel(region)}
						</span>
					{/each}
					<span class="flex items-center gap-1.5">
						<span class="size-2.5 rounded-full" style:background="var(--nm-other)"></span>
						{m.nmNetOther()}
					</span>
				{:else}
					{#each RELIABILITY_SCORES as value (value)}
						<span class="flex items-center gap-1.5">
							<span class="size-2.5 rounded-full" style:background={scoreColor(value)}></span>
							{value}
						</span>
					{/each}
					<span class="flex items-center gap-1.5">
						<span class="size-2.5 rounded-full" style:background="var(--nm-other)"></span>
						{m.nmReliabilityUnrated()}
					</span>
				{/if}
			</div>
			<div
				class="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 pb-2 text-xs text-base-content/70"
			>
				<span>{m.nmNetBubbleSize({ metric: sizeLabel })}</span>
				{#if outside}
					<span class="flex items-center gap-1.5">
						<span
							class="size-2.5 rounded-full border border-dashed border-base-content/60"
							aria-hidden="true"
						></span>
						{m.nmNetNotInFeeds()}
					</span>
				{/if}
				<span class="flex items-center gap-1.5">
					<span class="h-0.5 w-4 bg-[var(--nm-in)]" aria-hidden="true"></span>{m.nmNetLinkIn()}
				</span>
				<span class="flex items-center gap-1.5">
					<span class="h-0.5 w-4 bg-[var(--nm-out)]" aria-hidden="true"></span>{m.nmNetLinkOut()}
				</span>
				<span class="touch-hint">{m.nmNetTouchHint()}</span>
			</div>
		{:else}
			<div class="p-3">
				<NetworkCommunityList
					{summaries}
					label={communityLabel}
					color={communityColor}
					selected={focusId}
					onshow={showCommunity}
				/>
			</div>
		{/if}
	</section>

	<p class="sr-only" role="status">{focus ? focus.name : ''}</p>

	<div class="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-3">
		<section class="n-card p-4 sm:col-span-2 lg:col-span-3">
			<p class="text-sm text-base-content/70">{m.nmNetHint()}</p>
		</section>
		{#each rankings as ranking (ranking.key)}
			<section class="n-card p-4">
				<h2 class="text-sm font-bold text-[var(--strong)]">{ranking.label}</h2>
				<ol class="mt-2 space-y-0.5 text-sm">
					{#each ranking.list as node, index (node.id)}
						<li class="flex items-center gap-2 rounded px-1 hover:bg-base-200">
							<span class="w-4 text-xs opacity-50">{index + 1}</span>
							<ChannelLink
								link={linkOf(node)}
								class="min-w-0 flex-1 truncate py-0.5 hover:underline pointer-coarse:py-2"
								>{node.name}</ChannelLink
							>
							<span class="text-xs tabular-nums opacity-60">{full(node[ranking.key], locale)}</span>
							{@render locate(node)}
						</li>
					{/each}
				</ol>
			</section>
		{/each}
	</div>

	<!-- Bottom sheet on phones; a floating card on wider screens without room on the map -->
	{#if focus && focusPartners && !overlay}
		<div
			class="sheet fixed inset-x-0 bottom-0 z-40 max-h-[62dvh] overflow-y-auto rounded-t-2xl border-t border-base-300 bg-base-100 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:inset-x-auto sm:right-4 sm:bottom-4 sm:max-h-[min(80dvh,40rem)] sm:w-[21rem] sm:rounded-2xl sm:border"
			role="region"
			aria-label={focus.name}
			transition:fly={{ y: 320, duration: reducedMotion ? 0 : 220 }}
		>
			<div
				class="mx-auto -mt-1 mb-3 h-1 w-10 rounded-full bg-base-300 sm:hidden"
				aria-hidden="true"
			></div>
			<NetworkChannelPanel
				node={focus}
				{byId}
				incoming={focusPartners.incoming}
				outgoing={focusPartners.outgoing}
				{similar}
				community={focusCommunity}
				onselect={(node) => select(node, { centre: true })}
				onclose={() => (focusId = null)}
			/>
		</div>
	{/if}

	<details class="n-card mt-4 p-4" bind:open={tableOpen}>
		<summary class="cursor-pointer text-sm font-semibold">{m.nmNetTable()}</summary>
		<!-- Every node gets a row, so the table is only built once it is opened. -->
		{#if tableOpen}
			<div class="mt-3 overflow-x-auto">
				<table class="table table-xs">
					<thead>
						<tr>
							<th>{m.statsChannel()}</th>
							<th>{m.nmNetCommunity()}</th>
							<th>{m.nmNetRegion()}</th>
							<th class="text-right">{m.nmSubscribers()}</th>
							<th class="text-right">{m.nmNetInfluence()}</th>
							<th class="text-right">{m.nmMetricCited()}</th>
							<th class="text-right">{m.nmMetricCiting()}</th>
							<th class="text-right">{m.nmReliability()}</th>
						</tr>
					</thead>
					<tbody>
						{#each visible.toSorted((a, b) => b.influence - a.influence) as node (node.id)}
							<tr>
								<td>
									<span class="block max-w-[14rem] truncate" title={node.name}>
										<ChannelLink link={linkOf(node)} class="link">{node.name}</ChannelLink>
									</span>
									{#if !node.tracked}<span class="text-base-content/50">
											· {m.nmNetUntracked()}</span
										>{:else if !node.inFeeds}<span class="text-base-content/50">
											· {m.nmNetNotInFeeds()}</span
										>{/if}
								</td>
								<td>{communityLabel(node.community)}</td>
								<td>{regionLabel(node.region)}</td>
								<td class="text-right tabular-nums"
									>{node.subscribers == null ? '–' : full(node.subscribers, locale)}</td
								>
								<td class="text-right tabular-nums">{full(node.influence, locale)}</td>
								<td class="text-right tabular-nums">{full(node.cited, locale)}</td>
								<td class="text-right tabular-nums">{full(node.citing, locale)}</td>
								<td class="text-right">{node.reliability ?? '–'}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</details>
</div>

<style>
	/* A fixed-height drawing box; the camera takes its shape, so nothing is letterboxed. */
	.map {
		height: min(calc(100vw + 3rem), 62svh);
	}
	@media (min-width: 640px) {
		.map {
			height: min(78vh, 46rem);
		}
	}
	/* Fullscreen: the card fills the screen and the drawing box takes the rest. */
	section:fullscreen {
		display: flex;
		flex-direction: column;
		width: 100vw;
		height: 100dvh;
		border-radius: 0;
		background: var(--card);
	}
	section:fullscreen .map {
		flex: 1;
		height: auto;
		min-height: 0;
	}
	.pill {
		fill: var(--card);
		stroke: color-mix(in srgb, var(--ink) 18%, transparent);
	}
	.community-label {
		fill: var(--ink);
		letter-spacing: 0.01em;
	}
	.bubble {
		cursor: pointer;
		outline: none;
		transition: opacity 160ms ease;
	}
	.disc {
		transition: fill 200ms ease;
		/* Growing and shrinking bubbles is movement: only when motion is welcome. */
		@media (prefers-reduced-motion: no-preference) {
			transition:
				r 300ms ease,
				fill 200ms ease;
		}
	}
	.focus-ring {
		opacity: 0;
	}
	.bubble:focus-visible .focus-ring {
		opacity: 1;
	}
	.links {
		transition: opacity 160ms ease;
	}
	.links.quiet {
		opacity: 0.15;
	}
	.blobs path {
		transition:
			fill-opacity 160ms ease,
			stroke-opacity 160ms ease;
	}
	.initials {
		fill: #fff;
		font-weight: 700;
		paint-order: stroke;
		stroke: rgb(0 0 0 / 0.25);
		stroke-width: 0.05em;
	}
	.label {
		fill: var(--ink);
		paint-order: stroke;
		stroke: var(--card);
		stroke-width: 0.28em;
		stroke-linejoin: round;
	}
	.touch-hint {
		display: none;
	}
	@media (pointer: coarse) {
		.touch-hint {
			display: inline;
		}
	}

	.n-card {
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		background: var(--card);
	}
	/* Filter chips: one look for facets, toggles and the active-filter row. */
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0.2rem 0.6rem;
		font-size: 0.72rem;
		font-weight: 700;
		color: var(--muted);
		transition:
			border-color 150ms ease,
			background-color 150ms ease,
			color 150ms ease;
	}
	.chip:hover {
		border-color: var(--accent);
		color: var(--strong);
	}
	.chip[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent);
	}
	.chip-count {
		font-variant-numeric: tabular-nums;
		opacity: 0.6;
	}
	.filter-row {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.5rem;
	}
	.filter-label {
		font-size: 0.65rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.n-stat-label {
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.n-stat-value {
		margin-top: 0.15rem;
		font-size: 1.3rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.n-stat-hint {
		font-size: 0.7rem;
		color: var(--muted);
	}
</style>
