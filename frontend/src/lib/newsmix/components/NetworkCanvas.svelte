<script lang="ts">
	/** The network as a map: every channel a bubble, communities packed together, links between
	 *  them. It is SVG, so the server already sends it, it follows the theme and every bubble can
	 *  be reached with a keyboard. One finger scrolls the page while the whole map is shown;
	 *  two fingers, a mouse, the wheel with Ctrl or the buttons move it. */
	import { untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fade } from 'svelte/transition';
	import IconMinus from '~icons/lucide/minus';
	import IconPlus from '~icons/lucide/plus';
	import IconWhole from '~icons/lucide/maximize-2';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { blobPath, GAP } from '#lib/newsmix/bubbleLayout.js';
	import { compact, full } from '#lib/newsmix/format.js';
	import {
		areaOf,
		flight,
		frame,
		NOTHING,
		toLayout,
		toPixels,
		viewBox,
		within,
		zoomAt,
		type Camera,
		type Covered
	} from '#lib/newsmix/networkCamera.js';
	import type { Goal, NetworkState } from '#lib/newsmix/networkState.svelte.js';
	import {
		initials,
		linkPath,
		pickInDirection,
		placeLabels,
		type Box,
		type Direction
	} from '#lib/newsmix/networkUi.js';
	import type { NetworkNode } from '#lib/newsmix/types.js';

	interface Props {
		net: NetworkState;
		/** What the panel covers of the map. */
		covered?: Covered;
		/** The wheel zooms without Ctrl: there is no page to scroll. */
		alone?: boolean;
	}
	let { net, covered = NOTHING, alone = false }: Props = $props();

	const uid = $props.id();
	const locale = $derived(localeState.value);

	// ── Where the map looks ──

	let width = $state(0);
	let height = $state(0);
	const size = $derived({ w: width, h: height });
	/** The communities, as far as the filters leave them: the ground shrinks with its bubbles. */
	const groups = $derived(
		net.map.communities.flatMap((community) => {
			const members = net.shown.filter((node) => node.community === community.id);
			const circles = members.map(circle);
			const area = areaOf(circles, GAP * 3);
			if (!area) return [];
			const foot = area.y + area.h + 4;
			if (members.length === community.size) return [{ ...community, foot }];
			return [
				{
					...community,
					size: members.length,
					path: blobPath(circles, GAP * 3),
					labelX: members.reduce((sum, node) => sum + node.x, 0) / members.length,
					labelY: area.y - 4,
					foot
				}
			];
		})
	);
	/** Some bubbles and the names above them. */
	const around = (nodes: NetworkNode[], tops: number[]) => {
		const area = areaOf(nodes.map(circle), 14) ?? net.map.bounds;
		const top = Math.min(area.y, ...tops);
		return { ...area, y: top, h: area.y + area.h - top };
	};
	const everything = $derived(
		around(
			net.nodes,
			net.map.communities.map((community) => community.labelY)
		)
	);
	/** What the filters show of it. */
	const layout = $derived(
		net.shown.length && net.shown.length < net.nodes.length
			? around(
					net.shown,
					groups.map((community) => community.labelY)
				)
			: everything
	);
	/** Names keep their size on the screen, so their room is counted in pixels. */
	const margin = $derived({
		top: covered.top + 28,
		right: covered.right + 12,
		bottom: covered.bottom + 16,
		left: covered.left + 12
	});
	/** Null until the size is known: the server sends the whole map. */
	let camera = $state.raw<Camera | null>(null);
	/** The whole map is shown and stays so when the box changes. */
	let whole = $state(true);
	/** The scale that shows the whole network. */
	const base = $derived(frame(everything, size, margin).k);
	/** Everything the filters show; a handful of bubbles does not fill the picture. */
	const all = $derived(frame(layout, size, margin, base * 2.6));
	const least = $derived(base * 0.8);
	const most = $derived(Math.max(base * 9, 3));
	const k = $derived(camera?.k ?? 0.7);
	/** Layout units per pixel, for everything that keeps its size on the screen. */
	const u = $derived(1 / k);
	/** The scale in steps: labels are placed anew only when it changes noticeably. */
	const level = $derived(2 ** (Math.round(Math.log2(k) * 4) / 4));
	const zoomed = $derived(k > all.k * 1.06);

	/** The frame the map moves with next, or 0 while it stands still. */
	let running = 0;
	function halt() {
		cancelAnimationFrame(running);
		running = 0;
	}
	$effect(() => halt);

	function animate(step: (elapsed: number) => boolean) {
		halt();
		const began = performance.now();
		const tick = (now: number) => {
			running = step(now - began) ? requestAnimationFrame(tick) : 0;
		};
		running = requestAnimationFrame(tick);
	}

	function fly(to: Camera) {
		const from = camera;
		if (!from || prefersReducedMotion.current) {
			halt();
			camera = to;
			return;
		}
		const { duration, at } = flight(from, to, size);
		const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
		animate((elapsed) => {
			const t = Math.min(1, elapsed / duration);
			camera = at(ease(t));
			return t < 1;
		});
	}

	const circle = (node: NetworkNode) => ({ x: node.x, y: node.y, r: net.r(node.id) });

	/** Brings a goal into the part of the map that nothing covers. */
	function go({ ids, gentle, most: closest = 2.4, spot }: Goal) {
		if (spot) {
			whole = false;
			net.at = spot;
			const k = Math.min(width, height) / spot.span;
			fly(within({ x: spot.x, y: spot.y, k }, layout, least, most));
			return;
		}
		const nodes = (ids ?? []).flatMap((id) => net.byId.get(id) ?? []);
		const area = areaOf(nodes.map(circle));
		if (!area) {
			whole = true;
			net.at = null;
			fly(all);
			return;
		}
		if (gentle && camera) {
			const edge = 26;
			const a = toPixels(camera, size, area.x, area.y);
			const b = toPixels(camera, size, area.x + area.w, area.y + area.h);
			const seen =
				a.x >= covered.left + edge &&
				a.y >= covered.top + edge &&
				b.x <= width - covered.right - edge &&
				b.y <= height - covered.bottom - edge;
			if (seen) return;
		}
		const air = 34;
		const roomy = { x: area.x - air, y: area.y - air, w: area.w + air * 2, h: area.h + air * 2 };
		const target = frame(roomy, size, covered, base * closest);
		// Going from one channel to the next keeps a closer look that was chosen by hand.
		const own = nodes.length === 1 && camera ? Math.max(gentle ? 0 : target.k, camera.k) : target.k;
		whole = false;
		net.at = null;
		fly(own === target.k ? target : frame(roomy, size, covered, own));
	}

	let measured = false;
	// Other filters: the map goes to what they leave. A goal that comes with them wins, because
	// its effect runs after this one.
	$effect(() => {
		void net.shown;
		untrack(() => {
			if (!measured || !width || !height) return;
			whole = true;
			net.at = null;
			fly(all);
		});
	});
	$effect(() => {
		const goal = net.goal;
		if (!width || !height) return;
		untrack(() => {
			if (measured) {
				go(goal);
				return;
			}
			// The picture the server sent, so that the first flight starts from there.
			camera = frame(net.map.bounds, size);
			measured = true;
			// Back from the table or in another language, the map is where it was left.
			go(net.at ? { ids: null, spot: net.at } : goal);
		});
	});
	// Another size or another panel: what was in view stays in view.
	$effect(() => {
		void size;
		void covered;
		untrack(() => {
			if (!measured || !width || !height) return;
			// On the way there the goal moves, else the map keeps up with the box at once.
			if (whole && running) fly(all);
			else if (whole) camera = all;
			else if (!net.at && net.goal.ids) go({ ...net.goal, gentle: false });
		});
	});

	/** Somebody moves the map: from here on it stays where they put it. */
	function hold(next: Camera, animated = false) {
		whole = false;
		const to = within(next, layout, least, most);
		if (animated) fly(to);
		else {
			halt();
			camera = to;
		}
		net.at = {
			x: Math.round(to.x),
			y: Math.round(to.y),
			span: Math.round(Math.min(width, height) / to.k)
		};
	}

	/** Zooms by a factor, around a pixel of the map or its free middle. */
	export function zoom(factor: number, px?: number, py?: number, animated = true) {
		if (!camera) return;
		const x = px ?? (width + covered.left - covered.right) / 2;
		const y = py ?? (height + covered.top - covered.bottom) / 2;
		hold(zoomAt(camera, Math.min(most, Math.max(least, camera.k * factor)), x, y, size), animated);
	}
	export function showAll() {
		net.goal = { ids: null };
	}

	// ── Pointers ──

	let svg = $state<SVGSVGElement>();
	const local = (event: { clientX: number; clientY: number }) => {
		const box = svg!.getBoundingClientRect();
		return { x: event.clientX - box.left, y: event.clientY - box.top };
	};

	/** The bubble at a pixel. Small ones are hard to hit, so close is good enough. */
	function hit(px: number, py: number, reach: number): NetworkNode | null {
		if (!camera) return null;
		const { x, y } = toLayout(camera, size, px, py);
		let best: NetworkNode | null = null;
		let distance = reach / camera.k;
		for (const node of net.shown) {
			const gap = Math.hypot(node.x - x, node.y - y) - net.r(node.id);
			if (gap < distance) {
				best = node;
				distance = gap;
			}
		}
		return best;
	}

	let drag: { id: number; x: number; y: number; from: Camera; trail: number[][] } | null = null;
	let dragged = $state(false);
	/** Two fingers are on the map; the touch events below look after them. */
	let pinching = false;

	function down(event: PointerEvent) {
		if (event.button || !camera || pinching) return;
		dragged = false;
		if (event.pointerType !== 'mouse' && !zoomed && !alone) return;
		halt();
		const { x, y } = local(event);
		drag = { id: event.pointerId, x, y, from: camera, trail: [[event.timeStamp, x, y]] };
	}
	function move(event: PointerEvent) {
		const { x, y } = local(event);
		if (!drag) {
			if (event.pointerType === 'mouse') net.over = hit(x, y, 5)?.id ?? null;
			return;
		}
		if (drag.id !== event.pointerId || pinching) return;
		const [dx, dy] = [x - drag.x, y - drag.y];
		if (!dragged && Math.hypot(dx, dy) < 5) return;
		if (!dragged) {
			dragged = true;
			net.over = null;
			svg!.setPointerCapture(event.pointerId);
		}
		drag.trail = [
			...drag.trail.filter(([at]) => event.timeStamp - at < 90),
			[event.timeStamp, x, y]
		];
		const { from } = drag;
		hold({ x: from.x - dx / from.k, y: from.y - dy / from.k, k: from.k });
	}
	function up(event: PointerEvent) {
		const ended = drag;
		if (!ended || ended.id !== event.pointerId) return;
		drag = null;
		if (!dragged || !camera || event.type === 'pointercancel' || prefersReducedMotion.current)
			return;
		// Let go in full swing and it rolls out, like anything with some weight.
		const [first, last] = [ended.trail[0], ended.trail.at(-1)!];
		const span = Math.max(1, last[0] - first[0]);
		if (event.timeStamp - last[0] > 60) return;
		let [vx, vy] = [(last[1] - first[1]) / span, (last[2] - first[2]) / span];
		if (Math.hypot(vx, vy) < 0.2) return;
		let before = 0;
		animate((elapsed) => {
			const passed = Math.min(40, elapsed - before);
			before = elapsed;
			const slow = Math.exp(-passed / 190);
			[vx, vy] = [vx * slow, vy * slow];
			const { x, y, k: scale } = camera!;
			camera = within(
				{ x: x - (vx * passed) / scale, y: y - (vy * passed) / scale, k: scale },
				layout,
				least,
				most
			);
			if (Math.hypot(vx, vy) > 0.02) return true;
			hold(camera);
			return false;
		});
	}

	let tapped = { at: 0, x: 0, y: 0 };
	function click(event: MouseEvent) {
		if (dragged) {
			dragged = false;
			return;
		}
		const { x, y } = local(event);
		const touch = (event as PointerEvent).pointerType === 'touch';
		// The second of two quick taps comes closer.
		const twice = event.timeStamp - tapped.at < 320 && Math.hypot(x - tapped.x, y - tapped.y) < 26;
		tapped = { at: twice ? 0 : event.timeStamp, x, y };
		if (twice) {
			zoom(1.9, x, y);
			return;
		}
		const node = hit(x, y, touch ? 16 : 7);
		if (node) {
			net.pick(node.id === net.channel ? null : node.id);
			return;
		}
		if (net.picked) {
			net.back({ stay: true });
			return;
		}
		const group = (event.target as Element).closest<SVGElement>('[data-group]')?.dataset.group;
		if (group !== undefined && !(net.page === 'chain' && net.missing)) net.community(Number(group));
	}

	let hint = $state(false);
	let hintTimer: ReturnType<typeof setTimeout> | undefined;

	function gestures(node: SVGSVGElement) {
		const spanOf = ([a, b]: TouchList) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
		const middleOf = ([a, b]: TouchList) =>
			local({ clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 });
		let start: { span: number; camera: Camera; at: { x: number; y: number } } | null = null;
		const begin = (event: TouchEvent) => {
			start = null;
			if (event.touches.length !== 2 || !camera) return;
			event.preventDefault();
			pinching = true;
			drag = null;
			dragged = true;
			start = { span: spanOf(event.touches), camera, at: middleOf(event.touches) };
		};
		const pinch = (event: TouchEvent) => {
			if (!start || event.touches.length !== 2) return;
			event.preventDefault();
			const here = middleOf(event.touches);
			const { x, y } = toLayout(start.camera, size, start.at.x, start.at.y);
			const scale = Math.min(
				most,
				Math.max(least, (start.camera.k * spanOf(event.touches)) / start.span)
			);
			// What was between the fingers at first follows them.
			hold({ x: x - (here.x - width / 2) / scale, y: y - (here.y - height / 2) / scale, k: scale });
		};
		const end = (event: TouchEvent) => {
			start = null;
			if (!event.touches.length) pinching = false;
		};
		const wheel = (event: WheelEvent) => {
			// A touchpad reports pinching as a wheel with Ctrl held down.
			if (!event.ctrlKey && !event.metaKey && !alone) {
				hint = true;
				clearTimeout(hintTimer);
				hintTimer = setTimeout(() => (hint = false), 1600);
				return;
			}
			event.preventDefault();
			hint = false;
			const { x, y } = local(event);
			const turn = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
			zoom(Math.exp(-Math.max(-120, Math.min(120, turn)) * 0.0035), x, y, false);
		};
		node.addEventListener('touchstart', begin, { passive: false });
		node.addEventListener('touchmove', pinch, { passive: false });
		node.addEventListener('touchend', end);
		node.addEventListener('touchcancel', end);
		node.addEventListener('wheel', wheel, { passive: false });
		return () => {
			clearTimeout(hintTimer);
			node.removeEventListener('touchstart', begin);
			node.removeEventListener('touchmove', pinch);
			node.removeEventListener('touchend', end);
			node.removeEventListener('touchcancel', end);
			node.removeEventListener('wheel', wheel);
		};
	}

	// ── Keyboard: one stop for all bubbles, the arrows go to the next one in that direction ──

	let stop = $state<number | null>(null);
	const first = $derived(
		(net.answers[net.ask][0]?.id ?? null) !== null && net.shownIds.has(net.answers[net.ask][0].id)
			? net.answers[net.ask][0].id
			: (net.shown[0]?.id ?? null)
	);
	const entry = $derived(stop != null && net.shownIds.has(stop) ? stop : first);
	const DIRECTIONS: Record<string, Direction> = {
		ArrowUp: 'up',
		ArrowDown: 'down',
		ArrowLeft: 'left',
		ArrowRight: 'right'
	};

	function press(event: KeyboardEvent, node: NetworkNode) {
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			net.pick(node.id === net.channel ? null : node.id);
			return;
		}
		const direction = DIRECTIONS[event.key];
		if (!direction) return;
		const rect = (other: NetworkNode) => {
			const r = net.r(other.id);
			return {
				left: other.x - r,
				right: other.x + r,
				top: other.y - r,
				bottom: other.y + r
			};
		};
		const next = pickInDirection(
			rect(node),
			net.shown
				.filter((other) => other.id !== node.id)
				.map((other) => ({ item: other, rect: rect(other) })),
			direction
		);
		// Nothing there: the key keeps its usual meaning.
		if (!next) return;
		event.preventDefault();
		stop = next.id;
		svg?.querySelector<SVGGElement>(`[data-node="${next.id}"]`)?.focus({ preventScroll: true });
		go({ ids: [next.id], gentle: true });
	}

	// ── What is drawn ──

	/** Links at rest, as few long paths by colour and weight: quick to draw and calm to look at,
	 *  because crossings do not add up. */
	const calm = $derived.by(() => {
		const paths = new Map<string, { color: string; heavy: number; d: string }>();
		for (const [from, to, weight] of net.links) {
			const a = net.byId.get(from)!;
			const b = net.byId.get(to)!;
			const d = linkPath(circle(a), circle(b));
			if (!d) continue;
			const share = Math.sqrt(weight / net.heaviest);
			const heavy = share > 0.55 ? 2 : share > 0.25 ? 1 : 0;
			const same = net.color === 'community' && a.community >= 0 && a.community === b.community;
			const color = same ? net.groupColor(a.community) : 'var(--nm-link)';
			const key = `${color}${heavy}`;
			const path = paths.get(key);
			if (path) path.d += d;
			else paths.set(key, { color, heavy, d });
		}
		return [...paths].map(([key, path]) => ({ key, ...path }));
	});

	const faint = (id: number) =>
		net.lit !== null && !net.lit.has(id) && id !== net.over && !net.touched.has(id);
	const faintGroup = (id: number) => {
		if (net.page === 'groups' && net.group != null && !net.picked) return net.group !== id;
		return net.picked ? net.picked.community !== id : false;
	};

	// Labels: what is asked for first, then the names of the communities, then large bubbles.
	const FONT = 12;
	const PILL = 22;
	/** From the top of a bubble to the middle of a name above it; its number fits in between. */
	const ABOVE = 20;
	const widths = new Map<string, number>();
	let context: CanvasRenderingContext2D | null | undefined;
	/** Measured anew once the page's font has arrived. */
	let fonts = $state(0);
	$effect(() => {
		let gone = false;
		void document.fonts.ready.then(() => {
			if (gone) return;
			widths.clear();
			untrack(() => fonts++);
		});
		return () => (gone = true);
	});
	function textWidth(text: string): number {
		void fonts;
		const known = widths.get(text);
		if (known != null) return known;
		// Close enough on the server; in the browser the font itself is measured.
		if (typeof document === 'undefined') return text.length * 6.6;
		context ??= document.createElement('canvas').getContext('2d');
		if (!context) return text.length * 6.6;
		context.font = `700 ${FONT}px ${getComputedStyle(document.body).fontFamily}`;
		const width = context.measureText(text).width;
		widths.set(text, width);
		return width;
	}
	const short = (name: string) => (name.length > 26 ? `${name.slice(0, 25).trimEnd()}…` : name);
	const pillWidth = (id: number) => textWidth(net.groupName(id)) + 26;
	/** Pixels a community's name moves to the side so that the whole map shows it in full. */
	const shift = (community: { id: number; labelX: number }) => {
		if (!width) return 0;
		const half = pillWidth(community.id) / 2 + 6;
		const { x } = toPixels(all, size, community.labelX, 0);
		return Math.max(half, Math.min(width - covered.right - half, x)) - x;
	};

	/** Ids of channels with a label and which of its places it got; communities count down
	 *  from -1. */
	const labelled = $derived.by(() => {
		const asked = (id: number) => id === net.active || net.places.has(id);
		const rank = (node: NetworkNode) => {
			if (node.id === net.active) return 1e6;
			if (net.places.has(node.id)) return 1e5 - net.places.get(node.id)!;
			return (net.touched.has(node.id) ? 1e3 : 0) + net.r(node.id);
		};
		const boxes = net.shown
			.filter((node) =>
				asked(node.id) || net.touched.has(node.id)
					? true
					: !faint(node.id) && net.r(node.id) * level >= 13
			)
			.sort((a, b) => rank(b) - rank(a) || a.id - b.id)
			.slice(0, 90)
			.map((node) => ({
				first: asked(node.id),
				box: {
					id: node.id,
					x: node.x * level,
					y: (node.y + net.r(node.id)) * level + FONT * 0.95,
					width: textWidth(short(node.name)),
					height: FONT + 3,
					or: [{ x: node.x * level, y: (node.y - net.r(node.id)) * level - ABOVE }]
				}
			}));
		/** Below its last bubble a community has a second place for its name. */
		const fits = (community: { labelX: number; foot: number }) =>
			!width ||
			toPixels(all, size, community.labelX, community.foot).y + PILL < height - covered.bottom - 4;
		const pills = groups
			.filter((community) => community.size > 2 && !(net.picked && faintGroup(community.id)))
			.map((community) => ({
				id: -1 - community.id,
				x: community.labelX * level + shift(community),
				y: community.labelY * level - PILL / 2,
				width: pillWidth(community.id),
				height: PILL,
				or: fits(community)
					? [
							{
								x: community.labelX * level + shift(community),
								y: community.foot * level + PILL / 2
							}
						]
					: []
			}));
		const numbered = [...net.places.keys()].flatMap((id) => net.byId.get(id) ?? []);
		const numbers = numbered.map((node) => {
			const off = net.r(node.id) * 0.72 * level + 4;
			return { x: node.x * level + off, y: node.y * level - off, width: 20, height: 20 };
		});
		const wanted = boxes.filter((entry) => entry.first).map((entry) => entry.box);
		const named = placeLabels(wanted, 1, numbers);
		const taken: Box[] = [
			...numbers,
			// Nothing else covers what is asked for or its name.
			...numbered.map((node) => {
				const across = net.r(node.id) * level * 2;
				return { x: node.x * level, y: node.y * level, width: across, height: across };
			}),
			...wanted.flatMap((box) => {
				const place = named.get(box.id);
				return place === undefined ? [] : [{ ...box, ...(place ? box.or[place - 1] : {}) }];
			})
		];
		// Nor what stands in the lower corners while the whole map is shown.
		if (whole && width) {
			const corner = (px: number, py: number, w: number, h: number) => {
				const { x, y } = toLayout(all, size, px, height - covered.bottom - py);
				taken.push({ x: x * level, y: y * level, width: w, height: h });
			};
			corner(34, 58, 52, 104);
			corner(width - covered.right - 66, 28, 124, 40);
		}
		const others = boxes.filter((entry) => !entry.first).map((entry) => entry.box);
		return new Map([...named, ...placeLabels([...pills, ...others], 2, taken)]);
	});

	const describe = (node: NetworkNode) => {
		const own = net.hubs.has(node.id);
		return [
			node.name,
			own ? m.nmNetOwn() : net.groupName(node.community, 60),
			own
				? m.nmNetFedBy({ count: full(node.citedBy, locale) })
				: m.nmNetCitedBy({ count: full(node.citedBy, locale) }),
			node.subscribers == null ? '' : `${m.nmSubscribers()}: ${full(node.subscribers, locale)}`,
			node.tracked ? (node.inFeeds ? '' : m.nmNetNotInFeeds()) : m.nmNetUntracked()
		]
			.filter(Boolean)
			.join(', ');
	};

	/** The small note at the bubble under the pointer, kept inside the map. */
	const note = $derived.by(() => {
		const node = net.over == null ? null : net.byId.get(net.over);
		if (!node || !camera || dragged) return null;
		const at = toPixels(camera, size, node.x, node.y);
		const r = net.r(node.id) * camera.k;
		const below = at.y - r < 78;
		return {
			node,
			below,
			x: Math.min(Math.max(at.x, 96), Math.max(96, width - covered.right - 96)),
			y: Math.min(Math.max(at.y + (below ? r + 10 : -r - 10), 8), height - covered.bottom - 8)
		};
	});
	const flowing = $derived(new Set(net.strong.slice(0, 24).map((line) => line.key)));
