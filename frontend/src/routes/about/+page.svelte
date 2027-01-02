<script lang="ts">
	import { page } from '$app/state';
	import IconArrowDown from '~icons/lucide/arrow-down';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconArrowUpRight from '~icons/lucide/arrow-up-right';
	import IconBadgeCheck from '~icons/lucide/badge-check';
	import IconChevronDown from '~icons/lucide/chevron-down';
	import IconChevronRight from '~icons/lucide/chevron-right';
	import IconCodeXml from '~icons/lucide/code-xml';
	import IconFlask from '~icons/lucide/flask-conical';
	import IconLink from '~icons/lucide/link';
	import FollowPost from '#lib/about/FollowPost.svelte';
	import { channelOf, editionFor, FLAGSHIP, nameOf, placeOf } from '#lib/about/network.js';
	import { ABOUT_STORY } from '#lib/aboutStory.js';
	import { countup } from '#lib/countup.js';
	import LoadingImage from '#lib/LoadingImage.svelte';
	import PageShell from '#lib/PageShell.svelte';
	import { contentLang, localeState } from '#lib/locale.svelte.js';
	import { keepInUrl } from '#lib/navigate.js';
	import { pauseOffscreen } from '#lib/offscreen.js';
	import { m } from '#lib/paraglide/messages.js';
	import { CHANNELS } from '#lib/projects.js';
	import { REACH } from '#lib/reach.js';
	import { revealing } from '#lib/reveal.js';
	import SeoHead from '#lib/SeoHead.svelte';
	import { copyText } from '#lib/toast.svelte.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const story = $derived(ABOUT_STORY[contentLang(localeState.value)]);
	const reach = $derived(data.reach);
	const NUMBERS: Record<string, string> = { de: 'de-DE', uk: 'uk-UA' };
	const numberLocale = $derived(NUMBERS[localeState.value] ?? 'en-GB');
	const fmt = (value: number) => value.toLocaleString(numberLocale);
	const asOf = $derived(
		new Date(reach.asOf).toLocaleString(numberLocale, {
			dateStyle: 'medium',
			...(reach.live ? { timeStyle: 'short' } : {})
		})
	);
	const reportDate = $derived(
		new Date(REACH.asOf).toLocaleDateString(numberLocale, { dateStyle: 'medium' })
	);
	// The German channel's share of the network, and how much it grew since the dated report.
	const share = $derived(reach.network ? Math.round((reach.flagship / reach.network) * 100) : 0);
	const restOfNetwork = $derived(Math.max(0, reach.network - reach.flagship));
	const sinceReport = $derived(reach.live ? Math.max(0, reach.flagship - REACH.subscribers) : 0);
	// Every Telegram channel, largest first; those without a known count keep their order at the end.
	const channelRows = $derived(
		CHANNELS.filter((channel) => !channel.url)
			.map((channel) => ({
				channel,
				subscribers:
					reach.channels.find((entry) => entry.username === channel.username)?.subscribers ?? 0
			}))
			.sort((a, b) => b.subscribers - a.subscribers)
	);
	const maxChannel = $derived(Math.max(1, channelRows[0].subscribers));
	const experts = $derived([
		m.aboutExpertFinance(),
		m.aboutExpertDefence(),
		m.aboutExpertIT(),
		m.aboutExpertPolitics()
	]);
	/** The edition in the language of the page. */
	const home = $derived(placeOf(channelOf(editionFor(localeState.value, undefined))!));

	// A shared address opens with the channel somebody picked, at the place where it is shown.
	let chosen = $state(channelOf(page.url.searchParams.get('channel'))?.username ?? '');
	$effect(() => (chosen ? keepInUrl({ channel: [chosen, ''] }, 'about-network') : undefined));

	const HERO_BUTTON =
		'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[rgb(46_197_255/0.35)] px-5 text-sm font-bold text-[#e6f6ff] transition-[background-color,filter,scale] duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-[3px] focus-visible:outline-[#8fe3ff] motion-reduce:transition-none motion-reduce:active:scale-100';
