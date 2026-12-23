/** What the network page shows right now, shared by the map, the panel beside it, the search
 * and the filters. The rules behind it are in the plain `network*.ts` files. */
import { m } from '#lib/paraglide/messages.js';
import { bubbleRadius } from './bubbleLayout.js';
import {
	readPlace,
	START,
	type ColorBy,
	type NetworkPlace,
	type NetworkViewKind,
	type SizeBy,
	type Spot
} from './networkAddress.js';
import {
	activeFilters,
	facets,
	filterNodes,
	matches,
	NO_FILTERS,
	type NetworkFilters
} from './networkFilter.js';
import type { NetworkMap } from './networkMap.js';
import { chainsBetween } from './networkPaths.js';
import {
	answers,
	communityFigures,
	QUESTIONS,
	type Answer,
	type QuestionId
} from './networkQuestions.js';
import {
	communityColor,
	linkPath,
	partners,
	summarise,
	weightSteps,
	type CommunitySummary
} from './networkUi.js';
import { score, scoreColor } from './reliability.js';
import type { NetworkEdge, NetworkNode } from './types.js';

/** What the panel shows when no channel is picked. */
export type NetworkPage = 'ask' | 'chain' | 'groups' | 'filters';

/** What the map should bring into view next. */
export interface Goal {
	/** These channels, or everything. */
	ids: number[] | null;
	/** Stay where it is as long as all of it can be seen. */
	gentle?: boolean;
	/** Never closer than this many times the whole map. */
	most?: number;
	/** Exactly this place, from a shared address. */
	spot?: Spot;
}

export type LinkKind = 'in' | 'out' | 'chain' | 'route';

/** A link that stands out, with where it runs. */
export interface MapLink {
	key: string;
	from: number;
	to: number;
	kind: LinkKind;
	/** 0 to 1, from the heaviest link of the map. */
	share: number;
	d: string;
	/** Position in a chain, for drawing it step by step. */
	step: number;
}

/** More links than this at once are a thicket. */
const MAX_STRONG = 60;

const shorten = (name: string, most = 22) =>
	name.length > most ? `${name.slice(0, most - 1).trimEnd()}…` : name;

export class NetworkState {
	#read: () => NetworkMap;

	view = $state<NetworkViewKind>(START.view);
	page = $state<NetworkPage>('ask');
	ask = $state<QuestionId>(START.ask);
	channel = $state<number | null>(null);
	group = $state<number | null>(null);
	from = $state<number | null>(null);
	to = $state<number | null>(null);
	/** Which of the chains between the two is shown. */
	way = $state(0);
	/** Under the pointer or the keyboard, on the map or in a list. */
	over = $state<number | null>(null);
	/** What is being typed into the search. */
	typed = $state('');
	filters = $state<NetworkFilters>({ ...NO_FILTERS });
	/** Links with fewer forwards and mentions are hidden. */
	least = $state(START.least);
	sizeChoice = $state<SizeBy | null>(null);
	color = $state<ColorBy>(START.color);
	/** Where the map was moved to by hand. */
	at = $state.raw<Spot | null>(null);
	goal = $state.raw<Goal>({ ids: null });
	/** Where the map was before a channel was picked. */
	#before: Goal | null = null;

	constructor(read: () => NetworkMap) {
		this.#read = read;
	}

