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

<div class="@container/follow mt-4">
	<FilterChips
		bind:value={kind}
		options={kinds}
		label={m.aboutGroups()}
		onpick={(id) => pick(last[id] ?? CHANNELS.find((entry) => entry.kind === id)!.username)}
	/>
	<div
		class="mt-[0.9rem] grid gap-5 @min-[38rem]/follow:grid-cols-[minmax(0,16.5rem)_minmax(0,1fr)] @min-[38rem]/follow:grid-rows-[auto_1fr] @min-[38rem]/follow:gap-x-7 @min-[38rem]/follow:[grid-template-areas:'picks_way'_'else_way']"
	>
		<fieldset
			class="flex min-w-0 flex-wrap content-start gap-2 @min-[38rem]/follow:[grid-area:picks]"
		>
			<legend class="sr-only">{m.aboutChannel()}</legend>
			<p class="mb-1 w-full text-sm leading-[1.5] text-muted text-pretty">
				{#if kind === 'language'}
					{m.aboutGroupLanguageText({ count: editions })}
				{:else if kind === 'feed'}
					{m.aboutGroupFeedText()}
				{:else}
					{m.aboutGroupSpecialText()}
				{/if}
			</p>
			{#each CHANNELS.filter((entry) => entry.kind === kind) as entry (entry.username)}
				{const isPicked = $derived(picked === entry.username)}
				{const isReached = $derived(reached(entry.username))}
				<label
					class={[
						'inline-flex min-h-11 cursor-pointer items-center rounded-full border bg-card px-[0.95rem] text-sm font-bold text-strong [transition:border-color_200ms_ease,background-color_150ms_ease,box-shadow_150ms_ease,opacity_180ms_ease,translate_180ms_ease,scale_180ms_ease] hover:border-accent active:scale-[0.96] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-solid has-[:focus-visible]:outline-offset-[3px] has-[:focus-visible]:outline-accent motion-reduce:transition-none',
						isPicked || isReached ? 'border-accent' : 'border-line',
						isPicked && 'bg-accent-soft shadow-[0_0_0_1px_var(--accent)]',
						'motion-safe:starting:translate-y-[5px] motion-safe:starting:opacity-0'
					]}
				>
					<input
						type="radio"
						name="about-channel"
						value={entry.username}
						class="sr-only"
						checked={isPicked}
						onchange={() => pick(entry.username)}
					/>
					{nameOf(entry, localeState.value)}
				</label>
			{/each}
			{#if byBrowser}<p class="w-full text-sm leading-[1.5] text-muted text-pretty">
					{m.aboutBrowserLanguage()}
				</p>{/if}
		</fieldset>

		<div
			class="min-w-0 rounded-[1.25rem] border border-line bg-[radial-gradient(circle_at_100%_0%,color-mix(in_srgb,var(--accent)_14%,transparent),transparent_55%),var(--bg-2)] p-4 @min-[38rem]/follow:[grid-area:way]"
			{@attach whenSeen}
		>
			{#if stops.length}
				<div class="-mt-[0.35rem] mb-2 flex items-center justify-between gap-3">
					<h3 class="text-[0.9375rem] font-extrabold text-strong">{m.aboutRoute()}</h3>
					<button
						type="button"
						class="-mr-2 inline-flex min-h-11 flex-none items-center gap-[0.4rem] rounded-full px-3 text-[0.8125rem] font-bold text-accent transition-colors duration-150 hover:bg-accent-soft motion-reduce:hidden"
						onclick={run}
					>
						<IconReplay class="size-4" aria-hidden="true" />
						{m.aboutRouteAgain()}
					</button>
				</div>
			{/if}
			{#key picked}
				<ol>
					{#each stops as stop, index (stop)}
						{const about = $derived(STOPS[stop])}
						<li class="relative grid grid-cols-[2.5rem_minmax(0,1fr)] gap-[0.8rem] pb-[1.1rem]">
							<span
								class={[
									'grid size-10 place-items-center rounded-full border bg-card [transition:border-color_200ms_ease,color_200ms_ease,scale_240ms_cubic-bezier(0.3,1.6,0.6,1)] motion-reduce:transition-none',
									passed > index
										? 'border-accent text-accent'
										: 'border-line text-muted motion-safe:scale-[0.88]'
								]}><about.icon class="size-5" aria-hidden="true" /></span
							>
							<span
								class="absolute top-[2.6rem] bottom-[0.1rem] left-[calc(1.25rem_-_4px)] w-2 overflow-hidden before:absolute before:inset-x-[3px] before:inset-y-0 before:rounded-full before:bg-line before:content-['']"
								aria-hidden="true"
							>
								<i
									class={[
										"absolute inset-0 before:absolute before:inset-x-[3px] before:inset-y-0 before:rounded-full before:bg-accent before:content-[''] after:absolute after:bottom-0 after:left-0 after:size-2 after:rounded-full after:bg-accent after:content-[''] motion-safe:[transition:translate_440ms_cubic-bezier(0.45,0,0.4,1)] motion-reduce:transition-none",
										passed > index ? 'translate-y-0' : '-translate-y-[101%]'
									]}
								></i>
							</span>
							<div
								class={[
									'pt-[0.15rem] transition-opacity duration-[240ms] motion-reduce:transition-none',
									passed > index ? 'opacity-100' : 'opacity-50'
								]}
							>
								<strong class="text-[0.9375rem] font-extrabold text-strong">{about.title()}</strong>
								<p class="mt-[0.1rem] text-sm leading-[1.5] text-muted text-pretty">
									{about.text()}
								</p>
								{#if stop === 'translate' && edition}
									<p
										class="mt-[0.45rem] inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-card px-[0.7rem] py-[0.35rem]"
									>
										<span lang="de">{EDITIONS[FLAGSHIP].sample}</span>
										<IconArrowRight class="size-3.5" aria-hidden="true" />
										<b
											class={[
												'font-extrabold text-strong [transition:opacity_220ms_ease_160ms,translate_220ms_ease_160ms] motion-reduce:transition-none',
												passed > index
													? 'translate-x-0 opacity-100'
													: '-translate-x-[6px] opacity-0'
											]}
											lang={edition.code}
											dir="auto">{edition.sample}</b
										>
									</p>
								{/if}
							</div>
						</li>
					{/each}
					<li
						class={[
							'grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-[0.85rem] gap-y-3 rounded-[1.1rem] border bg-card p-[0.9rem] transition-[border-color,box-shadow] duration-[240ms] motion-reduce:transition-none',
							arrived ? 'border-accent shadow-[0_0_0_4px_var(--accent-soft)]' : 'border-line'
						]}
					>
						<LoadingImage
							src="/img/channels/{picked}.webp"
							alt=""
							width="48"
							height="48"
							class="size-12 rounded-full object-cover"
						/>
						<div>
							<p class="flex flex-wrap items-baseline gap-x-2 gap-y-0 text-sm text-muted">
								<strong class="text-[1.0625rem] font-extrabold text-strong">{name}</strong>
								{#if edition && edition.own !== name}
									<span lang={edition.code} dir="auto">{edition.own}</span>
								{/if}
							</p>
							<p
								class="flex flex-wrap gap-x-3 gap-y-0 text-[0.8125rem] text-muted [overflow-wrap:anywhere]"
							>
								<span>{place.handle}</span>
								{#if figures?.subscribers}
									<span>{m.aboutSubscriberCount({ count: format(figures.subscribers) })}</span>
								{/if}
								{#if figures?.err}
									<span>{m.aboutViewRate({ rate: format(figures.err) })}</span>
								{/if}
							</p>
						</div>
						{#if note}<p class="col-span-full text-sm leading-[1.5] text-ink text-pretty">
								{note}
							</p>{/if}
						<a
							class="col-span-full inline-flex min-h-11 items-center justify-center gap-[0.4rem] rounded-full bg-accent px-4 py-2 text-center text-sm font-bold leading-[1.25] text-accent-ink transition-[filter,scale] duration-150 hover:brightness-[1.08] active:scale-[0.98]"
							href={place.href}
							target="_blank"
							rel="noopener noreferrer"
						>
							{place.instagram ? m.aboutOpenInstagram() : m.nmOpenTelegram()}
							<IconArrowUpRight class="size-4" aria-hidden="true" />
						</a>
					</li>
				</ol>
			{/key}
		</div>

		<div class="@min-[38rem]/follow:[grid-area:else]">
			<h3 class="text-[0.9375rem] font-extrabold text-strong">{m.aboutElsewhere()}</h3>
			<ul class="mt-2 flex flex-wrap gap-2">
				{#each elsewhere as entry (entry.href)}
					<li>
						<a
							href={entry.href}
							target="_blank"
							rel="noopener noreferrer"
							class="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-[0.95rem] text-sm font-bold text-strong transition-colors duration-150 hover:border-accent motion-reduce:transition-none"
						>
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
