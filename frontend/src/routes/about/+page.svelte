<script lang="ts">
	import LoadingImage from '#lib/LoadingImage.svelte';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconDove from '~icons/fluent-emoji/dove';
	import IconArrowUpRight from '~icons/lucide/arrow-up-right';
	import IconCopy from '~icons/lucide/copy';
	import IconCheck from '~icons/lucide/check';
	import IconRadio from '~icons/lucide/radio';
	import IconUsers from '~icons/lucide/users';
	import IconTrophy from '~icons/lucide/trophy';
	import IconSearch from '~icons/lucide/search';
	import IconClose from '~icons/lucide/x';
	import IconX from '~icons/simple-icons/x';
	import IconInstagram from '~icons/simple-icons/instagram';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { reveal } from '#lib/reveal.js';
	import { countup } from '#lib/countup.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { ABOUT_STORY } from '#lib/aboutStory.js';
	import { REACH } from '#lib/reach.js';
	import { CHANNELS } from '#lib/projects.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const lang = $derived(localeState.value);
	let copied = $state(false);
	let channelQ = $state('');
	let channelSearchInput = $state<HTMLInputElement | null>(null);

	function onWindowKeydown(e: KeyboardEvent) {
		if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
		const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
		if (
			tag === 'input' ||
			tag === 'textarea' ||
			tag === 'select' ||
			(e.target as HTMLElement | null)?.isContentEditable
		)
			return;
		e.preventDefault();
		channelSearchInput?.focus();
	}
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
	const steps = $derived([m.aboutStep1(), m.aboutStep2(), m.aboutStep3(), m.aboutStep4()]);
	const experts = $derived([
		m.aboutExpertFinance(),
		m.aboutExpertDefence(),
		m.aboutExpertIT(),
		m.aboutExpertPolitics()
	]);
	// Telegram channels are listed with their counts; other platforms get their own sections.
	const telegram = CHANNELS.filter((channel) => !channel.url);
	const channelNeedle = $derived(channelQ.trim().toLowerCase());
	const matchesChannel = (channel: (typeof CHANNELS)[number]) => {
		if (!channelNeedle) return true;
		const hay = [channel.username, channel.language.de, channel.language.en, channel.x ?? '']
			.join(' ')
			.toLowerCase();
		return hay.includes(channelNeedle);
	};
	const languages = $derived(
		telegram.filter((channel) => channel.kind === 'language' && matchesChannel(channel))
	);
	const topics = $derived(
		telegram.filter((channel) => channel.kind !== 'language' && matchesChannel(channel))
	);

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
			...place(languages, 'language', -Math.PI / 2),
			...place(topics, 'topic', -Math.PI / 2 + Math.PI / Math.max(1, topics.length))
		];
	});
	const hubChannel = CHANNELS.find((channel) => channel.username === 'MilitaerNews');
	let hoveredNode = $state<string | null>(null);
	const onInstagram = CHANNELS.filter((channel) => channel.url?.includes('instagram.com'));
	const instagramHandle = (channel: (typeof CHANNELS)[number]) =>
		channel.url?.match(/instagram\.com\/([^/?#]+)/)?.[1] ?? channel.username;
	const channelHref = (channel: (typeof CHANNELS)[number]) => `https://t.me/${channel.username}`;
</script>

<svelte:window onkeydown={onWindowKeydown} />

{#key localeState.value}
	<SeoHead title={m.aboutTitle()} description={m.aboutDescription()} path="/about" />

	<main class="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
		<section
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

				<dl class="mt-8 grid grid-cols-3 gap-2 sm:gap-3">
					<div class="hero-stat">
						<dd use:countup={{ value: reach.flagship, format: fmt }}>{fmt(reach.flagship)}</dd>
						<dt>{m.aboutReachSubscribers()}</dt>
					</div>
					<div class="hero-stat">
						<dd use:countup={{ value: reach.network, format: fmt }}>{fmt(reach.network)}</dd>
						<dt>{m.aboutNetworkSubscribers()}</dt>
					</div>
					<div class="hero-stat">
						<dd use:countup={{ value: CHANNELS.length }}>{CHANNELS.length}</dd>
						<dt>{m.aboutReachChannels()}</dt>
					</div>
				</dl>
				<p class="mt-3 flex items-center gap-1.5 text-xs text-[#9fb6c9]">
					{#if reach.live}
						<IconRadio class="size-3.5 text-[#2ec5ff]" aria-hidden="true" />
						{m.aboutReachLive({ time: asOf })}
					{:else}
						{m.aboutReachSnapshot({ date: asOf })}
					{/if}
				</p>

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
					<a
						href="/newsmix/channel/@militaernews"
						class="inline-flex items-center gap-2 rounded-full border border-[#2ec5ff]/50 px-5 py-2.5 text-sm font-bold text-[#e6f6ff] transition hover:bg-[#2ec5ff]/10"
					>
						{m.aboutChannelStats()}
						<IconArrowRight class="size-4" aria-hidden="true" />
					</a>
					<a
						href="/research"
						class="inline-flex items-center gap-2 rounded-full border border-[#2ec5ff]/50 px-5 py-2.5 text-sm font-bold text-[#e6f6ff] transition hover:bg-[#2ec5ff]/10"
					>
						{m.navResearch()}
						<IconArrowRight class="size-4" aria-hidden="true" />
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

		<section class="card-section" use:reveal={{ y: 20 }}>
			<h2>{m.aboutStoryTitle()}</h2>
			{#each story.sections as section (section.title)}
				<h3 class="mt-5 text-base font-extrabold text-[var(--strong)]">{section.title}</h3>
				{#each section.paragraphs as paragraph, index (index)}
					<p class="mt-2 leading-relaxed text-[var(--muted)]">{paragraph}</p>
				{/each}
			{/each}
			<ul class="mt-5 flex flex-wrap gap-2">
				{#each experts as expert (expert)}
					<li
						class="rounded-full bg-[var(--bg-2)] px-3 py-1 text-xs font-bold text-[var(--strong)]"
					>
						{expert}
					</li>
				{/each}
			</ul>
		</section>

		<section class="card-section" use:reveal={{ y: 20 }}>
			<h2>{m.aboutWorkTitle()}</h2>
			<p class="mt-1 text-sm text-[var(--muted)]">{m.aboutWorkText()}</p>
			<ol class="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
				{#each steps as step, index (step)}
					<li class="rounded-xl bg-[var(--bg-2)] px-3 py-3 text-center">
						<span class="text-xs font-bold text-[var(--accent)]">0{index + 1}</span>
						<span class="mt-0.5 block text-sm font-semibold text-[var(--strong)]">{step}</span>
					</li>
				{/each}
			</ol>
		</section>

		<section class="card-section" use:reveal={{ y: 20 }}>
			<div class="flex flex-wrap items-end justify-between gap-3">
				<div>
					<h2 class="flex items-center gap-2">
						<IconUsers class="size-5 text-[var(--accent)]" aria-hidden="true" />
						{m.aboutNetworkTitle()}
					</h2>
					<p class="mt-1 text-sm text-[var(--muted)]">{m.aboutNetworkText()}</p>
				</div>
				<label
					class="flex w-full max-w-xs items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2 transition-colors focus-within:border-[var(--accent)]"
				>
					<IconSearch class="size-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
					<input
						bind:this={channelSearchInput}
						bind:value={channelQ}
						onkeydown={(e) => {
							if (e.key === 'Escape') {
								channelQ = '';
								(e.currentTarget as HTMLInputElement).blur();
							}
						}}
						type="search"
						placeholder={m.aboutChannelsSearch()}
						class="w-full bg-transparent text-sm text-[var(--strong)] outline-none placeholder:text-[var(--muted)]"
					/>
					{#if !channelQ}
						<kbd
							class="hidden shrink-0 rounded-md border border-[var(--line)] bg-[var(--card)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--muted)] sm:inline-block"
							aria-hidden="true">/</kbd
						>
					{/if}
					{#if channelQ}
						<span class="shrink-0 text-xs font-semibold text-[var(--muted)] tabular-nums"
							>{languages.length + topics.length}</span
						>
						<button
							type="button"
							class="grid size-7 shrink-0 place-items-center rounded-md text-[var(--muted)] transition hover:bg-[var(--card)] hover:text-[var(--strong)]"
							aria-label={m.searchClear()}
							onclick={() => (channelQ = '')}
						>
							<IconClose class="size-4" />
						</button>
					{/if}
				</label>
			</div>

			<div class="constellation mt-6" role="group" aria-label={m.aboutNetworkTitle()}>
				<svg
					class="constellation-lines"
					viewBox="0 0 100 100"
					preserveAspectRatio="none"
					aria-hidden="true"
				>
					<g class="constellation-rings">
						<circle cx="50" cy="50" r={RING_RADIUS.language}></circle>
						<circle class="reverse" cx="50" cy="50" r={RING_RADIUS.topic}></circle>
					</g>
					{#each networkNodes as node (node.key)}
						<line
							x1="50"
							y1="50"
							x2={node.x}
							y2={node.y}
							class="constellation-edge"
							class:is-hot={hoveredNode === node.key}
							class:is-cold={hoveredNode != null && hoveredNode !== node.key}
							stroke={node.ring === 'language' ? 'var(--accent)' : 'var(--strong)'}
							vector-effect="non-scaling-stroke"
						></line>
					{/each}
				</svg>

				{#if hubChannel}
					<a
						class="constellation-hub"
						href={channelHref(hubChannel)}
						target="_blank"
						rel="noopener noreferrer"
					>
						<span class="relative">
							<span
								class="absolute inset-0 -z-10 animate-ping rounded-full bg-[var(--accent)]/20 motion-reduce:animate-none"
							></span>
							<LoadingImage
								src="/img/channels/MilitaerNews.webp"
								alt=""
								width="64"
								height="64"
								class="size-14 rounded-full object-cover ring-2 ring-[var(--accent)] sm:size-16"
							/>
						</span>
						<span class="constellation-hub-label">
							<IconTrophy class="size-3 text-[var(--accent)]" aria-hidden="true" />
							@MilitaerNews
						</span>
					</a>
				{/if}

				{#each networkNodes as node (node.key)}
					{@const count = stats.get(node.channel.username)?.subscribers}
					{@const rate = stats.get(node.channel.username)?.err}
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
							width="40"
							height="40"
							loading="lazy"
							class="size-8 rounded-full object-cover sm:size-10 {node.ring === 'language'
								? 'ring-2 ring-[var(--accent)]/50'
								: 'ring-2 ring-[var(--strong)]/30'}"
						/>
						<span class="constellation-label hidden sm:block">{node.channel.language[lang]}</span>
					</a>
				{/each}
			</div>
			<div class="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs">
				<span class="flex items-center gap-1.5 font-semibold text-[var(--muted)]">
					<span class="size-2.5 rounded-full bg-[var(--accent)]"></span>
					{m.aboutLanguagesTitle()}
				</span>
				<span class="flex items-center gap-1.5 font-semibold text-[var(--muted)]">
					<span class="size-2.5 rounded-full bg-[var(--strong)]"></span>
					{m.aboutTopicsTitle()}
				</span>
			</div>
			{#if languages.length === 0 && topics.length === 0}
				<p class="mt-4 text-sm text-[var(--muted)]">{m.aboutChannelsNoResults()}</p>
			{/if}
			<p class="mt-4 text-xs text-[var(--muted)]">{m.aboutReachNote()}</p>
		</section>

		{#if onInstagram.length}
			<section class="card-section" use:reveal={{ y: 20 }} aria-labelledby="about-instagram">
				<h2 id="about-instagram" class="flex items-center gap-2">
					<IconInstagram class="size-4 text-[var(--strong)]" aria-hidden="true" />
					{m.aboutInstagramTitle()}
				</h2>
				<p class="mt-1 text-sm text-[var(--muted)]">{m.aboutInstagramText()}</p>
				<ul class="mt-4 grid gap-3 sm:grid-cols-2">
					{#each onInstagram as channel, i (channel.username)}
						<li class="x-card" use:reveal={{ y: 14, delay: Math.min(i * 40, 200) }}>
							<LoadingImage
								src="/img/channels/{channel.username}.webp"
								alt=""
								width="48"
								height="48"
								loading="lazy"
								class="size-12 shrink-0 rounded-full object-cover"
							/>
							<div class="min-w-0 flex-1">
								<p class="truncate font-extrabold text-[var(--strong)]">
									{channel.language[lang]}
								</p>
								<p class="truncate text-sm text-[var(--muted)]">@{instagramHandle(channel)}</p>
							</div>
							<a
								href={channel.url}
								target="_blank"
								rel="noopener noreferrer"
								class="x-follow"
								aria-label="{m.aboutXFollow()} @{instagramHandle(channel)}"
							>
								<IconInstagram class="size-3.5" aria-hidden="true" />
								{m.aboutXFollow()}
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if onX.length}
			<section class="card-section" use:reveal={{ y: 20 }} aria-labelledby="about-x">
				<h2 id="about-x" class="flex items-center gap-2">
					<IconX class="size-4 text-[var(--strong)]" aria-hidden="true" />
					{m.aboutXTitle()}
				</h2>
				<p class="mt-1 text-sm text-[var(--muted)]">{m.aboutXText()}</p>
				<ul class="mt-4 grid gap-3 sm:grid-cols-2">
					{#each onX as channel, i (channel.x)}
						<li class="x-card" use:reveal={{ y: 14, delay: Math.min(i * 40, 200) }}>
							<LoadingImage
								src="/img/channels/{channel.username}.webp"
								alt=""
								width="48"
								height="48"
								loading="lazy"
								class="size-12 shrink-0 rounded-full object-cover"
							/>
							<div class="min-w-0 flex-1">
								<p class="truncate font-extrabold text-[var(--strong)]">
									MilitärNews · {channel.language[lang]}
								</p>
								<p class="truncate text-sm text-[var(--muted)]">@{channel.x}</p>
							</div>
							<a
								href="https://x.com/{channel.x}"
								target="_blank"
								rel="noopener noreferrer"
								class="x-follow"
								aria-label="{m.aboutXFollow()} @{channel.x}"
							>
								<IconX class="size-3.5" aria-hidden="true" />
								{m.aboutXFollow()}
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		<section class="card-section" use:reveal={{ y: 20 }}>
			<h2>{m.aboutReportTitle()}</h2>
			<dl class="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
				{#each [{ label: m.aboutErr(), value: `${REACH.err}%` }, { label: m.aboutErr24(), value: `${REACH.err24}%` }, { label: m.aboutCitationIndex(), value: String(REACH.citationIndex) }, { label: m.aboutMentions(), value: fmt(REACH.mentions) }] as stat (stat.label)}
					<div class="rounded-xl bg-[var(--bg-2)] px-3 py-3 text-center">
						<dd class="about-stat-value text-2xl font-extrabold">{stat.value}</dd>
						<dt class="mt-0.5 text-xs text-[var(--muted)]">{stat.label}</dt>
					</div>
				{/each}
			</dl>
			<p class="mt-3 text-xs text-[var(--muted)]">
				{REACH.rank} · {m.aboutChannelsMentioning()}
				{REACH.mentioningChannels} · {m.aboutReportNote({ date: reportDate })}
			</p>
		</section>

		<SiteFooter />
	</main>
{/key}

<style>
	.constellation {
		position: relative;
		width: 100%;
		max-width: 34rem;
		margin-inline: auto;
		aspect-ratio: 1;
	}
	.constellation-lines {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.constellation-rings circle {
		fill: none;
		stroke: color-mix(in srgb, var(--accent) 24%, transparent);
		stroke-dasharray: 2 6;
		transform-origin: 50px 50px;
		animation: constellation-spin 90s linear infinite;
	}
	.constellation-rings circle.reverse {
		animation-direction: reverse;
		animation-duration: 60s;
	}
	.constellation-edge {
		stroke-width: 1;
		stroke-opacity: 0.18;
		transition: stroke-opacity 180ms ease;
	}
	.constellation-edge.is-hot {
		stroke-opacity: 0.7;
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
	.constellation-hub-label {
		margin-top: 0.25rem;
		display: flex;
		align-items: center;
		gap: 0.2rem;
		font-size: 0.65rem;
		font-weight: 800;
		color: var(--strong);
		white-space: nowrap;
	}
	.constellation-node {
		z-index: 3;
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
	@keyframes constellation-spin {
		to {
			transform: rotate(360deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.constellation-rings circle {
			animation: none;
		}
		.constellation-node {
			transition: none;
		}
	}
	.hero-stat {
		border-radius: 0.875rem;
		border: 1px solid rgb(46 197 255 / 0.25);
		background: rgb(46 197 255 / 0.08);
		padding: 0.75rem 0.5rem;
		text-align: center;
	}
	.hero-stat dd {
		font-size: clamp(1.125rem, 4.5vw, 1.75rem);
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	.hero-stat dt {
		margin-top: 0.125rem;
		font-size: 0.7rem;
		color: #9fb6c9;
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
