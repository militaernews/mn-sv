<script lang="ts">
	/** Pick a channel and watch a post travel to it, stop by stop. It shows what the languages,
	 *  the regional feeds and the specials have in common, and where they differ. */
	import { onMount, untrack, type Component } from 'svelte';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconArrowUpRight from '~icons/lucide/arrow-up-right';
	import IconInbox from '~icons/lucide/inbox';
	import IconLanguages from '~icons/lucide/languages';
	import IconMapPin from '~icons/lucide/map-pin';
	import IconReplay from '~icons/lucide/rotate-ccw';
	import IconRss from '~icons/lucide/rss';
	import IconSearchCheck from '~icons/lucide/search-check';
	import IconSend from '~icons/lucide/send';
	import IconInstagram from '~icons/simple-icons/instagram';
	import IconX from '~icons/simple-icons/x';
	import FilterChips from '#lib/FilterChips.svelte';
	import LoadingImage from '#lib/LoadingImage.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { CHANNELS } from '#lib/projects.js';
	import {
		channelOf,
		EDITIONS,
		editionFor,
		FLAGSHIP,
		nameOf,
		placeOf,
		stopsTo,
		type Kind,
		type Stop
	} from './network.js';

	interface Props {
		/** The channel the reader chose; empty as long as the page chose for them. */
		chosen: string;
		reach: { username: string; subscribers: number | null; err?: number | null }[];
		format: (value: number) => string;
	}
	let { chosen = $bindable(), reach, format }: Props = $props();

	const STOPS: Record<Stop, { icon: Component; title: () => string; text: () => string }> = {
		collect: { icon: IconInbox, title: m.aboutStopCollect, text: m.aboutStopCollectText },
		check: { icon: IconSearchCheck, title: m.aboutStopCheck, text: m.aboutStopCheckText },
		german: { icon: IconSend, title: m.aboutStopGerman, text: m.aboutStopGermanText },
		translate: { icon: IconLanguages, title: m.aboutStopTranslate, text: m.aboutStopTranslateText },
		follow: { icon: IconRss, title: m.aboutStopFollow, text: m.aboutStopFollowText },
		into: { icon: IconLanguages, title: m.aboutStopInto, text: m.aboutStopIntoText },
		sort: { icon: IconMapPin, title: m.aboutStopSort, text: m.aboutStopSortText }
	};
	const kinds = (['language', 'feed', 'special'] as const).map((id) => ({
		id,
		label: { language: m.aboutGroupLanguage, feed: m.aboutGroupFeed, special: m.aboutGroupSpecial }[
			id
		](),
		count: CHANNELS.filter((entry) => entry.kind === id).length
	}));
	const editions = kinds[0].count;
	const elsewhere = [
		...CHANNELS.filter((entry) => entry.x).map((entry) => ({
			icon: IconX,
			where: m.aboutXTitle(),
			handle: `@${entry.x}`,
			href: `https://x.com/${entry.x}`
		})),
		...CHANNELS.filter((entry) => placeOf(entry).instagram).map((entry) => ({
			icon: IconInstagram,
			where: m.aboutInstagramTitle(),
			...placeOf(entry)
		}))
	];

	const first = untrack(() => channelOf(chosen)) ?? channelOf(editionFor('en', undefined))!;
	let picked = $state(first.username);
	let kind = $state<Kind>(first.kind);
	/** The page picked the language the browser is set to. */
	let byBrowser = $state(false);
	/** The last choice of each kind, so going back to a kind finds it again. */
	const last: Partial<Record<Kind, string>> = { [first.kind]: first.username };

	const channel = $derived(channelOf(picked)!);
	const stops = $derived(stopsTo(channel));
	const place = $derived(placeOf(channel));
	const name = $derived(nameOf(channel, localeState.value));
	const edition = $derived(EDITIONS[picked]);
	const figures = $derived(reach.find((entry) => entry.username === picked));
	const note = $derived.by(() => {
		if (picked === FLAGSHIP) return m.aboutNoteGerman({ count: editions - 1 });
		if (channel.kind === 'language') return m.aboutNoteEdition();
		if (channel.kind === 'feed') return m.aboutNoteFeed();
		if (picked === 'blog_itisinteresting') return m.aboutNoteTech();
		return place.instagram ? m.aboutInstagramText() : '';
	});

	/** How many stops the post has left behind. All of them unless a run is on. */
	let passed = $state(Infinity);
	const arrived = $derived(passed > stops.length);
	/** The other languages get the post too: the German channel first, the rest together. */
	const reached = (username: string) =>
		edition !== undefined &&
		picked !== FLAGSHIP &&
		username !== picked &&
		(username === FLAGSHIP ? passed > stops.indexOf('german') : arrived);

	const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
	let timer: ReturnType<typeof setTimeout> | undefined;
	function run() {
		clearTimeout(timer);
		if (!stops.length || still()) {
			passed = Infinity;
			return;
		}
		passed = 0;
		const step = () => {
			passed += 1;
			if (passed <= stops.length) timer = setTimeout(step, 460);
		};
		timer = setTimeout(step, 160);
	}

	function pick(username: string) {
		chosen = picked = username;
		kind = channelOf(username)!.kind;
		last[kind] = username;
		byBrowser = false;
		run();
	}

	/** The first run waits until the way is on the screen. */
	function whenSeen(node: HTMLElement) {
		if (still()) return;
		passed = 0;
		const observer = new IntersectionObserver(
			(entries) => {
				if (!entries.some((entry) => entry.isIntersecting)) return;
				observer.disconnect();
				if (!passed) run();
			},
			{ threshold: 0.3 }
		);
		observer.observe(node);
		return () => observer.disconnect();
	}

	onMount(() => {
		if (!channelOf(chosen)) {
			// The server knows neither the language of the page nor the one of the browser.
			picked = last.language = editionFor(localeState.value, navigator.language);
			byBrowser = picked !== editionFor(localeState.value, undefined);
		}
		return () => clearTimeout(timer);
	});