</script>

{#key localeState.value}
	<SeoHead title={m.aboutTitle()} description={m.aboutDescription()} path="/about" />

	<PageShell width="reading">
		<section
			use:pauseOffscreen
			class="relative overflow-hidden motion-safe:animate-[about-rise_.55s_ease-out_both] motion-reduce:animate-none rounded-3xl border border-line bg-[#06142a] text-[#e6f6ff] shadow-xl"
		>
			<div
				class="h-1.5 w-full bg-[linear-gradient(90deg,var(--accent),var(--strong),var(--accent),var(--ink),var(--accent))] bg-[length:300%_100%] motion-safe:animate-[about-flow_14s_ease-in-out_infinite] motion-reduce:animate-none"
				aria-hidden="true"
			></div>
			<svg
				class="pointer-events-none origin-center motion-safe:animate-[about-orbit_48s_linear_infinite] motion-reduce:animate-none absolute -top-56 -right-56 size-[560px] text-[#2ec5ff] opacity-25"
				viewBox="0 0 560 560"
				aria-hidden="true"
			>
				{#each [80, 150, 220, 280] as r (r)}
					<circle cx="280" cy="280" {r} fill="none" stroke="currentColor" stroke-width="1.5" />
				{/each}
				<path d="M280 280 L280 0 A280 280 0 0 1 478 82 Z" fill="currentColor" opacity=".15" />
			</svg>
			<div class="relative p-6 sm:p-10">
				<div class="flex items-center gap-4">
					<LoadingImage
						src="/img/channels/{FLAGSHIP}.webp"
						alt=""
						width="56"
						height="56"
						loading="eager"
						fetchpriority="high"
						class="size-14 rounded-full shadow-2xl ring-4 ring-[#2ec5ff]/40"
					/>
					<div>
						<div class="text-xs font-bold tracking-[0.2em] text-[#2ec5ff] uppercase">
							MilitärNews
						</div>
						<div class="mt-1 text-sm text-[#9fb6c9]">{home.handle}</div>
					</div>
				</div>
				<h1
					class="mt-7 font-display text-[clamp(1.75rem,1.1rem_+_3.4vw,3rem)] font-extrabold leading-[1.2] tracking-[-0.02em] text-balance"
				>
					{story.headline}
				</h1>
				<p class="mt-4 max-w-2xl text-lg leading-relaxed text-[#9fb6c9]">{story.lead}</p>

				<div class="mt-7 flex flex-wrap items-center gap-3">
					<a
						class={[
							HERO_BUTTON,
							'border-transparent bg-[#2ec5ff] text-[#04152b] hover:brightness-110'
						]}
						href={home.href}
						target="_blank"
						rel="noopener noreferrer"
					>
						{m.aboutStatsCta()}
						<IconArrowUpRight class="size-4" aria-hidden="true" />
					</a>
					<a class={[HERO_BUTTON, 'hover:bg-[rgb(46_197_255/0.14)]']} href="#about-network">
						{m.aboutFindChannel()}
						<IconArrowDown class="size-4" aria-hidden="true" />
					</a>
					<button
						type="button"
						class={[HERO_BUTTON, 'w-11 px-0 hover:bg-[rgb(46_197_255/0.14)]']}
						aria-label={m.docsCopyLink()}
						title={m.docsCopyLink()}
						onclick={() => copyText(window.location.href, m.docsLinkCopied(), m.toastCopyFailed())}
					>
						<IconLink class="size-4" aria-hidden="true" />
					</button>
				</div>
			</div>
		</section>

		<nav class="mt-4 border-y border-line py-[0.15rem]" aria-label={m.aboutOnThisPage()}>
			<ul class="flex flex-wrap gap-x-[1.1rem] gap-y-0 text-sm">
				{#each [['about-who', m.aboutWhoTitle()], ['about-work', m.aboutWorkTitle()], ['about-network', m.aboutNetworkTitle()], ['about-why', m.aboutWhyTitle()], ['about-reach', m.aboutReach()], ['about-additional', m.aboutAdditionalTitle()]] as [anchor, label] (anchor)}
					<li>
						<a
							class="inline-flex min-h-11 min-w-11 items-center text-muted underline decoration-transparent underline-offset-[0.25em] transition-[color,text-decoration-color] duration-150 hover:text-strong hover:decoration-current motion-reduce:transition-none"
							href="#{anchor}">{label}</a
						>
					</li>
				{/each}
			</ul>
		</nav>

		<section
			class="mt-5 scroll-mt-20 rounded-2xl border border-line bg-card px-[1.1rem] py-5 transition-[border-color,box-shadow] duration-200 hover:border-[color-mix(in_srgb,var(--accent)_20%,var(--line))] hover:shadow-[0_4px_20px_color-mix(in_srgb,var(--bg)_30%,transparent)] motion-reduce:transition-none sm:p-8"
			id="about-who"
			{@attach revealing({ y: 20 })}
		>
			<div class="flex items-baseline gap-3">
				<span
					class="font-mono text-[0.72rem] font-extrabold tracking-[0.12em] text-accent"
					aria-hidden="true">01</span
				>
				<h2 class="text-xl font-extrabold text-strong">{m.aboutWhoTitle()}</h2>
			</div>
			{#each story.who as paragraph, index (index)}
				<p class="mt-2 leading-relaxed text-muted">{paragraph}</p>
			{/each}
			<ul class="mt-5 flex flex-wrap gap-2" aria-label={m.aboutExpertsTitle()}>
				{#each experts as expert (expert)}
					<li class="rounded-full bg-page-2 px-3 py-1 text-xs font-bold text-strong">
						{expert}
					</li>
				{/each}
			</ul>
		</section>

		<section
			class="mt-5 scroll-mt-20 rounded-2xl border border-line bg-card px-[1.1rem] py-5 transition-[border-color,box-shadow] duration-200 hover:border-[color-mix(in_srgb,var(--accent)_20%,var(--line))] hover:shadow-[0_4px_20px_color-mix(in_srgb,var(--bg)_30%,transparent)] motion-reduce:transition-none sm:p-8"
			id="about-work"
			{@attach revealing({ y: 20 })}
		>
			<div class="flex items-baseline gap-3">
				<span
					class="font-mono text-[0.72rem] font-extrabold tracking-[0.12em] text-accent"
					aria-hidden="true">02</span
				>
				<h2 class="text-xl font-extrabold text-strong">{m.aboutWorkTitle()}</h2>
			</div>
			{#each story.what as paragraph, index (index)}
				<p class="mt-2 leading-relaxed text-muted">{paragraph}</p>
			{/each}
		</section>

		<section
			class="mt-5 scroll-mt-20 rounded-2xl border border-line bg-card px-[1.1rem] py-5 transition-[border-color,box-shadow] duration-200 hover:border-[color-mix(in_srgb,var(--accent)_20%,var(--line))] hover:shadow-[0_4px_20px_color-mix(in_srgb,var(--bg)_30%,transparent)] motion-reduce:transition-none sm:p-8"
			id="about-network"
			{@attach revealing({ y: 20 })}
		>
			<div class="flex items-baseline gap-3">
				<span
					class="font-mono text-[0.72rem] font-extrabold tracking-[0.12em] text-accent"
					aria-hidden="true">03</span
				>
				<h2 class="text-xl font-extrabold text-strong">{m.aboutNetworkTitle()}</h2>
			</div>
			<p class="mt-[0.35rem] max-w-[46rem] text-[0.9rem] leading-[1.6] text-muted">
				{m.aboutNetworkText({ count: CHANNELS.length })}
			</p>
			<FollowPost bind:chosen reach={reach.channels} format={fmt} />
		</section>

		<section
			class="mt-5 scroll-mt-20 rounded-2xl border border-line bg-card px-[1.1rem] py-5 transition-[border-color,box-shadow] duration-200 hover:border-[color-mix(in_srgb,var(--accent)_20%,var(--line))] hover:shadow-[0_4px_20px_color-mix(in_srgb,var(--bg)_30%,transparent)] motion-reduce:transition-none sm:p-8"
			id="about-why"
			{@attach revealing({ y: 20 })}
		>
			<div class="flex items-baseline gap-3">
				<span
					class="font-mono text-[0.72rem] font-extrabold tracking-[0.12em] text-accent"
					aria-hidden="true">04</span
				>
				<h2 class="text-xl font-extrabold text-strong">{m.aboutWhyTitle()}</h2>
			</div>
			{#each story.why as paragraph, index (index)}
				<p class="mt-2 leading-relaxed text-muted">{paragraph}</p>
			{/each}
			<p class="mt-4 rounded-xl bg-page-2 px-4 py-3 text-sm font-semibold text-strong">
				{m.aboutWhyText()}
			</p>
		</section>

		<section
			class="mt-5 scroll-mt-20 rounded-2xl border border-line bg-card px-[1.1rem] py-5 transition-[border-color,box-shadow] duration-200 hover:border-[color-mix(in_srgb,var(--accent)_20%,var(--line))] hover:shadow-[0_4px_20px_color-mix(in_srgb,var(--bg)_30%,transparent)] motion-reduce:transition-none sm:p-8"
			id="about-reach"
			{@attach revealing({ y: 20 })}
		>
			<div class="flex items-baseline gap-3">
				<span
					class="font-mono text-[0.72rem] font-extrabold tracking-[0.12em] text-accent"
					aria-hidden="true">05</span
				>
				<h2 class="text-xl font-extrabold text-strong">{m.aboutReach()}</h2>
			</div>
			<div
				class="relative mt-4 overflow-hidden rounded-[1.25rem] bg-[radial-gradient(circle_at_100%_0%,rgb(46_197_255/0.18),transparent_42%),#06142a] text-[#e6f6ff] shadow-[0_14px_40px_rgb(4_12_26/0.35)]"
				use:pauseOffscreen
			>
				<div
					class="h-1 w-full bg-[linear-gradient(90deg,var(--accent),var(--strong),var(--accent),var(--ink),var(--accent))] bg-[length:300%_100%] motion-safe:animate-[about-flow_14s_ease-in-out_infinite] motion-reduce:animate-none"
					aria-hidden="true"
				></div>
				<div class="px-[1.25rem] pt-[1.1rem] pb-[1.25rem] sm:px-7 sm:pt-6 sm:pb-7">
					<div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
						<p
							class="flex items-center gap-[0.45rem] text-xs font-bold tracking-[0.12em] text-[#8fe3ff] uppercase"
						>
							{#if reach.live}
								<span
									class="size-[0.45rem] rounded-full bg-[#2ec5ff] shadow-[0_0_0_0_rgb(46_197_255/0.5)] motion-safe:animate-[reach-ping_2.2s_ease-out_infinite]"
									aria-hidden="true"
								></span>
							{/if}
							{reach.live ? m.aboutReachLive({ time: asOf }) : m.aboutReachSnapshot({ date: asOf })}
						</p>
						<a
							class="-my-3 inline-flex min-h-11 items-center gap-[0.3rem] text-[0.8125rem] font-bold text-[#9fb6c9] transition-colors duration-150 hover:text-[#e6f6ff] hover:underline hover:underline-offset-[0.2em] motion-reduce:transition-none"
							href="https://t.me/{FLAGSHIP}"
							target="_blank"
							rel="noopener noreferrer"
						>
							@{FLAGSHIP}
							<IconArrowUpRight class="size-3.5" aria-hidden="true" />
						</a>
					</div>

					<div class="mt-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
						<div class="min-w-0">
							<p
								class="bg-[linear-gradient(180deg,#f2fbff_15%,#8fe3ff_95%)] bg-clip-text font-display text-[clamp(2.2rem,9vw,3.2rem)] font-black leading-none text-transparent tabular-nums"
								use:countup={{ value: reach.flagship, format: fmt }}
							>
								{fmt(reach.flagship)}
							</p>
							<p class="mt-[0.35rem] text-xs font-bold tracking-[0.08em] text-[#9fb6c9] uppercase">
								{m.aboutReachSubscribers()}
							</p>
						</div>
						{#if sinceReport > 0}
							<p
								class="rounded-full border border-[rgb(46_197_255/0.32)] px-[0.65rem] py-1 text-xs font-bold text-[#8fe3ff]"
							>
								{m.aboutReachSince({ count: fmt(sinceReport), date: reportDate })}
							</p>
						{/if}
					</div>

					<div class="mt-4">
						<div
							class="flex h-[0.45rem] overflow-hidden rounded-full bg-[rgb(159_182_201/0.22)]"
							role="img"
							aria-label={m.aboutReachShareAria({
								flagship: fmt(reach.flagship),
								network: fmt(reach.network)
							})}
						>
							<span
								class="block h-full rounded-full bg-[linear-gradient(90deg,#2ec5ff,#8fe3ff)]"
								style:width="{share}%"
							></span>
						</div>
						<div class="mt-[0.4rem] flex justify-between gap-3 text-xs text-[#9fb6c9]">
							<span class="inline-flex items-center gap-[0.35rem]">
								<span class="size-[0.4rem] rounded-full bg-[#8fe3ff]" aria-hidden="true"></span>
								MilitärNews · {share}%
							</span>
							<span>{m.aboutReachOtherChannels()} · {fmt(restOfNetwork)}</span>
						</div>
					</div>

					<dl class="mt-[1.1rem] grid grid-cols-2 gap-[0.6rem]">
						<div
							class="min-w-0 rounded-xl border border-[rgb(46_197_255/0.16)] bg-[rgb(46_197_255/0.06)] px-3 py-[0.55rem]"
						>
							<dd
								class="text-[1.15rem] font-extrabold leading-[1.1] tabular-nums"
								use:countup={{ value: reach.network, format: fmt }}
							>
								{fmt(reach.network)}
							</dd>
							<dt class="mt-[0.1rem] text-xs text-[#9fb6c9]">{m.aboutNetworkSubscribers()}</dt>
						</div>
						<div
							class="min-w-0 rounded-xl border border-[rgb(46_197_255/0.16)] bg-[rgb(46_197_255/0.06)] px-3 py-[0.55rem]"
						>
							<dd
								class="text-[1.15rem] font-extrabold leading-[1.1] tabular-nums"
								use:countup={{ value: CHANNELS.length }}
							>
								{CHANNELS.length}
							</dd>
							<dt class="mt-[0.1rem] text-xs text-[#9fb6c9]">{m.aboutReachChannels()}</dt>
						</div>
					</dl>

					<details class="group mt-3 border-y border-[rgb(46_197_255/0.16)]">
						<summary
							class="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg text-sm font-bold text-[#8fe3ff] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-[-2px] focus-visible:outline-[#2ec5ff] [&::-webkit-details-marker]:hidden"
						>
							{m.aboutReachByChannel()}
							<IconChevronDown
								class="size-5 transition-transform duration-[180ms] group-open:rotate-180 motion-reduce:transition-none"
								aria-hidden="true"
							/>
						</summary>
						<ul class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-x-7 pb-2">
							{#each channelRows as { channel, subscribers } (channel.username)}
								<li>
									<a
										class="group/bar grid min-h-11 grid-cols-[minmax(0,7rem)_minmax(0,1fr)_auto] items-center gap-[0.6rem] text-[0.8125rem] focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-[-2px] focus-visible:outline-[#2ec5ff]"
										href={placeOf(channel).href}
										target="_blank"
										rel="noopener noreferrer"
									>
										<span
											class="text-[#e6f6ff] [overflow-wrap:anywhere] group-hover/bar:underline group-hover/bar:underline-offset-[0.2em]"
											>{nameOf(channel, localeState.value)}</span
										>
										<span
											class="h-[0.35rem] overflow-hidden rounded-full bg-[rgb(159_182_201/0.18)]"
											aria-hidden="true"
										>
											<span
												class="block h-full rounded-full bg-[#2ec5ff] opacity-80"
												style:width="{(subscribers / maxChannel) * 100}%"
											></span>
										</span>
										<span class="tabular-nums text-[#9fb6c9]"
											>{subscribers ? fmt(subscribers) : '–'}</span
										>
									</a>
								</li>
							{/each}
						</ul>
					</details>

					<div class="mt-[1.2rem] border-t border-[rgb(46_197_255/0.16)] pt-[0.9rem]">
						<p
							class="inline-flex items-center gap-[0.4rem] rounded-full bg-[rgb(46_197_255/0.14)] px-[0.65rem] py-[0.3rem] text-xs font-extrabold tracking-[0.06em] text-[#8fe3ff] uppercase"
						>
							<IconBadgeCheck class="size-4 shrink-0" aria-hidden="true" />
							{REACH.rank}
						</p>
						<p
							class="mt-[0.7rem] text-xs font-extrabold tracking-[0.14em] text-[#8fe3ff] uppercase"
						>
							{m.aboutReportTitle()}
						</p>
						<dl class="mt-[0.55rem] grid grid-cols-2 gap-x-3 gap-y-[0.6rem] sm:grid-cols-4">
							{#each [{ label: m.aboutErr(), value: `${REACH.err}%` }, { label: m.aboutErr24(), value: `${REACH.err24}%` }, { label: m.aboutCitationIndex(), value: String(REACH.citationIndex) }, { label: m.aboutMentions(), value: fmt(REACH.mentions) }] as stat (stat.label)}
								<div>
									<dd class="text-[1.15rem] font-extrabold leading-[1.1] tabular-nums">
										{stat.value}
									</dd>
									<dt class="mt-[0.1rem] text-xs text-[#9fb6c9]">{stat.label}</dt>
								</div>
							{/each}
						</dl>
						<p class="mt-[0.7rem] text-xs leading-[1.55] text-[#9fb6c9]">{m.aboutErrHint()}</p>
						<p class="mt-[0.7rem] text-xs leading-[1.55] text-[#9fb6c9]">
							{m.aboutChannelsMentioning()}
							{REACH.mentioningChannels} · {m.aboutReportNote({ date: reportDate })}
						</p>
					</div>

					<a
						href="/newsmix/channel/@militaernews"
						class="mt-2 inline-flex min-h-11 items-center gap-[0.4rem] text-sm font-bold text-[#8fe3ff] transition-[gap] duration-[180ms] hover:gap-[0.6rem] hover:underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-[3px] focus-visible:outline-[#2ec5ff] motion-reduce:transition-none"
					>
						{m.aboutChannelStats()}
						<IconArrowRight class="size-4" aria-hidden="true" />
					</a>
				</div>
			</div>
		</section>

		<section
			class="mt-5 scroll-mt-20 rounded-2xl border border-line bg-card px-[1.1rem] py-5 transition-[border-color,box-shadow] duration-200 hover:border-[color-mix(in_srgb,var(--accent)_20%,var(--line))] hover:shadow-[0_4px_20px_color-mix(in_srgb,var(--bg)_30%,transparent)] motion-reduce:transition-none sm:p-8"
			id="about-additional"
			{@attach revealing({ y: 20 })}
		>
			<div class="flex items-baseline gap-3">
				<span
					class="font-mono text-[0.72rem] font-extrabold tracking-[0.12em] text-accent"
					aria-hidden="true">06</span
				>
				<h2 class="text-xl font-extrabold text-strong">{m.aboutAdditionalTitle()}</h2>
			</div>
			<p class="mt-[0.35rem] max-w-[46rem] text-[0.9rem] leading-[1.6] text-muted">
				{m.aboutAdditionalText()}
			</p>
			<div class="mt-4 grid gap-3 sm:grid-cols-2">
				<a
					href="/docs/mcp"
					class="group relative flex min-w-0 flex-col gap-[0.4rem] overflow-hidden rounded-[1.1rem] border border-line bg-[radial-gradient(circle_at_100%_0%,color-mix(in_srgb,var(--accent)_14%,transparent),transparent_55%),var(--bg-2)] p-[1.1rem] transition-[border-color,translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--accent)_45%,var(--line))] hover:shadow-[0_10px_28px_color-mix(in_srgb,var(--bg)_40%,transparent)] motion-reduce:transition-none after:pointer-events-none after:absolute after:-right-10 after:-bottom-16 after:size-36 after:rounded-full after:border after:border-dashed after:border-[color-mix(in_srgb,var(--accent)_30%,transparent)] after:transition-transform after:duration-[400ms] hover:after:rotate-45 hover:after:scale-[1.15] motion-reduce:after:transition-none"
				>
					<span class="flex items-center justify-between gap-2">
						<span
							class="grid size-10 place-items-center rounded-[0.8rem] bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--accent)_25%,transparent)]"
						>
							<IconCodeXml class="size-5" aria-hidden="true" />
						</span>
						<span
							class="shrink-0 text-accent transition-transform duration-200 group-hover:translate-x-[3px] motion-reduce:transition-none"
							><IconChevronRight class="size-5" aria-hidden="true" /></span
						>
					</span>
					<span class="mt-[0.35rem] text-[1.05rem] font-extrabold text-strong"
						>{m.aboutToolsHeading()}</span
					>
					<span class="text-sm leading-relaxed text-muted">{m.aboutDevToolsText()}</span>
				</a>
				<a
					href="/research"
					class="group relative flex min-w-0 flex-col gap-[0.4rem] overflow-hidden rounded-[1.1rem] border border-line bg-[radial-gradient(circle_at_100%_0%,color-mix(in_srgb,var(--accent)_14%,transparent),transparent_55%),var(--bg-2)] p-[1.1rem] transition-[border-color,translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--accent)_45%,var(--line))] hover:shadow-[0_10px_28px_color-mix(in_srgb,var(--bg)_40%,transparent)] motion-reduce:transition-none after:pointer-events-none after:absolute after:-right-10 after:-bottom-16 after:size-36 after:rounded-full after:border after:border-dashed after:border-[color-mix(in_srgb,var(--accent)_30%,transparent)] after:transition-transform after:duration-[400ms] hover:after:rotate-45 hover:after:scale-[1.15] motion-reduce:after:transition-none"
				>
					<span class="flex items-center justify-between gap-2">
						<span
							class="grid size-10 place-items-center rounded-[0.8rem] bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--accent)_25%,transparent)]"
						>
							<IconFlask class="size-5" aria-hidden="true" />
						</span>
						<span
							class="shrink-0 text-accent transition-transform duration-200 group-hover:translate-x-[3px] motion-reduce:transition-none"
							><IconChevronRight class="size-5" aria-hidden="true" /></span
						>
					</span>
					<span class="mt-[0.35rem] text-[1.05rem] font-extrabold text-strong"
						>{m.navResearch()}</span
					>
					<span class="text-sm leading-relaxed text-muted">{m.aboutResearchText()}</span>
				</a>
			</div>
		</section>
	</PageShell>
{/key}

<style>
	@keyframes -global-reach-ping {
		70% {
			box-shadow: 0 0 0 0.45rem rgb(46 197 255 / 0);
		}
		100% {
			box-shadow: 0 0 0 0 rgb(46 197 255 / 0);
		}
	}
</style>