	readonly map = $derived.by(() => this.#read());
	readonly nodes = $derived(this.map.nodes);
	readonly byId = $derived(new Map(this.nodes.map((node) => [node.id, node])));
	readonly hubs = $derived(new Set(this.map.hubs));
	/** Who cites whom, without the routes into our own channels. */
	readonly citations = $derived(this.map.edges.slice(this.map.routes));
	readonly routes = $derived(this.map.edges.slice(0, this.map.routes));
	readonly heaviest = $derived(Math.max(1, ...this.citations.map((edge) => edge[2])));
	readonly steps = $derived(weightSteps(this.heaviest));

	// ── What is left after filtering ──

	readonly facets = $derived(facets(this.nodes));
	readonly filterCount = $derived(activeFilters(this.filters));
	readonly shown = $derived(filterNodes(this.nodes, this.filters));
	readonly shownIds = $derived(new Set(this.shown.map((node) => node.id)));
	readonly links = $derived(
		this.citations.filter(
			([from, to, weight]) =>
				weight >= this.least && this.shownIds.has(from) && this.shownIds.has(to)
		)
	);

	// ── Answers ──

	readonly #answers = $derived(answers(this.map, Infinity));
	/** The channels behind each question that the filters let through. */
	readonly answers = $derived.by(() => {
		const narrow = (list: Answer[]) => list.filter(({ id }) => this.shownIds.has(id)).slice(0, 8);
		return Object.fromEntries(QUESTIONS.map((id) => [id, narrow(this.#answers[id])])) as Record<
			QuestionId,
			Answer[]
		>;
	});
	/** Questions this network has an answer to. */
	readonly questions = $derived(QUESTIONS.filter((id) => this.#answers[id].length));

	// ── Communities ──

	readonly communities = $derived<CommunitySummary[]>(
		summarise(
			this.shown.filter((node) => !this.hubs.has(node.id)),
			this.links,
			this.map.communities
		).filter((summary) => summary.members.length)
	);
	readonly figures = $derived(communityFigures(this.shown, this.links));

	// ── Two channels ──

	readonly chains = $derived(
		this.from == null || this.to == null ? [] : chainsBetween(this.links, this.from, this.to)
	);
	readonly chain = $derived(this.chains[Math.min(this.way, this.chains.length - 1)] ?? null);
	/** One of the two still has to be chosen. */
	readonly missing = $derived(this.from == null || this.to == null);

	// ── The picked channel ──

	readonly picked = $derived(this.channel == null ? null : (this.byId.get(this.channel) ?? null));
	readonly partners = $derived(this.picked ? partners(this.links, this.picked.id) : null);
	/** Newsmix's channels a source is forwarded into, or the sources of one of them. */
	readonly routed = $derived.by(() => {
		const id = this.picked?.id;
		if (id == null) return [];
		const own = this.hubs.has(id);
		return this.routes
			.filter(([from, to]) => (own ? to : from) === id && this.shownIds.has(own ? from : to))
			.map(([from, to, , forwards]) => ({ id: own ? from : to, forwards }))
			.sort((a, b) => b.forwards - a.forwards || a.id - b.id);
	});
	/** Channels that link with the same others, without linking with this one. */
	readonly similar = $derived.by(() => {
		if (!this.picked) return [];
		const near = new Map<number, Set<number>>();
		const meet = (a: number, b: number) => {
			if (!near.has(a)) near.set(a, new Set());
			near.get(a)!.add(b);
		};
		for (const [from, to] of this.links) {
			meet(from, to);
			meet(to, from);
		}
		const id = this.picked.id;
		const own = near.get(id);
		if (!own?.size) return [];
		return [...near]
			.filter(([other]) => other !== id && !own.has(other))
			.map(([other, set]) => {
				let shared = 0;
				for (const partner of set) if (own.has(partner)) shared++;
				return { id: other, shared, value: shared / (own.size + set.size - shared) };
			})
			.filter((entry) => entry.shared > 1 || (entry.shared === 1 && own.size === 1))
			.sort((a, b) => b.value - a.value || a.id - b.id)
			.slice(0, 5);
	});

	// ── How the map draws it ──

	readonly knownAudience = $derived(
		this.nodes.filter((node) => node.subscribers != null).length * 2 >= this.nodes.length
	);
	/** By audience when most channels have a known one. */
	readonly size = $derived<SizeBy>(
		this.sizeChoice ?? (this.knownAudience ? 'subscribers' : 'influence')
	);
	readonly radius = $derived.by(() => {
		const most = Math.max(0, ...this.nodes.map((node) => node.subscribers ?? 0));
		return new Map(
			this.nodes.map((node) => {
				const r =
					this.size === 'subscribers'
						? bubbleRadius(node.subscribers, most)
						: bubbleRadius(node.influence, 100);
				// Our own channels are few and have no audience here: big enough to be found.
				return [node.id, this.hubs.has(node.id) ? Math.max(r, 11) : r];
			})
		);
	});
	r = (id: number) => this.radius.get(id) ?? 6;

	/** Every country of a channel counts; its colour follows the first one. */
	readonly regions = $derived.by(() => {
		const counts = new Map<string, number>();
		for (const node of this.nodes)
			for (const region of node.regions) counts.set(region, (counts.get(region) ?? 0) + 1);
		return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
	});
	/** The three biggest regions get a colour each, the rest share a neutral one. */
	readonly regionColor = $derived(
		new Map(this.regions.slice(0, 3).map(([region], index) => [region, communityColor(index)]))
	);
	fill = (node: NetworkNode): string => {
		if (this.hubs.has(node.id)) return 'var(--accent)';
		if (this.color === 'community') return communityColor(node.community);
		if (this.color === 'region')
			return this.regionColor.get(node.regions[0] ?? '') ?? 'var(--nm-other)';
		return node.reliability ? scoreColor(score(node.reliability)) : 'var(--nm-other)';
	};
	groupColor = (id: number) =>
		this.color === 'community' ? communityColor(id) : 'var(--nm-other)';
	/** A community goes by its most influential channel. */
	groupName = (id: number, most = 22): string => {
		if (id < 0) return m.nmNetLoose();
		const lead = this.byId.get(this.map.communities[id]?.lead ?? -1);
		return lead ? m.nmNetCommunityAround({ name: shorten(lead.name, most) }) : m.nmNetCommunity();
	};

	/** The channels that what was typed fits to, best known first. */
	readonly found = $derived.by(() => {
		if (!this.typed.trim()) return [];
		const wanted = { ...NO_FILTERS, text: this.typed };
		return this.nodes
			.filter((node) => matches(node, wanted))
			.sort((a, b) => b.influence - a.influence || a.id - b.id);
	});

	/** Channels that stay in full colour while the rest steps back; null when nothing does. */
	readonly lit = $derived.by((): Set<number> | null => {
		if (this.found.length) return new Set(this.found.map((node) => node.id));
		if (this.picked) {
			const id = this.picked.id;
			const { incoming, outgoing } = this.partners!;
			return new Set([id, ...[...incoming, ...outgoing, ...this.routed].map((entry) => entry.id)]);
		}
		if (this.page === 'chain') return this.chain ? new Set(this.chain.ids) : null;
		if (this.page === 'groups' && this.group != null)
			return new Set(
				this.shown.filter((node) => node.community === this.group).map((node) => node.id)
			);
		if (this.page === 'ask') return new Set(this.answers[this.ask].map((entry) => entry.id));
		return null;
	});

	/** Only a ranking stands out, nothing was picked: the rest of the map stays close. */
	readonly ranking = $derived(this.page === 'ask' && !this.picked && !this.found.length);

	/** Numbers on the bubbles: places in a ranking or steps of a chain. */
	readonly places = $derived.by((): Map<number, number> => {
		if (this.typed.trim() || this.picked) return new Map();
		const ids =
			this.page === 'chain'
				? (this.chain?.ids ?? [this.from, this.to].filter((id) => id != null))
				: this.page === 'ask'
					? this.answers[this.ask].map((entry) => entry.id)
					: [];
		return new Map(ids.map((id, i) => [id, i + 1]));
	});

	/** The channel whose links are drawn: the one pointed at, else the picked one. */
	readonly active = $derived(this.over ?? this.picked?.id ?? null);

	#line(edge: NetworkEdge, kind: LinkKind, step = 0): MapLink | null {
		const [from, to, weight] = edge;
		const a = this.byId.get(from);
		const b = this.byId.get(to);
		if (!a || !b) return null;
		const d = linkPath({ x: a.x, y: a.y, r: this.r(from) }, { x: b.x, y: b.y, r: this.r(to) });
		if (!d) return null;
		const share = kind === 'route' ? 0.12 : Math.sqrt(weight / this.heaviest);
		return { key: `${kind}-${from}-${to}`, from, to, kind, share, d, step };
	}

	/** Links that stand out, with their direction. */
	readonly strong = $derived.by((): MapLink[] => {
		const id = this.active;
		const lines: (MapLink | null)[] = [];
		if (id != null) {
			const heavy = this.links
				.filter(([from, to]) => from === id || to === id)
				.toSorted((a, b) => b[2] - a[2])
				.slice(0, MAX_STRONG);
			for (const edge of heavy) lines.push(this.#line(edge, edge[1] === id ? 'in' : 'out'));
			for (const edge of this.routes)
				if ((edge[0] === id || edge[1] === id) && this.shownIds.has(edge[0]))
					lines.push(this.#line(edge, 'route'));
		} else if (this.page === 'chain' && this.chain) {
			this.chain.steps.forEach(({ from, to, forth, back }, i) => {
				if (forth) lines.push(this.#line([from, to, forth, 0], 'chain', i));
				if (back) lines.push(this.#line([to, from, back, 0], 'chain', i));
			});
		}
		return lines.filter((line) => line !== null);
	});

	/** Channels at the other end of those links. */
	readonly touched = $derived(new Set(this.strong.flatMap((line) => [line.from, line.to])));

	// ── What people do ──

	/** Shows a channel. From a list the map goes there; on the map it stays put. */
	pick(id: number | null, { fly = false } = {}) {
		this.typed = '';
		if (id != null && !this.byId.has(id)) return;
		// While two channels are being chosen, the map fills in what is missing.
		if (id != null && !fly && this.page === 'chain' && !this.picked && this.missing) {
			this.connect(this.from ?? id, this.from != null && this.from !== id ? id : this.to);
			return;
		}
		if (!this.picked) this.#before = this.at ? { ids: null, spot: this.at } : this.goal;
		this.channel = id;
		if (this.page === 'filters') this.page = 'ask';
		if (id == null) return;
		// A channel that was filtered away would leave its panel over an empty spot.
		if (!this.shownIds.has(id)) this.filters = { ...NO_FILTERS };
		if (fly) this.view = 'map';
		this.goal = { ids: [id], gentle: !fly, most: 2.4 };
	}

	/** Opens a question; the map shows all of it. */
	question(id: QuestionId) {
		this.channel = null;
		this.page = 'ask';
		this.ask = id;
		this.view = 'map';
		this.goal = { ids: null };
	}

	/** Opens the list of communities, or one of them. */
	community(id: number | null) {
		this.channel = null;
		this.page = 'groups';
		this.group = id;
		this.view = 'map';
		const members = this.communities.find((summary) => summary.id === id)?.members;
		this.goal = { ids: members?.map((node) => node.id) ?? null, most: 3 };
	}

	/** Connects two channels, or starts with one of them. */
	connect(from: number | null, to: number | null) {
		this.channel = null;
		this.page = 'chain';
		this.from = from;
		this.to = to === from ? null : to;
		this.way = 0;
		this.view = 'map';
		this.goal = { ids: this.chain?.ids ?? null, most: 2.4 };
	}

	/** Another chain between the same two. */
	other(step: number) {
		const count = this.chains.length;
		if (count < 2) return;
		this.way = (this.way + step + count) % count;
		this.goal = { ids: this.chain!.ids, most: 2.4 };
	}

	/** Back from a channel to what was open before. The map goes back as well, unless it was
	 *  moved by hand since then or should `stay`. */
	back({ stay = false } = {}) {
		this.channel = null;
		if (!stay && !this.at && this.#before) this.goal = { ...this.#before };
		this.#before = null;
	}

	/** The next or previous question, community or chain. */
	walk(step: number) {
		if (this.picked) return;
		const turn = <T>(list: readonly T[], current: T) =>
			list[(list.indexOf(current) + step + list.length) % list.length];
		if (this.page === 'ask' && this.questions.length) this.question(turn(this.questions, this.ask));
		else if (this.page === 'groups' && this.group != null)
			this.community(
				turn(
					this.communities.map((summary) => summary.id),
					this.group
				)
			);
		else if (this.page === 'chain') this.other(step);
	}

	// ── The address ──

	/** Opens what an address stands for, and only that. */
	enter(params: Pick<URLSearchParams, 'get'>) {
		const place = readPlace(params, this.map);
		this.page = 'ask';
		this.ask = START.ask;
		this.channel = this.group = this.from = this.to = this.over = null;
		this.typed = '';
		this.goal = { ids: null };
		this.view = place.view;
		this.filters = place.filters;
		this.least = this.steps.includes(place.least) ? place.least : START.least;
		this.sizeChoice = place.size;
		this.color = place.color;
		if (this.questions.includes(place.ask)) this.ask = place.ask;
		if (place.group != null) this.community(place.group);
		else if (place.from != null || place.to != null) this.connect(place.from, place.to);
		if (place.channel != null) this.pick(place.channel, { fly: true });
		this.view = place.view;
		this.at = place.at;
		if (place.at) this.goal = { ids: null, spot: place.at };
	}

	readonly place = $derived<NetworkPlace>({
		view: this.view,
		ask: this.page === 'ask' || this.page === 'filters' ? this.ask : START.ask,
		channel: this.channel,
		group: this.page === 'groups' ? this.group : null,
		from: this.page === 'chain' ? this.from : null,
		to: this.page === 'chain' ? this.to : null,
		filters: this.filters,
		least: this.least,
		size: this.sizeChoice,
		color: this.color,
		at: this.at
	});
}