</script>

<div class="follow">
	<FilterChips
		bind:value={kind}
		options={kinds}
		label={m.aboutGroups()}
		onpick={(id) => pick(last[id] ?? CHANNELS.find((entry) => entry.kind === id)!.username)}
	/>
	<div class="halves">
		<fieldset class="picks">
			<legend class="sr-only">{m.aboutChannel()}</legend>
			<p class="kind-text">
				{#if kind === 'language'}
					{m.aboutGroupLanguageText({ count: editions })}
				{:else if kind === 'feed'}
					{m.aboutGroupFeedText()}
				{:else}
					{m.aboutGroupSpecialText()}
				{/if}
			</p>
			{#each CHANNELS.filter((entry) => entry.kind === kind) as entry (entry.username)}
				<label
					class={[
						'pick',
						picked === entry.username && 'is-on',
						reached(entry.username) && 'is-reached'
					]}
				>
					<input
						type="radio"
						name="about-channel"
						value={entry.username}
						class="sr-only"
						checked={picked === entry.username}
						onchange={() => pick(entry.username)}
					/>
					{nameOf(entry, localeState.value)}
				</label>
			{/each}
			{#if byBrowser}<p class="hint">{m.aboutBrowserLanguage()}</p>{/if}
		</fieldset>

		<div class="way" {@attach whenSeen}>
			{#if stops.length}
				<div class="way-head">
					<h3>{m.aboutRoute()}</h3>
					<button type="button" onclick={run}>
						<IconReplay class="size-4" aria-hidden="true" />
						{m.aboutRouteAgain()}
					</button>
				</div>
			{/if}
			{#key picked}
				<ol>
					{#each stops as stop, index (stop)}
						{const about = $derived(STOPS[stop])}
						<li class={['stop', passed > index && 'is-passed']}>
							<span class="mark"><about.icon class="size-5" aria-hidden="true" /></span>
							<span class="leg" aria-hidden="true"><i></i></span>
							<div class="told">
								<strong>{about.title()}</strong>
								<p>{about.text()}</p>
								{#if stop === 'translate' && edition}
									<p class="sample">
										<span lang="de">{EDITIONS[FLAGSHIP].sample}</span>
										<IconArrowRight class="size-3.5" aria-hidden="true" />
										<b lang={edition.code} dir="auto">{edition.sample}</b>
									</p>
								{/if}
							</div>
						</li>
					{/each}
					<li class={['end', arrived && 'is-passed']}>
						<LoadingImage
							src="/img/channels/{picked}.webp"
							alt=""
							width="48"
							height="48"
							class="size-12 rounded-full object-cover"
						/>
						<div class="end-text">
							<p class="end-name">
								<strong>{name}</strong>
								{#if edition && edition.own !== name}
									<span lang={edition.code} dir="auto">{edition.own}</span>
								{/if}
							</p>
							<p class="end-facts">
								<span>{place.handle}</span>
								{#if figures?.subscribers}
									<span>{m.aboutSubscriberCount({ count: format(figures.subscribers) })}</span>
								{/if}
								{#if figures?.err}
									<span>{m.aboutViewRate({ rate: format(figures.err) })}</span>
								{/if}
							</p>
						</div>
						{#if note}<p class="note">{note}</p>{/if}
						<a class="open" href={place.href} target="_blank" rel="noopener noreferrer">
							{place.instagram ? m.aboutOpenInstagram() : m.nmOpenTelegram()}
							<IconArrowUpRight class="size-4" aria-hidden="true" />
						</a>
					</li>
				</ol>
			{/key}
		</div>

		<div class="else">
			<h3>{m.aboutElsewhere()}</h3>
			<ul>
				{#each elsewhere as entry (entry.href)}
					<li>
						<a href={entry.href} target="_blank" rel="noopener noreferrer">
							<entry.icon class="size-4 shrink-0" aria-hidden="true" />
							<span class="sr-only">{entry.where}:</span>
							{entry.handle}
						</a>
					</li>
				{/each}
			</ul>
		</div>
	</div>
</div>

<style>
	.follow {
		container: follow / inline-size;
		margin-top: 1rem;
	}
	.halves {
		display: grid;
		gap: 1.25rem;
		margin-top: 0.9rem;
	}
	@container follow (inline-size > 38rem) {
		.halves {
			grid-template: 'picks way' auto 'else way' 1fr / minmax(0, 16.5rem) minmax(0, 1fr);
			column-gap: 1.75rem;
		}
		.picks {
			grid-area: picks;
		}
		.way {
			grid-area: way;
		}
		.else {
			grid-area: else;
		}
	}

	.picks {
		display: flex;
		min-width: 0;
		flex-wrap: wrap;
		align-content: flex-start;
		gap: 0.5rem;
	}
	.kind-text,
	.hint {
		width: 100%;
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--muted);
		text-wrap: pretty;
	}
	.kind-text {
		margin-bottom: 0.25rem;
	}
	.pick {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding: 0 0.95rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
		cursor: pointer;
		transition:
			border-color 200ms ease,
			background-color 150ms ease,
			box-shadow 150ms ease,
			opacity 180ms ease,
			transform 180ms ease;
	}
	.pick:hover,
	.pick.is-reached {
		border-color: var(--accent);
	}
	.pick:active {
		transform: scale(0.96);
	}
	.pick.is-on {
		border-color: var(--accent);
		background: var(--accent-soft);
		box-shadow: 0 0 0 1px var(--accent);
	}
	.pick:has(:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 3px;
	}

	.way {
		min-width: 0;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		background:
			radial-gradient(
				circle at 100% 0%,
				color-mix(in srgb, var(--accent) 14%, transparent),
				transparent 55%
			),
			var(--bg-2);
		padding: 1rem;
	}
	.way-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		margin-block: -0.35rem 0.5rem;
	}
	h3 {
		font-size: 0.9375rem;
		font-weight: 800;
		color: var(--strong);
	}
	.way-head button {
		display: inline-flex;
		min-height: 2.75rem;
		flex: none;
		align-items: center;
		gap: 0.4rem;
		border-radius: 999px;
		padding: 0 0.75rem;
		margin-right: -0.5rem;
		font-size: 0.8125rem;
		font-weight: 700;
		color: var(--accent);
		transition: background-color 150ms ease;
	}
	.way-head button:hover {
		background: var(--accent-soft);
	}

	.stop {
		position: relative;
		display: grid;
		grid-template-columns: 2.5rem minmax(0, 1fr);
		gap: 0.8rem;
		padding-bottom: 1.1rem;
	}
	.mark {
		display: grid;
		width: 2.5rem;
		height: 2.5rem;
		place-items: center;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		color: var(--muted);
		transition:
			border-color 200ms ease,
			color 200ms ease,
			transform 240ms cubic-bezier(0.3, 1.6, 0.6, 1);
	}
	/* The way to the next stop. The post slides down inside it, so only a transform moves. */
	.leg {
		position: absolute;
		top: 2.6rem;
		bottom: 0.1rem;
		left: calc(1.25rem - 4px);
		width: 8px;
		overflow: hidden;
	}
	.leg::before,
	.leg i::before {
		position: absolute;
		inset: 0 3px;
		border-radius: 999px;
		background: var(--line);
		content: '';
	}
	.leg i {
		position: absolute;
		inset: 0;
		transform: translateY(-101%);
		transition: transform 440ms cubic-bezier(0.45, 0, 0.4, 1);
	}
	.leg i::before {
		background: var(--accent);
	}
	.leg i::after {
		position: absolute;
		bottom: 0;
		left: 0;
		width: 8px;
		height: 8px;
		border-radius: 999px;
		background: var(--accent);
		content: '';
	}
	.told {
		padding-top: 0.15rem;
		opacity: 0.5;
		transition: opacity 240ms ease;
	}
	strong {
		font-size: 0.9375rem;
		font-weight: 800;
		color: var(--strong);
	}
	.told p {
		margin-top: 0.1rem;
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--muted);
		text-wrap: pretty;
	}
	.told .sample {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.5rem;
		margin-top: 0.45rem;
		border-radius: 0.75rem;
		background: var(--card);
		padding: 0.35rem 0.7rem;
	}
	.sample b {
		font-weight: 800;
		color: var(--strong);
		opacity: 0;
		transform: translateX(-6px);
		transition:
			opacity 220ms ease 160ms,
			transform 220ms ease 160ms;
	}
	.is-passed .mark {
		border-color: var(--accent);
		color: var(--accent);
	}
	.is-passed .leg i,
	.is-passed .sample b {
		transform: none;
	}
	.is-passed .told,
	.is-passed .sample b {
		opacity: 1;
	}

	.end {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 0.75rem 0.85rem;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		padding: 0.9rem;
		transition:
			border-color 240ms ease,
			box-shadow 240ms ease;
	}
	.end.is-passed {
		border-color: var(--accent);
		box-shadow: 0 0 0 4px var(--accent-soft);
	}
	.end-name {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.5rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.end-name strong {
		font-size: 1.0625rem;
	}
	.end-facts {
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.75rem;
		font-size: 0.8125rem;
		color: var(--muted);
		overflow-wrap: anywhere;
	}
	.note {
		grid-column: 1 / -1;
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--ink);
		text-wrap: pretty;
	}
	.open {
		display: inline-flex;
		min-height: 2.75rem;
		grid-column: 1 / -1;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		border-radius: 999px;
		background: var(--accent);
		padding: 0.5rem 1rem;
		font-size: 0.875rem;
		font-weight: 700;
		line-height: 1.25;
		text-align: center;
		color: var(--accent-ink);
		transition:
			filter 150ms ease,
			transform 150ms ease;
	}
	.open:hover {
		filter: brightness(1.08);
	}
	.open:active {
		transform: scale(0.98);
	}

	.else ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.5rem;
	}
	.else a {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0 0.95rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	.else a:hover {
		border-color: var(--accent);
	}

	@media (prefers-reduced-motion: no-preference) {
		.pick {
			@starting-style {
				opacity: 0;
				transform: translateY(5px);
			}
		}
		.stop:not(.is-passed) .mark {
			transform: scale(0.88);
		}
	}
	/* Without motion everything has arrived already, so there is nothing to show again. */
	@media (prefers-reduced-motion: reduce) {
		.way-head button {
			display: none;
		}
		.mark,
		.leg i,
		.told,
		.sample b,
		.end,
		.pick {
			transition: none;
		}
	}
</style>
