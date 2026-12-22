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
	import { contentLang, localeState } from '#lib/locale.svelte.js';
	import { keepInUrl } from '#lib/navigate.js';
	import { pauseOffscreen } from '#lib/offscreen.js';
	import { m } from '#lib/paraglide/messages.js';
	import { CHANNELS } from '#lib/projects.js';
	import { REACH } from '#lib/reach.js';
	import { revealing } from '#lib/reveal.js';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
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
</script>

{#key localeState.value}
	<SeoHead title={m.aboutTitle()} description={m.aboutDescription()} path="/about" />

	<main class="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
		<section
			use:pauseOffscreen
			class="about-rise relative overflow-hidden rounded-3xl border border-[var(--line)] bg-[#06142a] text-[#e6f6ff] shadow-xl"
		>
			<div class="about-ribbon h-1.5 w-full" aria-hidden="true"></div>
			<svg
				class="about-orbit pointer-events-none absolute -top-56 -right-56 size-[560px] text-[#2ec5ff] opacity-25"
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
						class="size-14 rounded-full shadow-2xl ring-4 ring-[#2ec5ff]/40"
					/>
					<div>
						<div class="text-xs font-bold tracking-[0.2em] text-[#2ec5ff] uppercase">
							MilitärNews
						</div>
						<div class="mt-1 text-sm text-[#9fb6c9]">{home.handle}</div>
					</div>
				</div>
				<h1 class="about-headline">{story.headline}</h1>
				<p class="mt-4 max-w-2xl text-lg leading-relaxed text-[#9fb6c9]">{story.lead}</p>

				<div class="mt-7 flex flex-wrap items-center gap-3">
					<a class="hero-button is-main" href={home.href} target="_blank" rel="noopener noreferrer">
						{m.aboutStatsCta()}
						<IconArrowUpRight class="size-4" aria-hidden="true" />
					</a>
					<a class="hero-button" href="#about-network">
						{m.aboutFindChannel()}
						<IconArrowDown class="size-4" aria-hidden="true" />
					</a>
					<button
						type="button"
						class="hero-button is-round"
						aria-label={m.docsCopyLink()}
						title={m.docsCopyLink()}
						onclick={() => copyText(window.location.href, m.docsLinkCopied(), m.toastCopyFailed())}
					>
						<IconLink class="size-4" aria-hidden="true" />
					</button>
				</div>
			</div>
		</section>

		<nav class="about-toc" aria-label={m.aboutOnThisPage()}>
			<ul>
				{#each [['about-who', m.aboutWhoTitle()], ['about-work', m.aboutWorkTitle()], ['about-network', m.aboutNetworkTitle()], ['about-why', m.aboutWhyTitle()], ['about-reach', m.aboutReach()], ['about-additional', m.aboutAdditionalTitle()]] as [anchor, label] (anchor)}
					<li><a class="about-toc-link" href="#{anchor}">{label}</a></li>
				{/each}
			</ul>
		</nav>

		<section class="card-section" id="about-who" {@attach revealing({ y: 20 })}>
			<div class="section-head">
				<span class="section-index" aria-hidden="true">01</span>
				<h2>{m.aboutWhoTitle()}</h2>
			</div>
			{#each story.who as paragraph, index (index)}
				<p class="mt-2 leading-relaxed text-[var(--muted)]">{paragraph}</p>
			{/each}
			<ul class="mt-5 flex flex-wrap gap-2" aria-label={m.aboutExpertsTitle()}>
				{#each experts as expert (expert)}
					<li
						class="rounded-full bg-[var(--bg-2)] px-3 py-1 text-xs font-bold text-[var(--strong)]"
					>
						{expert}
					</li>
				{/each}
			</ul>
		</section>

		<section class="card-section" id="about-work" {@attach revealing({ y: 20 })}>
			<div class="section-head">
				<span class="section-index" aria-hidden="true">02</span>
				<h2>{m.aboutWorkTitle()}</h2>
			</div>
			{#each story.what as paragraph, index (index)}
				<p class="mt-2 leading-relaxed text-[var(--muted)]">{paragraph}</p>
			{/each}
		</section>

		<section class="card-section" id="about-network" {@attach revealing({ y: 20 })}>
			<div class="section-head">
				<span class="section-index" aria-hidden="true">03</span>
				<h2>{m.aboutNetworkTitle()}</h2>
			</div>
			<p class="section-intro">{m.aboutNetworkText({ count: CHANNELS.length })}</p>
			<FollowPost bind:chosen reach={reach.channels} format={fmt} />
		</section>

		<section class="card-section" id="about-why" {@attach revealing({ y: 20 })}>
			<div class="section-head">
				<span class="section-index" aria-hidden="true">04</span>
				<h2>{m.aboutWhyTitle()}</h2>
			</div>
			{#each story.why as paragraph, index (index)}
				<p class="mt-2 leading-relaxed text-[var(--muted)]">{paragraph}</p>
			{/each}
			<p
				class="mt-4 rounded-xl bg-[var(--bg-2)] px-4 py-3 text-sm font-semibold text-[var(--strong)]"
			>
				{m.aboutWhyText()}
			</p>
		</section>

		<section class="card-section" id="about-reach" {@attach revealing({ y: 20 })}>
			<div class="section-head">
				<span class="section-index" aria-hidden="true">05</span>
				<h2>{m.aboutReach()}</h2>
			</div>
			<div class="reach-panel" use:pauseOffscreen>
				<div class="about-ribbon h-1 w-full" aria-hidden="true"></div>
				<div class="reach-body">
					<div class="reach-head">
						<p class="reach-live">
							{#if reach.live}
								<span class="reach-dot" aria-hidden="true"></span>
							{/if}
							{reach.live ? m.aboutReachLive({ time: asOf }) : m.aboutReachSnapshot({ date: asOf })}
						</p>
						<a
							class="reach-source"
							href="https://t.me/{FLAGSHIP}"
							target="_blank"
							rel="noopener noreferrer"
						>
							@{FLAGSHIP}
							<IconArrowUpRight class="size-3.5" aria-hidden="true" />
						</a>
					</div>

					<div class="reach-hero">
						<div class="min-w-0">
							<p class="reach-hero-value" use:countup={{ value: reach.flagship, format: fmt }}>
								{fmt(reach.flagship)}
							</p>
							<p class="reach-hero-label">{m.aboutReachSubscribers()}</p>
						</div>
						{#if sinceReport > 0}
							<p class="reach-since">
								{m.aboutReachSince({ count: fmt(sinceReport), date: reportDate })}
							</p>
						{/if}
					</div>

					<div class="reach-share">
						<div
							class="reach-share-bar"
							role="img"
							aria-label={m.aboutReachShareAria({
								flagship: fmt(reach.flagship),
								network: fmt(reach.network)
							})}
						>
							<span style:width="{share}%"></span>
						</div>
						<div class="reach-share-legend">
							<span class="reach-legend-key">
								<span class="reach-legend-dot" aria-hidden="true"></span>
								MilitärNews · {share}%
							</span>
							<span>{m.aboutReachOtherChannels()} · {fmt(restOfNetwork)}</span>
						</div>
					</div>

					<dl class="reach-figures">
						<div class="reach-figure">
							<dd use:countup={{ value: reach.network, format: fmt }}>{fmt(reach.network)}</dd>
							<dt>{m.aboutNetworkSubscribers()}</dt>
						</div>
						<div class="reach-figure">
							<dd use:countup={{ value: CHANNELS.length }}>{CHANNELS.length}</dd>
							<dt>{m.aboutReachChannels()}</dt>
						</div>
					</dl>

					<details class="reach-all">
						<summary>
							{m.aboutReachByChannel()}
							<IconChevronDown class="reach-chevron size-5" aria-hidden="true" />
						</summary>
						<ul class="reach-bars">
							{#each channelRows as { channel, subscribers } (channel.username)}
								<li>
									<a href={placeOf(channel).href} target="_blank" rel="noopener noreferrer">
										<span class="reach-bar-name">{nameOf(channel, localeState.value)}</span>
										<span class="reach-bar-track" aria-hidden="true">
											<span style:width="{(subscribers / maxChannel) * 100}%"></span>
										</span>
										<span class="reach-bar-count">{subscribers ? fmt(subscribers) : '–'}</span>
									</a>
								</li>
							{/each}
						</ul>
					</details>

					<div class="reach-report">
						<p class="reach-rank">
							<IconBadgeCheck class="size-4 shrink-0" aria-hidden="true" />
							{REACH.rank}
						</p>
						<p class="reach-report-title">{m.aboutReportTitle()}</p>
						<dl class="reach-metrics">
							{#each [{ label: m.aboutErr(), value: `${REACH.err}%` }, { label: m.aboutErr24(), value: `${REACH.err24}%` }, { label: m.aboutCitationIndex(), value: String(REACH.citationIndex) }, { label: m.aboutMentions(), value: fmt(REACH.mentions) }] as stat (stat.label)}
								<div>
									<dd>{stat.value}</dd>
									<dt>{stat.label}</dt>
								</div>
							{/each}
						</dl>
						<p class="reach-note">{m.aboutErrHint()}</p>
						<p class="reach-note">
							{m.aboutChannelsMentioning()}
							{REACH.mentioningChannels} · {m.aboutReportNote({ date: reportDate })}
						</p>
					</div>

					<a href="/newsmix/channel/@militaernews" class="reach-link">
						{m.aboutChannelStats()}
						<IconArrowRight class="size-4" aria-hidden="true" />
					</a>
				</div>
			</div>
		</section>

		<section class="card-section" id="about-additional" {@attach revealing({ y: 20 })}>
			<div class="section-head">
				<span class="section-index" aria-hidden="true">06</span>
				<h2>{m.aboutAdditionalTitle()}</h2>
			</div>
			<p class="section-intro">{m.aboutAdditionalText()}</p>
			<div class="mt-4 grid gap-3 sm:grid-cols-2">
				<a href="/docs/mcp" class="extra-card group">
					<span class="extra-head">
						<span class="extra-icon">
							<IconCodeXml class="size-5" aria-hidden="true" />
						</span>
						<span class="extra-chevron"><IconChevronRight class="size-5" aria-hidden="true" /></span
						>
					</span>
					<span class="extra-title">{m.aboutToolsHeading()}</span>
					<span class="text-sm leading-relaxed text-[var(--muted)]">{m.aboutDevToolsText()}</span>
				</a>
				<a href="/research" class="extra-card group">
					<span class="extra-head">
						<span class="extra-icon">
							<IconFlask class="size-5" aria-hidden="true" />
						</span>
						<span class="extra-chevron"><IconChevronRight class="size-5" aria-hidden="true" /></span
						>
					</span>
					<span class="extra-title">{m.navResearch()}</span>
					<span class="text-sm leading-relaxed text-[var(--muted)]">{m.aboutResearchText()}</span>
				</a>
			</div>
		</section>

		<SiteFooter />
	</main>
{/key}

<style>
	.about-headline {
		margin-top: 1.75rem;
		font-family: var(--font-display);
		font-size: clamp(1.75rem, 1.1rem + 3.4vw, 3rem);
		font-weight: 800;
		line-height: 1.2;
		letter-spacing: -0.02em;
		text-wrap: balance;
	}
	.hero-button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		border: 1px solid rgb(46 197 255 / 0.35);
		border-radius: 999px;
		padding: 0 1.25rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: #e6f6ff;
		transition:
			background-color 150ms ease,
			filter 150ms ease,
			transform 150ms ease;
	}
	.hero-button:hover {
		background: rgb(46 197 255 / 0.14);
	}
	.hero-button:active {
		transform: scale(0.97);
	}
	.hero-button:focus-visible {
		outline: 2px solid #8fe3ff;
		outline-offset: 3px;
	}
	.hero-button.is-main {
		border-color: transparent;
		background: #2ec5ff;
		color: #04152b;
	}
	.hero-button.is-main:hover {
		filter: brightness(1.1);
	}
	.hero-button.is-round {
		width: 2.75rem;
		padding: 0;
	}
	.card-section {
		margin-top: 1.25rem;
		border-radius: 1rem;
		border: 1px solid var(--line);
		background: var(--card);
		padding: 1.25rem 1.1rem;
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease;
	}
	.card-section:hover {
		border-color: color-mix(in srgb, var(--accent) 20%, var(--line));
		box-shadow: 0 4px 20px color-mix(in srgb, var(--bg) 30%, transparent);
	}
	.card-section h2 {
		font-size: 1.25rem;
		font-weight: 800;
		color: var(--strong);
	}
	.card-section {
		scroll-margin-top: 5rem;
	}
	.section-head {
		display: flex;
		align-items: baseline;
		gap: 0.75rem;
	}
	.section-index {
		font-family: var(--font-mono, ui-monospace, monospace);
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.12em;
		color: var(--accent);
	}
	.section-intro {
		margin-top: 0.35rem;
		max-width: 46rem;
		font-size: 0.9rem;
		line-height: 1.6;
		color: var(--muted);
	}
	.about-toc {
		margin-top: 1rem;
		border-block: 1px solid var(--line);
		padding-block: 0.15rem;
	}
	.about-toc ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0 1.1rem;
		font-size: 0.875rem;
	}
	.about-toc-link {
		display: inline-flex;
		min-width: 2.75rem;
		min-height: 2.75rem;
		align-items: center;
		color: var(--muted);
		text-decoration: underline;
		text-decoration-color: transparent;
		text-underline-offset: 0.25em;
		transition:
			color 150ms ease,
			text-decoration-color 150ms ease;
	}
	.about-toc-link:hover {
		color: var(--strong);
		text-decoration-color: currentcolor;
	}
	.extra-card {
		position: relative;
		display: flex;
		min-width: 0;
		flex-direction: column;
		gap: 0.4rem;
		overflow: hidden;
		border-radius: 1.1rem;
		border: 1px solid var(--line);
		background:
			radial-gradient(
				circle at 100% 0%,
				color-mix(in srgb, var(--accent) 14%, transparent),
				transparent 55%
			),
			var(--bg-2);
		padding: 1.1rem;
		transition:
			border-color 200ms ease,
			transform 200ms ease,
			box-shadow 200ms ease;
	}
	.extra-card::after {
		content: '';
		position: absolute;
		right: -2.5rem;
		bottom: -4rem;
		width: 9rem;
		height: 9rem;
		border-radius: 999px;
		border: 1px dashed color-mix(in srgb, var(--accent) 30%, transparent);
		pointer-events: none;
		transition: transform 400ms ease;
	}
	.extra-card:hover {
		border-color: color-mix(in srgb, var(--accent) 45%, var(--line));
		transform: translateY(-2px);
		box-shadow: 0 10px 28px color-mix(in srgb, var(--bg) 40%, transparent);
	}
	.extra-card:hover::after {
		transform: rotate(45deg) scale(1.15);
	}
	.extra-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.extra-icon {
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 0.8rem;
		background: color-mix(in srgb, var(--accent) 16%, transparent);
		color: var(--accent);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 25%, transparent);
	}
	.extra-chevron {
		flex-shrink: 0;
		color: var(--accent);
		transition: transform 200ms ease;
	}
	.extra-card:hover .extra-chevron {
		transform: translateX(3px);
	}
	.extra-title {
		margin-top: 0.35rem;
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--strong);
	}
	.reach-panel {
		position: relative;
		margin-top: 1rem;
		overflow: hidden;
		border-radius: 1.25rem;
		background:
			radial-gradient(circle at 100% 0%, rgb(46 197 255 / 0.18), transparent 42%), #06142a;
		color: #e6f6ff;
		box-shadow: 0 14px 40px rgb(4 12 26 / 0.35);
	}
	.reach-body {
		padding: 1.1rem 1.25rem 1.25rem;
	}
	.reach-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 0.5rem 0.75rem;
	}
	.reach-live {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: #8fe3ff;
	}
	.reach-dot {
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 999px;
		background: #2ec5ff;
		box-shadow: 0 0 0 0 rgb(46 197 255 / 0.5);
		animation: reach-ping 2.2s ease-out infinite;
	}
	.reach-source {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.3rem;
		margin-block: -0.75rem;
		font-size: 0.8125rem;
		font-weight: 700;
		color: #9fb6c9;
		transition: color 150ms ease;
	}
	.reach-source:hover {
		color: #e6f6ff;
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.reach-hero {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 0.5rem 1rem;
		margin-top: 1rem;
	}
	.reach-hero-value {
		font-family: var(--font-display);
		font-size: clamp(2.2rem, 9vw, 3.2rem);
		font-weight: 900;
		line-height: 1;
		font-variant-numeric: tabular-nums;
		background: linear-gradient(180deg, #f2fbff 15%, #8fe3ff 95%);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
	}
	.reach-hero-label {
		margin-top: 0.35rem;
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #9fb6c9;
	}
	.reach-since {
		border: 1px solid rgb(46 197 255 / 0.32);
		border-radius: 999px;
		padding: 0.25rem 0.65rem;
		font-size: 0.75rem;
		font-weight: 700;
		color: #8fe3ff;
	}
	.reach-share {
		margin-top: 1rem;
	}
	.reach-share-bar {
		display: flex;
		overflow: hidden;
		height: 0.45rem;
		border-radius: 999px;
		background: rgb(159 182 201 / 0.22);
	}
	.reach-share-bar > span {
		display: block;
		height: 100%;
		border-radius: 999px;
		background: linear-gradient(90deg, #2ec5ff, #8fe3ff);
	}
	.reach-share-legend {
		display: flex;
		justify-content: space-between;
		gap: 0.75rem;
		margin-top: 0.4rem;
		font-size: 0.75rem;
		color: #9fb6c9;
	}
	.reach-legend-key {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}
	.reach-legend-dot {
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 999px;
		background: #8fe3ff;
	}
	.reach-figures {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.6rem;
		margin-top: 1.1rem;
	}
	.reach-figure {
		min-width: 0;
		border: 1px solid rgb(46 197 255 / 0.16);
		border-radius: 0.75rem;
		background: rgb(46 197 255 / 0.06);
		padding: 0.55rem 0.75rem;
	}
	.reach-figure dd {
		font-size: 1.15rem;
		font-weight: 800;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
	}
	.reach-figure dt {
		margin-top: 0.1rem;
		font-size: 0.75rem;
		color: #9fb6c9;
	}
	.reach-all {
		margin-top: 0.75rem;
		border-block: 1px solid rgb(46 197 255 / 0.16);
	}
	.reach-all > summary {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: #8fe3ff;
		cursor: pointer;
		list-style: none;
	}
	.reach-all > summary::-webkit-details-marker {
		display: none;
	}
	.reach-all > summary:focus-visible,
	.reach-bars a:focus-visible {
		border-radius: 0.5rem;
		outline: 2px solid #2ec5ff;
		outline-offset: -2px;
	}
	.reach-all :global(.reach-chevron) {
		transition: transform 180ms ease;
	}
	.reach-all[open] :global(.reach-chevron) {
		transform: rotate(180deg);
	}
	.reach-bars {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));
		column-gap: 1.75rem;
		padding-bottom: 0.5rem;
	}
	.reach-bars a {
		display: grid;
		min-height: 2.75rem;
		grid-template-columns: minmax(0, 7rem) minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.6rem;
		font-size: 0.8125rem;
	}
	.reach-bar-name {
		overflow-wrap: anywhere;
		color: #e6f6ff;
	}
	.reach-bars a:hover .reach-bar-name {
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.reach-bar-track {
		overflow: hidden;
		height: 0.35rem;
		border-radius: 999px;
		background: rgb(159 182 201 / 0.18);
	}
	.reach-bar-track > span {
		display: block;
		height: 100%;
		border-radius: 999px;
		background: #2ec5ff;
		opacity: 0.8;
	}
	.reach-bar-count {
		font-variant-numeric: tabular-nums;
		color: #9fb6c9;
	}
	.reach-report {
		margin-top: 1.2rem;
		border-top: 1px solid rgb(46 197 255 / 0.16);
		padding-top: 0.9rem;
	}
	.reach-rank {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		border-radius: 999px;
		background: rgb(46 197 255 / 0.14);
		padding: 0.3rem 0.65rem;
		font-size: 0.75rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #8fe3ff;
	}
	.reach-report-title {
		margin-top: 0.7rem;
		font-size: 0.75rem;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: #8fe3ff;
	}
	.reach-metrics {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.6rem 0.75rem;
		margin-top: 0.55rem;
	}
	.reach-metrics dd {
		font-size: 1.15rem;
		font-weight: 800;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
	}
	.reach-metrics dt {
		margin-top: 0.1rem;
		font-size: 0.75rem;
		color: #9fb6c9;
	}
	.reach-note {
		margin-top: 0.7rem;
		font-size: 0.75rem;
		line-height: 1.55;
		color: #9fb6c9;
	}
	.reach-link {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.4rem;
		margin-top: 0.5rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: #8fe3ff;
		transition: gap 180ms ease;
	}
	.reach-link:hover {
		gap: 0.6rem;
		text-decoration: underline;
	}
	.reach-link:focus-visible {
		outline: 2px solid #2ec5ff;
		outline-offset: 3px;
		border-radius: 0.25rem;
	}
	@keyframes reach-ping {
		70% {
			box-shadow: 0 0 0 0.45rem rgb(46 197 255 / 0);
		}
		100% {
			box-shadow: 0 0 0 0 rgb(46 197 255 / 0);
		}
	}
	@media (min-width: 640px) {
		.reach-body {
			padding: 1.5rem 1.75rem 1.75rem;
		}
		.reach-metrics {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.reach-dot {
			animation: none;
		}
		.reach-link,
		.reach-all :global(.reach-chevron) {
			transition: none;
		}
	}
	@media (min-width: 640px) {
		.card-section {
			padding: 2rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.card-section,
		.hero-button {
			transition: none;
		}
	}
</style>