</script>

<div class="map" bind:clientWidth={width} bind:clientHeight={height}>
	<!-- The bubbles inside take keys and focus; the pointer is looked after here for all of them. -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
	<svg
		bind:this={svg}
		viewBox={camera
			? viewBox(camera, size)
			: `${net.map.bounds.x} ${net.map.bounds.y} ${net.map.bounds.w} ${net.map.bounds.h}`}
		class={{ dragged, pointing: net.over !== null, ranking: net.ranking }}
		style:--u={u.toFixed(4)}
		style:touch-action={zoomed || alone ? 'none' : 'pan-x pan-y'}
		role="group"
		aria-label={m.nmNetworkTitle()}
		onpointerdown={down}
		onpointermove={move}
		onpointerup={up}
		onpointercancel={up}
		onpointerleave={() => {
			if (!drag) net.over = null;
		}}
		onclick={click}
		{@attach gestures}
	>
		<defs>
			<clipPath id="{uid}-round" clipPathUnits="objectBoundingBox">
				<circle cx="0.5" cy="0.5" r="0.5" />
			</clipPath>
			{#each ['in', 'out', 'chain'] as kind (kind)}
				<marker
					id="{uid}-{kind}"
					viewBox="0 0 10 10"
					refX="9"
					refY="5"
					markerUnits="userSpaceOnUse"
					markerWidth={9 * u}
					markerHeight={9 * u}
					orient="auto"
				>
					<path d="M0 0L10 5L0 10z" class="tip-{kind}" />
				</marker>
			{/each}
		</defs>

		<g class="grounds">
			{#each groups as community (community.id)}
				<path
					d={community.path}
					data-group={community.id}
					class={['ground', faintGroup(community.id) && 'faint']}
					style:--c={net.groupColor(community.id)}
				/>
			{/each}
		</g>

		<g class={['calm', (net.strong.length || net.lit) && 'quiet']}>
			{#each calm as path (path.key)}
				<path d={path.d} class="heavy-{path.heavy}" stroke={path.color} />
			{/each}
		</g>

		<g class="strong">
			{#each net.strong as line (line.key)}
				<path
					d={line.d}
					class={['line', line.kind]}
					style:--w={(1.3 + line.share * 3.2).toFixed(2)}
					style:--step={line.step}
					pathLength={line.kind === 'chain' ? 1 : undefined}
					marker-end={line.kind === 'route' ? undefined : `url(#${uid}-${line.kind})`}
				/>
				{#if flowing.has(line.key) && line.kind !== 'chain'}
					<path d={line.d} class="flow" />
				{/if}
			{/each}
		</g>

		<g role="listbox" aria-label={m.nmNetGraphLabel()}>
			{#each net.shown as node (node.id)}
				{const r = $derived(net.r(node.id))}
				{const own = $derived(net.hubs.has(node.id))}
				{const letters = $derived(initials(node.name))}
				<g
					class={[
						'bubble',
						faint(node.id) && 'faint',
						!node.inFeeds && 'outside',
						!node.tracked && 'stranger'
					]}
					transform="translate({node.x} {node.y})"
					data-node={node.id}
					role="option"
					aria-selected={node.id === net.channel}
					aria-label={describe(node)}
					tabindex={node.id === entry ? 0 : -1}
					style:--c={net.fill(node)}
					style:--late={Math.max(0, node.community < 0 ? 9 : Math.min(node.community, 9))}
					onkeydown={(event) => press(event, node)}
					onfocus={() => {
						net.over = node.id;
						stop = node.id;
					}}
					onblur={() => (net.over = null)}
				>
					<g class="pop">
						{#if own}
							<rect class="disc" x={-r} y={-r} width={r * 2} height={r * 2} rx={r * 0.45} />
						{:else}
							<circle class="disc" {r} />
						{/if}
						{#if node.avatar && r * level >= 8}
							<image
								href={node.avatar}
								x={-r * 0.92}
								y={-r * 0.92}
								width={r * 1.84}
								height={r * 1.84}
								clip-path="url(#{uid}-round)"
								preserveAspectRatio="xMidYMid slice"
							/>
						{:else if r * level >= 9}
							<text class="letters" font-size={r * (letters.length > 1 ? 0.74 : 0.92)}
								>{letters}</text
							>
						{/if}
					</g>
					{#if node.id === net.channel}
						<circle class="halo picked" style:--r="{r}px" />
					{/if}
					<circle class="halo focus" style:--r="{r}px" />
				</g>
			{/each}
		</g>

		<g class="labels" aria-hidden="true">
			{#each groups as community (community.id)}
				{#if labelled.has(-1 - community.id)}
					{const w = $derived(pillWidth(community.id))}
					{const below = $derived(labelled.get(-1 - community.id) === 1)}
					{const middle = $derived(below ? PILL / 2 : -PILL / 2)}
					{const left = $derived(shift(community) - w / 2)}
					<g transform="translate({community.labelX} {below ? community.foot : community.labelY})">
						<g
							class={['pill', faintGroup(community.id) && 'faint']}
							data-group={community.id}
							style:--c={net.groupColor(community.id)}
						>
							<rect x={left} y={middle - PILL / 2} width={w} height={PILL} rx={PILL / 2} />
							<circle cx={left + 11} cy={middle} r="4" />
							<text x={left + w / 2 + 6} y={middle}>{net.groupName(community.id)}</text>
						</g>
					</g>
				{/if}
			{/each}
			{#each net.shown as node (node.id)}
				{const at = $derived(labelled.get(node.id))}
				{#if at !== undefined}
					<text
						class={['name', faint(node.id) && 'faint', node.id === net.active && 'loud']}
						x={node.x}
						y={node.y + (at ? -1 : 1) * net.r(node.id)}
						dy={at ? '-1.3em' : '1.2em'}>{short(node.name)}</text
					>
				{/if}
			{/each}
			{#each net.places as [id, place] (id)}
				{const node = $derived(net.byId.get(id))}
				{#if node && net.shownIds.has(id)}
					{const off = $derived(net.r(id) * 0.72 + 4 * u)}
					<g transform="translate({node.x + off} {node.y - off})">
						<g class="place" style:--late={place}>
							<circle r="9" />
							<text>{place}</text>
						</g>
					</g>
				{/if}
			{/each}
		</g>
	</svg>

	{#if note}
		{const node = $derived(note.node)}
		<p
			class={['note', note.below && 'below']}
			style:left="{note.x}px"
			style:top="{note.y}px"
			aria-hidden="true"
		>
			<strong>{node.name}</strong>
			<span>
				{#if net.hubs.has(node.id)}
					{m.nmNetFedBy({ count: full(node.citedBy, locale) })}
				{:else}
					{m.nmNetCitedBy({ count: full(node.citedBy, locale) })}
				{/if}
				{#if node.subscribers != null}
					· {compact(node.subscribers, locale)} {m.nmFigureSubscribers()}
				{/if}
			</span>
		</p>
	{/if}

	{#if hint}
		<p class="hint" role="status" transition:fade={{ duration: 150 }}>{m.nmNetZoomHint()}</p>
	{/if}

	<div class="zoom">
		<button
			type="button"
			aria-label={m.nmNetZoomIn()}
			title={m.nmNetZoomIn()}
			onclick={() => zoom(1.6)}
		>
			<IconPlus class="size-4" aria-hidden="true" />
		</button>
		<button
			type="button"
			aria-label={m.nmNetZoomOut()}
			title={m.nmNetZoomOut()}
			disabled={k <= least * 1.01}
			onclick={() => zoom(1 / 1.6)}
		>
			<IconMinus class="size-4" aria-hidden="true" />
		</button>
		{#if !whole}
			<button
				type="button"
				aria-label={m.nmNetReset()}
				title={m.nmNetReset()}
				onclick={showAll}
				transition:fade={{ duration: prefersReducedMotion.current ? 0 : 150 }}
			>
				<IconWhole class="size-4" aria-hidden="true" />
			</button>
		{/if}
	</div>
</div>

<style>
	.map {
		position: relative;
		width: 100%;
		height: 100%;
		overflow: clip;
		background: radial-gradient(
			circle at 50% 42%,
			var(--card) 30%,
			color-mix(in srgb, var(--bg-2) 55%, var(--card))
		);
	}
	svg {
		position: absolute;
		inset: 0;
		display: block;
		width: 100%;
		height: 100%;
		cursor: grab;
		user-select: none;
		-webkit-user-select: none;
		-webkit-tap-highlight-color: transparent;
	}
	.pointing {
		cursor: pointer;
	}
	.dragged {
		cursor: grabbing;
	}

	.ground {
		fill: var(--c);
		fill-opacity: 0.1;
		stroke: var(--c);
		stroke-opacity: 0.32;
		stroke-width: 1px;
		vector-effect: non-scaling-stroke;
		cursor: pointer;
		transition:
			fill-opacity 200ms ease,
			stroke-opacity 200ms ease;
	}
	.ground:hover {
		fill-opacity: 0.17;
		stroke-opacity: 0.6;
	}
	.ground.faint {
		fill-opacity: 0.03;
		stroke-opacity: 0.12;
	}

	.calm {
		fill: none;
		pointer-events: none;
		transition: opacity 200ms ease;
	}
	.calm path {
		vector-effect: non-scaling-stroke;
		stroke-linecap: round;
	}
	.heavy-0 {
		stroke-width: 0.7px;
		stroke-opacity: 0.17;
	}
	.heavy-1 {
		stroke-width: 1.2px;
		stroke-opacity: 0.3;
	}
	.heavy-2 {
		stroke-width: 2.2px;
		stroke-opacity: 0.45;
	}
	.calm.quiet {
		opacity: 0.45;
	}

	.strong {
		fill: none;
		pointer-events: none;
	}
	.line {
		stroke: var(--k);
		stroke-width: calc(var(--w) * 1px * var(--u));
		stroke-opacity: 0.85;
		stroke-linecap: round;
	}
	.in {
		--k: var(--nm-in);
	}
	.out {
		--k: var(--nm-out);
	}
	.chain {
		--k: var(--strong);
		stroke-width: calc((var(--w) + 1) * 1px * var(--u));
	}
	.route {
		--k: var(--muted);
		stroke-width: calc(1.2px * var(--u));
		stroke-opacity: 0.55;
	}
	.tip-in {
		fill: var(--nm-in);
	}
	.tip-out {
		fill: var(--nm-out);
	}
	.tip-chain {
		fill: var(--strong);
	}
	.flow {
		stroke: var(--card);
		stroke-width: calc(1.8px * var(--u));
		stroke-linecap: round;
		stroke-dasharray: 0 calc(12px * var(--u));
		opacity: 0;
	}

	.bubble {
		cursor: pointer;
		outline: none;
		transition: opacity 200ms ease;
	}
	.bubble.faint {
		opacity: 0.22;
	}
	/* A ranking only leans on the map: the rest stays there to be explored. */
	.ranking .bubble.faint {
		opacity: 0.6;
	}
	.disc {
		fill: var(--c);
		stroke: var(--card);
		stroke-width: 1.5px;
		vector-effect: non-scaling-stroke;
	}
	/* Not in our feeds: hollow. Not even collected: a dotted edge. */
	.outside .disc {
		fill: color-mix(in srgb, var(--c) 30%, var(--card));
		stroke: var(--c);
	}
	.stranger .disc {
		stroke-dasharray: 2 3;
	}
	.letters {
		fill: #fff;
		stroke: rgb(0 0 0 / 0.22);
		stroke-width: 0.05em;
		paint-order: stroke;
		font-weight: 700;
		text-anchor: middle;
		dominant-baseline: central;
		pointer-events: none;
	}
	.outside .letters {
		fill: var(--ink);
		stroke: none;
	}
	.halo {
		r: calc(var(--r) + 4px * var(--u));
		fill: none;
		stroke: var(--ink);
		stroke-width: calc(2.5px * var(--u));
		pointer-events: none;
	}
	.halo.focus {
		stroke: var(--accent);
		opacity: 0;
	}
	.bubble:focus-visible .halo.focus {
		opacity: 1;
	}

	.labels {
		pointer-events: none;
	}
	.name {
		fill: var(--ink);
		stroke: var(--card);
		stroke-width: 0.3em;
		stroke-linejoin: round;
		paint-order: stroke;
		font-size: calc(12px * var(--u));
		font-weight: 600;
		text-anchor: middle;
		transition: opacity 200ms ease;
	}
	.name.loud {
		font-weight: 800;
	}
	.name.faint {
		opacity: 0;
	}
	.pill,
	.place {
		scale: var(--u);
	}
	.pill {
		cursor: pointer;
		pointer-events: auto;
		transition: opacity 200ms ease;
	}
	.pill.faint {
		opacity: 0.35;
	}
	.pill rect {
		fill: var(--card);
		stroke: color-mix(in srgb, var(--c) 55%, var(--line));
	}
	.pill:hover rect {
		stroke: var(--c);
		stroke-width: 2px;
	}
	.pill circle {
		fill: var(--c);
	}
	.pill text,
	.place text {
		text-anchor: middle;
		dominant-baseline: central;
		font-size: 12px;
		font-weight: 700;
	}
	.pill text {
		fill: var(--ink);
	}
	.place circle {
		fill: var(--ink);
		stroke: var(--card);
		stroke-width: 2px;
	}
	.place text {
		fill: var(--card);
		font-size: 11px;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}

	.note {
		position: absolute;
		z-index: 2;
		display: grid;
		width: max-content;
		max-width: 12rem;
		padding: 0.4rem 0.65rem;
		border: 1px solid var(--line);
		border-radius: 0.7rem;
		background: var(--card);
		box-shadow: 0 6px 18px -6px rgb(0 0 0 / 0.35);
		font-size: 0.75rem;
		line-height: 1.35;
		text-align: center;
		color: var(--muted);
		translate: -50% -100%;
		pointer-events: none;
	}
	.note.below {
		translate: -50% 0;
	}
	.note strong {
		overflow: hidden;
		font-size: 0.8125rem;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--strong);
	}
	.hint {
		position: absolute;
		top: 0.75rem;
		left: 50%;
		width: max-content;
		max-width: calc(100% - 2rem);
		padding: 0.35rem 0.85rem;
		border-radius: 999px;
		background: var(--ink);
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--card);
		translate: -50% 0;
		pointer-events: none;
	}
	.zoom {
		position: absolute;
		bottom: calc(0.75rem + var(--lap, 0rem));
		left: 0.75rem;
		display: grid;
		gap: 0.35rem;
	}
	.zoom button {
		display: grid;
		width: 2.5rem;
		height: 2.5rem;
		place-items: center;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		background: var(--card);
		color: var(--strong);
		transition:
			border-color 150ms ease,
			transform 150ms ease;
	}
	.zoom button:hover:not(:disabled) {
		border-color: var(--accent);
	}
	.zoom button:active:not(:disabled) {
		transform: scale(0.94);
	}
	.zoom button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.zoom button:disabled {
		color: color-mix(in srgb, var(--muted) 55%, var(--card));
	}
	@media (pointer: coarse) {
		.zoom button {
			width: 2.75rem;
			height: 2.75rem;
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		/* One community after the other comes up. */
		.pop {
			animation: pop 460ms cubic-bezier(0.2, 1.3, 0.4, 1) backwards;
			animation-delay: calc(var(--late) * 45ms);
		}
		.place {
			animation: pop-place 320ms cubic-bezier(0.2, 1.4, 0.4, 1) backwards;
			animation-delay: calc(var(--late) * 40ms);
		}
		.line {
			animation: appear 200ms ease backwards;
		}
		/* A chain is drawn link by link. */
		.chain {
			stroke-dasharray: 1;
			animation: draw 420ms ease-in-out backwards;
			animation-delay: calc(var(--step) * 380ms + 250ms);
		}
		/* Small dots run from the one who cites to the one who is cited. */
		.flow {
			opacity: 0.95;
			animation: flow 900ms linear infinite;
		}
	}
	@keyframes pop {
		from {
			scale: 0;
		}
	}
	@keyframes pop-place {
		from {
			scale: 0;
			opacity: 0;
		}
	}
	@keyframes appear {
		from {
			stroke-opacity: 0;
		}
	}
	@keyframes draw {
		from {
			stroke-dashoffset: 1;
			stroke-opacity: 0;
		}
	}
	@keyframes flow {
		to {
			stroke-dashoffset: calc(-12px * var(--u));
		}
	}
</style>
