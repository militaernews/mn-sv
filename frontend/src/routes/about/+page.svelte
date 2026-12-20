<script lang="ts">
	import LoadingImage from '#lib/LoadingImage.svelte';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconChevronRight from '~icons/lucide/chevron-right';
	import IconDove from '~icons/fluent-emoji/dove';
	import IconArrowUpRight from '~icons/lucide/arrow-up-right';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import IconRss from '~icons/lucide/rss';
	import IconBadgeCheck from '~icons/lucide/badge-check';
	import IconLanguages from '~icons/lucide/languages';
	import IconSend from '~icons/lucide/send';
	import IconCodeXml from '~icons/lucide/code-xml';
	import IconFlask from '~icons/lucide/flask-conical';
	import IconX from '~icons/simple-icons/x';
	import IconInstagram from '~icons/simple-icons/instagram';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { reveal } from '#lib/reveal.js';
	import { countup } from '#lib/countup.js';
	import { pauseOffscreen } from '#lib/offscreen.js';
	import { m } from '#lib/paraglide/messages.js';
	import { contentLang, localeState } from '#lib/locale.svelte.js';
	import { ABOUT_STORY } from '#lib/aboutStory.js';
	import { REACH } from '#lib/reach.js';
	import { CHANNELS } from '#lib/projects.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const lang = $derived(contentLang(localeState.value));
	let copied = $state(false);

	async function copyLink() {
		try {
			await navigator.clipboard.writeText(window.location.href);
			copied = true;
			setTimeout(() => (copied = false), 1800);
		} catch {}
	}
	const story = $derived(ABOUT_STORY[lang]);
	const reach = $derived(data.reach);
	const numberLocale = $derived(lang === 'de' ? 'de-DE' : 'en-GB');
	const fmt = (value: number) => value.toLocaleString(numberLocale);
	const stats = $derived(new Map(reach.channels.map((channel) => [channel.username, channel])));
	const onX = CHANNELS.filter((channel) => channel.x);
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
	// Channels with a sampled subscriber count, largest first; in snapshot mode only the flagship has one.
	const channelRows = $derived(
		reach.channels
			.filter((channel) => (channel.subscribers ?? 0) > 0)
			.map((channel) => ({
				username: channel.username,
				subscribers: channel.subscribers ?? 0,
				name:
					CHANNELS.find((entry) => entry.username === channel.username)?.language[lang] ??
					channel.username
			}))
			.sort((a, b) => b.subscribers - a.subscribers)
	);
	const maxChannel = $derived(Math.max(1, ...channelRows.map((row) => row.subscribers)));
	const steps = $derived([
		{ label: m.aboutStep1(), icon: IconRss },
		{ label: m.aboutStep2(), icon: IconBadgeCheck },
		{ label: m.aboutStep3(), icon: IconLanguages },
		{ label: m.aboutStep4(), icon: IconSend }
	]);
	const experts = $derived([
		m.aboutExpertFinance(),
		m.aboutExpertDefence(),
		m.aboutExpertIT(),
		m.aboutExpertPolitics()
	]);
	// Telegram channels are listed with their counts; other platforms get their own sections.
	const telegram = CHANNELS.filter((channel) => !channel.url);
	const languages = telegram.filter((channel) => channel.kind === 'language');
	const topics = telegram.filter((channel) => channel.kind !== 'language');

	// The network as a constellation: the flagship in the hub, the language
	// channels on the outer ring, the topic feeds on the inner one.
	interface NetworkNode {
		channel: (typeof CHANNELS)[number];
		ring: 'language' | 'topic';
		key: string;
		x: number;
		y: number;
	}
	const RING_RADIUS = { language: 46, topic: 28 } as const;
	const hubChannel = CHANNELS.find((channel) => channel.username === 'MilitaerNews');
	// The hub already links the flagship, so it is not repeated on a ring.
	const ringLanguages = languages.filter((channel) => channel.username !== hubChannel?.username);
	const networkNodes: NetworkNode[] = $derived.by(() => {
		const place = (list: (typeof CHANNELS)[number][], ring: 'language' | 'topic', start: number) =>
			list.map((channel, index) => {
				const angle = start + (index / Math.max(1, list.length)) * Math.PI * 2;
				return {
					channel,
					ring,
					key: `${ring}-${channel.username}`,
					x: 50 + Math.cos(angle) * RING_RADIUS[ring],
					y: 50 + Math.sin(angle) * RING_RADIUS[ring]
				};
			});
		return [
			...place(ringLanguages, 'language', -Math.PI / 2),
			...place(topics, 'topic', -Math.PI / 2 + Math.PI / Math.max(1, topics.length))
		];
	});
	let hoveredNode = $state<string | null>(null);
	// Curved spokes: language edges bow one way, topic edges the other.
	const edgePath = (node: NetworkNode) => {
		const dx = node.x - 50;
		const dy = node.y - 50;
		const length = Math.hypot(dx, dy) || 1;
		const bend = node.ring === 'language' ? 9 : -7;
		const cx = (50 + node.x) / 2 - (dy / length) * bend;
		const cy = (50 + node.y) / 2 + (dx / length) * bend;
		return `M50 50 Q ${cx.toFixed(2)} ${cy.toFixed(2)} ${node.x.toFixed(2)} ${node.y.toFixed(2)}`;
	};
	// A deterministic star field gives the constellation some depth.
	const stars = Array.from({ length: 28 }, (_, index) => {
		const angle = index * 2.399963; // golden angle
		const radius = 14 + ((index * 37) % 38);
		return {
			x: 50 + Math.cos(angle) * radius,
			y: 50 + Math.sin(angle) * radius,
			r: 0.18 + (index % 4) * 0.09
		};
	});
	const onInstagram = CHANNELS.filter((channel) => channel.url?.includes('instagram.com'));
	const instagramHandle = (channel: (typeof CHANNELS)[number]) =>
		channel.url?.match(/instagram\.com\/([^/?#]+)/)?.[1] ?? channel.username;
	const channelHref = (channel: (typeof CHANNELS)[number]) => `https://t.me/${channel.username}`;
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
						src="/img/channels/MilitaerNews.webp"
						alt=""
						width="56"
						height="56"
						class="size-14 rounded-full shadow-2xl ring-4 ring-[#2ec5ff]/40"
					/>
					<div>
						<div class="text-xs font-bold tracking-[0.2em] text-[#2ec5ff] uppercase">
							MilitärNews
						</div>
						<div class="mt-1 text-sm text-[#9fb6c9]">@MilitaerNews</div>
					</div>
				</div>
				<h1
					class="mt-7 flex items-start gap-3 text-3xl leading-tight font-extrabold tracking-tight sm:text-5xl"
					style="font-family:var(--font-display)"
				>
					<IconDove class="mt-1 size-10 shrink-0 sm:size-12" aria-hidden="true" />
					<span>{story.headline}</span>
				</h1>
				<p class="mt-4 max-w-2xl text-lg leading-relaxed text-[#9fb6c9]">{story.lead}</p>

				<div class="mt-7 flex flex-wrap gap-3">
					<a
						href="https://t.me/MilitaerNews"
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex items-center gap-2 rounded-full bg-[#2ec5ff] px-5 py-2.5 text-sm font-bold text-[#04152b] transition hover:brightness-110"
					>
						{m.aboutStatsCta()}
						<IconArrowUpRight class="size-4" aria-hidden="true" />
					</a>
					<button
						type="button"
						onclick={copyLink}
						class="hidden items-center gap-2 rounded-full border border-[#2ec5ff]/30 px-5 py-2.5 text-sm font-bold text-[#9fb6c9] transition hover:bg-[#2ec5ff]/10 hover:text-[#e6f6ff] sm:inline-flex"
					>
						{#if copied}
							<IconCheck class="size-4" aria-hidden="true" />
							{m.docsLinkCopied()}
						{:else}
							<IconCopy class="size-4" aria-hidden="true" />
							{m.docsCopyLink()}
						{/if}
					</button>
				</div>
			</div>
		</section>

		<nav class="about-toc" aria-label={m.aboutOnThisPage()}>
			<ul>
				{#each [['about-who', m.aboutWhoTitle()], ['about-work', m.aboutWorkTitle()], ['about-why', m.aboutWhyTitle()], ['about-reach', m.aboutReach()], ['about-network', m.aboutNetworkTitle()], ['about-additional', m.aboutAdditionalTitle()]] as [anchor, label] (anchor)}
					<li><a class="about-toc-link" href="#{anchor}">{label}</a></li>
				{/each}
			</ul>
		</nav>

		<section class="card-section" id="about-who" use:reveal={{ y: 20 }}>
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

		<section class="card-section" id="about-work" use:reveal={{ y: 20 }}>
			<div class="section-head">
				<span class="section-index" aria-hidden="true">02</span>
				<h2>{m.aboutWorkTitle()}</h2>
			</div>
			<p class="mt-1 text-sm text-[var(--muted)]">{m.aboutWorkText()}</p>
			{#each story.what as paragraph, index (index)}
				<p class="mt-2 leading-relaxed text-[var(--muted)]">{paragraph}</p>
			{/each}
			<div class="workflow mt-6">
				{#each steps as step, index (step.label)}
					{const Icon = $derived(step.icon)}
					<div class="workflow-step">
						<span class="workflow-node">
							<Icon class="size-5" aria-hidden="true" />
						</span>
						<span class="workflow-text">
							<span class="workflow-index">0{index + 1}</span>
							<span class="workflow-label">{step.label}</span>
						</span>
					</div>
					{#if index < steps.length - 1}
						<span class="workflow-arrow" aria-hidden="true">
							<IconArrowRight class="size-4" />
						</span>
					{/if}
				{/each}
			</div>
		</section>

		<section class="card-section" id="about-why" use:reveal={{ y: 20 }}>
			<div class="section-head">
				<span class="section-index" aria-hidden="true">03</span>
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

		<section class="card-section" id="about-reach" use:reveal={{ y: 20 }}>
			<div class="section-head">
				<span class="section-index" aria-hidden="true">04</span>
				<h2>{m.aboutReach()}</h2>
			</div>
			<p class="section-intro">{m.aboutReachText()}</p>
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
							href="https://t.me/MilitaerNews"
							target="_blank"
							rel="noopener noreferrer">@MilitaerNews ↗</a
						>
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

					{#if channelRows.length > 1}
						<div class="reach-breakdown">
							<p class="reach-section-title">{m.aboutReachByChannel()}</p>
							<ul class="reach-bars">
								{#each channelRows as row (row.username)}
									<li>
										<a
											class="reach-bar-name"
											href="https://t.me/{row.username}"
											target="_blank"
											rel="noopener noreferrer">{row.name}</a
										>
										<span class="reach-bar-track" aria-hidden="true">
											<span style:width="{(row.subscribers / maxChannel) * 100}%"></span>
										</span>
										<span class="reach-bar-count">{fmt(row.subscribers)}</span>
									</li>
								{/each}
							</ul>
						</div>
					{/if}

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

		<section class="card-section" id="about-network" use:reveal={{ y: 20 }}>
			<div class="section-head">
				<span class="section-index" aria-hidden="true">05</span>
				<h2>{m.aboutNetworkTitle()}</h2>
			</div>
			<p class="section-intro">{m.aboutNetworkText()}</p>

			<div
				class="constellation mt-6"
				use:pauseOffscreen
				role="group"
				aria-label={m.aboutNetworkTitle()}
			>
				<svg
					class="constellation-lines"
					viewBox="0 0 100 100"
					preserveAspectRatio="none"
					aria-hidden="true"
				>
					<defs>
						<radialGradient id="constellation-glow">
							<stop offset="0%" stop-color="#2ec5ff" stop-opacity="0.3"></stop>
							<stop offset="100%" stop-color="#2ec5ff" stop-opacity="0"></stop>
						</radialGradient>
					</defs>
					<circle cx="50" cy="50" r="34" fill="url(#constellation-glow)"></circle>
					{#each stars as star, index (index)}
						<circle
							class="constellation-star"
							cx={star.x}
							cy={star.y}
							r={star.r}
							style:animation-delay="{index * 0.55}s"
						></circle>
					{/each}
					<g class="constellation-rings">
						<circle cx="50" cy="50" r={RING_RADIUS.language}></circle>
						<circle class="mid" cx="50" cy="50" r="36.5"></circle>
						<circle class="reverse" cx="50" cy="50" r={RING_RADIUS.topic}></circle>
					</g>
					{#each networkNodes as node (node.key)}
						<path
							d={edgePath(node)}
							class="constellation-edge"
							class:edge-language={node.ring === 'language'}
							class:edge-topic={node.ring === 'topic'}
							class:is-hot={hoveredNode === node.key}
							class:is-cold={hoveredNode != null && hoveredNode !== node.key}
							vector-effect="non-scaling-stroke"
						></path>
					{/each}
				</svg>

				{#if hubChannel}
					<a
						class="constellation-hub"
						href={channelHref(hubChannel)}
						target="_blank"
						rel="noopener noreferrer"
						aria-label="MilitärNews"
					>
						<span class="constellation-hub-rings" aria-hidden="true"></span>
						<span class="relative">
							<span
								class="absolute inset-0 -z-10 animate-ping rounded-full bg-[var(--accent)]/25 motion-reduce:animate-none"
							></span>
							<LoadingImage
								src="/img/channels/MilitaerNews.webp"
								alt=""
								width="64"
								height="64"
								class="size-16 rounded-full object-cover ring-2 ring-[var(--accent)] sm:size-20"
							/>
						</span>
					</a>
				{/if}

				{#each networkNodes as node (node.key)}
					{const count = $derived(stats.get(node.channel.username)?.subscribers)}
					{const rate = $derived(stats.get(node.channel.username)?.err)}
					<a
						href={channelHref(node.channel)}
						target="_blank"
						rel="noopener noreferrer"
						class="constellation-node"
						class:is-dimmed={hoveredNode != null && hoveredNode !== node.key}
						style:left="{node.x}%"
						style:top="{node.y}%"
						onpointerenter={() => (hoveredNode = node.key)}
						onpointerleave={() => (hoveredNode = null)}
						onfocus={() => (hoveredNode = node.key)}
						onblur={() => (hoveredNode = null)}
						aria-label="{node.channel.language[lang]}{count
							? ` · ${fmt(count)} ${m.aboutReachSubscribers()}`
							: ''}"
						title={rate ? m.aboutViewRate({ rate: rate.toLocaleString(numberLocale) }) : undefined}
					>
						<LoadingImage
							src="/img/channels/{node.channel.username}.webp"
							alt=""
							width="44"
							height="44"
							loading="lazy"
							class="size-8 rounded-full object-cover sm:size-11 {node.ring === 'language'
								? 'ring-2 ring-[var(--accent)]/50'
								: 'ring-2 ring-[var(--strong)]/30'}"
						/>
						<span class="constellation-label hidden sm:block">{node.channel.language[lang]}</span>
					</a>
				{/each}
			</div>

			<div class="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs">
				<span class="constellation-chip">
					<span class="size-2 rounded-full bg-[var(--accent)]"></span>
					{languages.length}
					{m.aboutLanguageCount()}
				</span>
				<span class="constellation-chip">
					<span class="size-2 rounded-full bg-[var(--strong)]"></span>
					{topics.length}
					{m.aboutFeedCount()}
				</span>
			</div>

			<div class="mt-8 grid gap-3 sm:grid-cols-2">
				{#if onInstagram.length}
					<article class="platform-panel" aria-labelledby="about-instagram">
						<h3 id="about-instagram" class="platform-title">
							<IconInstagram class="size-4" aria-hidden="true" />
							{m.aboutInstagramTitle()}
						</h3>
						<p class="mt-1 text-xs text-[var(--muted)]">{m.aboutInstagramText()}</p>
						<ul class="mt-3 grid gap-2">
							{#each onInstagram as channel (channel.username)}
								<li class="x-card">
									<LoadingImage
										src="/img/channels/{channel.username}.webp"
										alt=""
										width="40"
										height="40"
										loading="lazy"
										class="size-9 shrink-0 rounded-full object-cover"
									/>
									<div class="min-w-0 flex-1">
										<p class="truncate text-sm font-extrabold text-[var(--strong)]">
											{channel.language[lang]}
										</p>
										<p class="truncate text-xs text-[var(--muted)]">@{instagramHandle(channel)}</p>
									</div>
									<a
										href={channel.url}
										target="_blank"
										rel="noopener noreferrer"
										class="x-follow"
										aria-label="{m.aboutXFollow()} @{instagramHandle(channel)}"
									>
										{m.aboutXFollow()}
									</a>
								</li>
							{/each}
						</ul>
					</article>
				{/if}
				{#if onX.length}
					<article class="platform-panel" aria-labelledby="about-x">
						<h3 id="about-x" class="platform-title">
							<IconX class="size-4" aria-hidden="true" />
							{m.aboutXTitle()}
						</h3>
						<p class="mt-1 text-xs text-[var(--muted)]">{m.aboutXText()}</p>
						<ul class="mt-3 grid gap-2">
							{#each onX as channel (channel.x)}
								<li class="x-card">
									<LoadingImage
										src="/img/channels/{channel.username}.webp"
										alt=""
										width="40"
										height="40"
										loading="lazy"
										class="size-9 shrink-0 rounded-full object-cover"
									/>
									<div class="min-w-0 flex-1">
										<p class="truncate text-sm font-extrabold text-[var(--strong)]">
											MilitärNews · {channel.language[lang]}
										</p>
										<p class="truncate text-xs text-[var(--muted)]">@{channel.x}</p>
									</div>
									<a
										href="https://x.com/{channel.x}"
										target="_blank"
										rel="noopener noreferrer"
										class="x-follow"
										aria-label="{m.aboutXFollow()} @{channel.x}"
									>
										{m.aboutXFollow()}
									</a>
								</li>
							{/each}
						</ul>
					</article>
				{/if}
			</div>
			<p class="mt-4 text-xs text-[var(--muted)]">{m.aboutReachNote()}</p>
		</section>

		<section class="card-section" id="about-additional" use:reveal={{ y: 20 }}>
			<div class="section-head">
				<span class="section-index" aria-hidden="true">06</span>
				<h2>{m.aboutAdditionalTitle()}</h2>
			</div>
			<p class="mt-1 text-sm text-[var(--muted)]">{m.aboutAdditionalText()}</p>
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
	.constellation {
		position: relative;
		width: 100%;
		max-width: 40rem;
		margin-inline: auto;
		aspect-ratio: 1;
	}
	.constellation-lines {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.constellation-rings circle {
		fill: none;
		stroke: color-mix(in srgb, var(--accent) 26%, transparent);
		stroke-dasharray: 2 6;
		transform-origin: 50px 50px;
		animation: constellation-spin 90s linear infinite;
	}
	.constellation-rings circle.mid {
		stroke: color-mix(in srgb, var(--strong) 18%, transparent);
		stroke-dasharray: 1 9;
		animation-duration: 130s;
		animation-direction: reverse;
	}
	.constellation-rings circle.reverse {
		animation-direction: reverse;
		animation-duration: 60s;
	}
	.constellation-star {
		fill: var(--strong);
		opacity: 0.3;
		animation: constellation-twinkle 5s ease-in-out infinite;
	}
	.constellation-edge {
		fill: none;
		stroke-width: 1;
		stroke-opacity: 0.22;
		stroke-dasharray: 1.5 3;
		animation: constellation-flow 22s linear infinite;
		transition:
			stroke-opacity 180ms ease,
			stroke-width 180ms ease;
	}
	.constellation-edge.edge-language {
		stroke: var(--accent);
	}
	.constellation-edge.edge-topic {
		stroke: var(--strong);
	}
	.constellation-edge.is-hot {
		stroke-opacity: 0.85;
		stroke-width: 1.6;
		animation-duration: 6s;
	}
	.constellation-edge.is-cold {
		stroke-opacity: 0.05;
	}
	.constellation-hub,
	.constellation-node {
		position: absolute;
		translate: -50% -50%;
		display: flex;
		flex-direction: column;
		align-items: center;
	}
	.constellation-hub {
		left: 50%;
		top: 50%;
		z-index: 4;
	}
	.constellation-hub-rings {
		position: absolute;
		inset: -1.75rem;
		border-radius: 999px;
		border: 1px dashed color-mix(in srgb, var(--accent) 35%, transparent);
		animation: constellation-spin 45s linear infinite;
	}
	.constellation-node {
		z-index: 3;
		filter: drop-shadow(0 2px 6px rgb(0 0 0 / 0.35));
		transition:
			left 500ms cubic-bezier(0.2, 0.9, 0.3, 1),
			top 500ms cubic-bezier(0.2, 0.9, 0.3, 1),
			opacity 200ms ease,
			scale 200ms ease;
	}
	.constellation-node:hover,
	.constellation-node:focus-visible {
		scale: 1.15;
		z-index: 6;
	}
	.constellation-node.is-dimmed {
		opacity: 0.3;
	}
	.constellation-label {
		margin-top: 0.15rem;
		max-width: 4.5rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.6rem;
		font-weight: 700;
		color: var(--muted);
	}
	.constellation-chip {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--bg-2);
		padding: 0.35rem 0.7rem;
		font-weight: 700;
		color: var(--muted);
	}
	.platform-panel {
		border-radius: 1rem;
		border: 1px solid var(--line);
		background: var(--bg-2);
		padding: 0.875rem;
	}
	.platform-title {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.8125rem;
		font-weight: 800;
		color: var(--strong);
	}
	.workflow {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0.4rem;
	}
	.workflow-step {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}
	.workflow-node {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		flex-shrink: 0;
		border-radius: 999px;
		border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent);
		background: color-mix(in srgb, var(--accent) 12%, transparent);
		color: var(--accent);
		box-shadow: 0 0 18px color-mix(in srgb, var(--accent) 18%, transparent);
	}
	.workflow-text {
		display: flex;
		flex-direction: column;
	}
	.workflow-index {
		font-size: 0.65rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		color: var(--accent);
	}
	.workflow-label {
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
	}
	.workflow-arrow {
		display: flex;
		justify-content: center;
		padding-left: 0.75rem;
		color: color-mix(in srgb, var(--accent) 60%, var(--muted));
		rotate: 90deg;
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
	@keyframes constellation-spin {
		to {
			transform: rotate(360deg);
		}
	}
	@keyframes constellation-flow {
		to {
			stroke-dashoffset: -90;
		}
	}
	@keyframes constellation-twinkle {
		50% {
			opacity: 0.9;
		}
	}
	@media (min-width: 640px) {
		.workflow {
			flex-direction: row;
			align-items: flex-start;
			gap: 0.25rem;
		}
		.workflow-step {
			flex: 1;
			flex-direction: column;
			gap: 0.5rem;
			text-align: center;
		}
		.workflow-text {
			align-items: center;
		}
		.workflow-arrow {
			margin-top: 0.85rem;
			padding-left: 0;
			rotate: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.constellation-rings circle,
		.constellation-hub-rings,
		.constellation-edge,
		.constellation-star {
			animation: none;
		}
		.constellation-node {
			transition: none;
		}
	}
	.reach-panel {
		position: relative;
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
		font-size: 0.68rem;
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
		font-size: 0.7rem;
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
		font-size: 0.68rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #9fb6c9;
	}
	.reach-since {
		border: 1px solid rgb(46 197 255 / 0.32);
		border-radius: 999px;
		padding: 0.25rem 0.65rem;
		font-size: 0.68rem;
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
		font-size: 0.65rem;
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
		font-size: 0.65rem;
		color: #9fb6c9;
	}
	.reach-breakdown {
		margin-top: 1.1rem;
	}
	.reach-section-title {
		font-size: 0.65rem;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: #8fe3ff;
	}
	.reach-bars {
		display: grid;
		gap: 0.3rem;
		margin-top: 0.5rem;
	}
	.reach-bars li {
		display: grid;
		grid-template-columns: minmax(0, 6.5rem) minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.7rem;
	}
	.reach-bar-name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: #e6f6ff;
	}
	.reach-bar-name:hover {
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
		font-size: 0.65rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #8fe3ff;
	}
	.reach-report-title {
		margin-top: 0.7rem;
		font-size: 0.65rem;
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
		font-size: 0.65rem;
		color: #9fb6c9;
	}
	.reach-note {
		margin-top: 0.7rem;
		font-size: 0.65rem;
		line-height: 1.55;
		color: #7e97ab;
	}
	.reach-link {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		margin-top: 0.9rem;
		font-size: 0.8rem;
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
		.reach-link {
			transition: none;
		}
	}
	.card-section {
		margin-top: 1.25rem;
		border-radius: 1rem;
		border: 1px solid var(--line);
		background: var(--card);
		padding: 1.5rem;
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
		padding-block: 0.4rem;
	}
	.about-toc ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1rem;
		font-size: 0.875rem;
	}
	.about-toc-link {
		display: inline-block;
		padding-block: 0.25rem;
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
	.x-card {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 0.875rem;
		border-radius: 1rem;
		border: 1px solid var(--line);
		background: var(--bg-2);
		padding: 0.875rem 1rem;
		transition:
			border-color 180ms ease,
			transform 180ms ease,
			box-shadow 180ms ease;
	}
	.x-card:hover {
		border-color: color-mix(in srgb, var(--accent) 30%, var(--line));
		transform: translateY(-1px);
		box-shadow: 0 4px 16px color-mix(in srgb, var(--bg) 30%, transparent);
	}
	.x-follow {
		display: inline-flex;
		flex-shrink: 0;
		align-items: center;
		gap: 0.375rem;
		border-radius: 999px;
		background: var(--strong);
		color: var(--bg);
		padding: 0.5rem 0.9rem;
		font-size: 0.8125rem;
		font-weight: 700;
		transition: opacity 150ms ease;
	}
	.x-follow:hover {
		opacity: 0.85;
	}
	.x-follow:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	@media (min-width: 640px) {
		.card-section {
			padding: 2rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.card-section,
		.x-card {
			transition: none;
		}
		.x-card:hover {
			transform: none;
		}
	}
</style>
