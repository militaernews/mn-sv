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

			{#each [{ title: m.aboutLanguagesTitle(), list: languages }, { title: m.aboutTopicsTitle(), list: topics }] as group (group.title)}
				{#if group.list.length > 0}
					<h3 class="mt-6 text-xs font-bold tracking-widest text-[var(--muted)] uppercase">
						{group.title}
					</h3>
					<ul class="mt-2 grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:grid-cols-3">
						{#each group.list as channel, i (channel.username)}
							{@const count = stats.get(channel.username)?.subscribers}
							{@const rate = stats.get(channel.username)?.err}
							{@const featured = channel.username === 'MilitaerNews'}
							<li use:reveal={{ y: 12, delay: Math.min(i * 30, 240) }}>
								<a
									href={channelHref(channel)}
									target="_blank"
									rel="noopener noreferrer"
									class="channel"
									class:is-featured={featured}
								>
									<LoadingImage
										src="/img/channels/{channel.username}.webp"
										alt=""
										width="32"
										height="32"
										loading="lazy"
										class="size-8 shrink-0 rounded-full object-cover"
									/>
									<span class="min-w-0 flex-1">
										<span class="block truncate text-sm font-bold">{channel.language[lang]}</span>
										{#if count != null}
											<span
												class="block text-xs text-[var(--muted)]"
												title={rate
													? m.aboutViewRate({ rate: rate.toLocaleString(numberLocale) })
													: undefined}
											>
												{fmt(count)}
											</span>
										{/if}
									</span>
									{#if featured}
										<IconTrophy class="size-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
									{/if}
								</a>
							</li>
						{/each}
					</ul>
				{/if}
			{/each}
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
	.channel {
		display: flex;
		height: 100%;
		align-items: center;
		gap: 0.75rem;
		border-radius: 0.75rem;
		border: 1px solid var(--line);
		padding: 0.5rem 0.75rem;
		transition:
			border-color 150ms ease,
			color 150ms ease,
			transform 150ms ease,
			background-color 150ms ease;
	}
	.channel:hover {
		transform: translateY(-1px);
		background: color-mix(in srgb, var(--accent) 4%, transparent);
	}
	.channel:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.channel.is-featured {
		border-color: var(--accent);
		background: var(--accent-soft);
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
		.channel,
		.card-section,
		.x-card {
			transition: none;
		}
		.channel:hover,
		.x-card:hover {
			transform: none;
		}
	}
</style>
