<script lang="ts">
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconUsers from '~icons/lucide/users';
	import IconBookOpen from '~icons/lucide/book-open';
	import IconTrophy from '~icons/lucide/trophy';
	import IconSparkles from '~icons/lucide/sparkles';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { ABOUT_STORY } from '#lib/aboutStory.js';
	import { REACH } from '#lib/reach.js';
	import { CHANNELS } from '#lib/projects.js';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
	const story = $derived(ABOUT_STORY[localeState.value]);
	const steps = $derived([s('aboutStep1'), s('aboutStep2'), s('aboutStep3'), s('aboutStep4')]);
	// The German channel owns every figure below; none of the other channels do.
	const SOURCE = '/newsmix/channel/@militaernews';
	const flagship = $derived(CHANNELS.find((channel) => channel.username === 'MilitaerNews')!);
	const languages = CHANNELS.filter((channel) => channel.kind === 'language');
	const topics = CHANNELS.filter((channel) => channel.kind !== 'language');
	const languageCount = CHANNELS.filter((channel) => channel.kind === 'language').length;
	const feedCount = CHANNELS.filter((channel) => channel.kind === 'feed').length;
</script>

{#key localeState.value}
	<SeoHead title={s('aboutTitle')} description={s('aboutDescription')} path="/about" />

	<main class="mx-auto max-w-3xl px-4 py-12 sm:px-6">
		<a href="/" class="text-sm font-semibold text-[var(--muted)] hover:text-[var(--accent)]">
			← {s('navHome')}
		</a>

		<section
			class="about-rise relative mt-5 overflow-hidden rounded-3xl border border-[var(--line)] bg-[#06142a] text-[#e6f6ff] shadow-xl"
		>
			<div class="about-ribbon h-2 w-full" aria-hidden="true"></div>
			<svg
				class="about-orbit pointer-events-none absolute -top-56 -right-56 size-[560px] text-[#2ec5ff] opacity-30"
				viewBox="0 0 560 560"
				aria-hidden="true"
			>
				{#each [80, 150, 220, 280] as r (r)}
					<circle cx="280" cy="280" {r} fill="none" stroke="currentColor" stroke-width="1.5" />
				{/each}
				<path d="M280 280 L280 0 A280 280 0 0 1 478 82 Z" fill="currentColor" opacity=".15" />
				<circle cx="420" cy="150" r="7" fill="currentColor" />
				<circle cx="150" cy="390" r="5" fill="currentColor" />
			</svg>
			<div class="relative p-6 sm:p-10">
				<div class="flex items-center gap-4">
					<img
						src="/img/channels/MilitaerNews.webp"
						alt=""
						width="64"
						height="64"
						class="size-16 rounded-full shadow-2xl ring-4 ring-[#2ec5ff]/40"
					/>
					<div>
						<div class="text-xs font-bold tracking-[0.2em] text-[#2ec5ff] uppercase">
							MilitärNews
						</div>
						<div class="mt-1 text-sm text-[#9fb6c9]">@MilitaerNews</div>
					</div>
				</div>
				<h1
					class="mt-8 text-4xl leading-tight font-extrabold tracking-tight sm:text-5xl"
					style="font-family:var(--font-display)"
				>
					{story.headline}
				</h1>
				<p class="mt-5 max-w-2xl text-lg leading-relaxed text-[#9fb6c9] sm:text-xl">
					{story.lead}
				</p>
				<div class="mt-8 flex flex-wrap gap-3">
					<a
						href={SOURCE}
						class="inline-flex items-center gap-2 rounded-full bg-[#2ec5ff] px-5 py-2.5 text-sm font-bold text-[#04152b] transition hover:brightness-110"
					>
						{s('aboutStatsCta')}
						<IconArrowRight class="size-4" aria-hidden="true" />
					</a>
					<a
						href="/#tools"
						class="inline-flex items-center gap-2 rounded-full border border-[#2ec5ff]/50 px-5 py-2.5 text-sm font-bold text-[#e6f6ff] transition hover:bg-[#2ec5ff]/10"
					>
						{s('aboutHomeCta')}
					</a>
				</div>
			</div>
		</section>

		<section
			class="about-feature about-rise mt-6 rounded-3xl border border-[var(--accent)]/40 p-6 shadow-lg sm:p-8"
		>
			<div class="flex flex-wrap items-start justify-between gap-4">
				<div class="flex items-center gap-4">
					<img
						src="/img/channels/{flagship.username}.webp"
						alt=""
						width="56"
						height="56"
						class="size-14 rounded-full ring-2 ring-[var(--accent)]/50"
					/>
					<div>
						<div class="text-xs font-bold tracking-widest text-[var(--accent)] uppercase">
							{s('aboutFeatured')}
						</div>
						<h2 class="mt-1 text-xl font-extrabold text-[var(--strong)]">
							{flagship.language[localeState.value]} · @{flagship.username}
						</h2>
						<p class="mt-1 text-sm text-[var(--muted)]">{s('aboutFeaturedText')}</p>
					</div>
				</div>
				<a
					href={SOURCE}
					class="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-[var(--accent)] hover:underline"
				>
					{s('aboutSource')}
					<IconArrowRight class="size-4" aria-hidden="true" />
				</a>
			</div>

			<dl class="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
				<div class="rounded-xl border border-[var(--line)] bg-[var(--card)] p-4 text-center">
					<dd class="about-stat-value text-3xl font-extrabold">
						{REACH.subscribers.toLocaleString('de-DE')}
					</dd>
					<dt class="mt-1 text-xs text-[var(--muted)]">{s('aboutReachSubscribers')}</dt>
				</div>
				<div class="rounded-xl border border-[var(--line)] bg-[var(--card)] p-4 text-center">
					<dd class="about-stat-value text-3xl font-extrabold">
						{REACH.networkSubscribers.toLocaleString('de-DE')}
					</dd>
					<dt class="mt-1 text-xs text-[var(--muted)]">{s('aboutNetworkSubscribers')}</dt>
				</div>
				<div class="rounded-xl border border-[var(--line)] bg-[var(--card)] p-4 text-center">
					<dd class="about-stat-value text-3xl font-extrabold">{REACH.err}%</dd>
					<dt class="mt-1 text-xs text-[var(--muted)]">{s('aboutErr')}</dt>
				</div>
				<div class="rounded-xl border border-[var(--line)] bg-[var(--card)] p-4 text-center">
					<dd class="about-stat-value text-3xl font-extrabold">{REACH.err24}%</dd>
					<dt class="mt-1 text-xs text-[var(--muted)]">{s('aboutErr24')}</dt>
				</div>
				<div class="rounded-xl border border-[var(--line)] bg-[var(--card)] p-4 text-center">
					<dd class="about-stat-value text-3xl font-extrabold">{REACH.citationIndex}</dd>
					<dt class="mt-1 text-xs text-[var(--muted)]">{s('aboutCitationIndex')}</dt>
				</div>
			</dl>
			<p class="mt-4 text-xs text-[var(--muted)]">
				{REACH.rank} · {s('aboutChannelsMentioning')}
				{REACH.mentioningChannels} ·
				{s('aboutMentions')}
				{REACH.mentions.toLocaleString('de-DE')} · {s('aboutReachNote')}
			</p>
		</section>

		<section
			class="about-rise mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm sm:p-8"
		>
			<h2 class="flex items-center gap-2 text-xl font-extrabold text-[var(--strong)]">
				<IconSparkles class="size-5 text-[var(--accent)]" aria-hidden="true" />
				{s('aboutWhyTitle')}
			</h2>
			<p class="mt-2 text-sm text-[var(--muted)]">{s('aboutWhyText')}</p>
			<h3 class="mt-6 text-sm font-bold tracking-wide text-[var(--accent)] uppercase">
				{s('aboutStoryTitle')}
			</h3>
			{#each story.sections as section (section.title)}
				<h4 class="mt-4 text-base font-extrabold text-[var(--strong)]">{section.title}</h4>
				{#each section.paragraphs as paragraph}
					<p class="mt-2 text-sm leading-relaxed text-[var(--muted)]">{paragraph}</p>
				{/each}
			{/each}
		</section>

		<section
			class="about-rise mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm sm:p-8"
		>
			<h2 class="text-xl font-extrabold text-[var(--strong)]">{s('aboutExpertsTitle')}</h2>
			<p class="mt-2 text-sm text-[var(--muted)]">{s('aboutExpertsText')}</p>
			<ul class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
				{#each [s('aboutExpertFinance'), s('aboutExpertDefence'), s('aboutExpertIT'), s('aboutExpertPolitics')] as expert (expert)}
					<li
						class="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-3 py-4 text-center text-sm font-bold text-[var(--strong)]"
					>
						{expert}
					</li>
				{/each}
			</ul>
		</section>

		<section
			class="about-rise mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm sm:p-8"
		>
			<h2 class="text-xl font-extrabold text-[var(--strong)]">{s('aboutWorkTitle')}</h2>
			<p class="mt-2 text-sm text-[var(--muted)]">{s('aboutWorkText')}</p>
			<ol class="mt-6 grid gap-2 sm:grid-cols-4">
				{#each steps as step, index (step)}
					<li class="rounded-xl bg-[var(--bg-2)] px-3 py-4 text-center">
						<span class="text-xs font-bold text-[var(--accent)]">0{index + 1}</span>
						<span class="mt-1 block text-sm font-semibold">{step}</span>
					</li>
				{/each}
			</ol>
		</section>

		<section
			class="about-rise mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm sm:p-8"
		>
			<h2 class="flex items-center gap-2 text-xl font-extrabold text-[var(--strong)]">
				<IconUsers class="size-5 text-[var(--accent)]" aria-hidden="true" />
				{s('aboutNetworkTitle')}
			</h2>
			<p class="mt-2 text-sm text-[var(--muted)]">{s('aboutNetworkText')}</p>
			<div class="mt-5 flex flex-wrap gap-2 text-xs">
				<span
					class="rounded-full bg-[var(--accent-soft)] px-3 py-1.5 font-bold text-[var(--accent)]"
				>
					{CHANNELS.length}
					{s('aboutReachChannels')}
				</span>
				<span class="rounded-full bg-[var(--bg-2)] px-3 py-1.5 font-semibold">
					{languageCount}
					{s('aboutLanguageCount')}
				</span>
				<span class="rounded-full bg-[var(--bg-2)] px-3 py-1.5 font-semibold">
					{feedCount}
					{s('aboutFeedCount')}
				</span>
			</div>
			<h3 class="mt-6 text-xs font-bold tracking-widest text-[var(--muted)] uppercase">
				{s('aboutLanguagesTitle')}
			</h3>
			<ul class="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
				{#each languages as channel (channel.username)}
					{@const featured = channel.username === flagship.username}
					<li>
						<a
							href="https://t.me/{channel.username}"
							target="_blank"
							rel="noopener noreferrer"
							class="flex h-full items-center gap-3 rounded-xl border px-3 py-2 transition-colors {featured
								? 'border-[var(--accent)] bg-[var(--accent-soft)]'
								: 'border-[var(--line)] hover:border-[var(--accent)] hover:text-[var(--accent)]'}"
						>
							<img
								src="/img/channels/{channel.username}.webp"
								alt=""
								width="32"
								height="32"
								loading="lazy"
								class="size-8 shrink-0 rounded-full ring-2 ring-[var(--accent)]/20"
							/>
							<span class="min-w-0 text-sm font-bold">{channel.language[localeState.value]}</span>
							{#if featured}<IconTrophy class="ml-auto size-4 shrink-0 text-[var(--accent)]" />{/if}
						</a>
					</li>
				{/each}
			</ul>
			<div class="mt-3 flex flex-wrap gap-2 text-xs">
				<a
					href="https://x.com/MilitaernewsDE"
					target="_blank"
					rel="noopener noreferrer"
					class="rounded-full border border-[var(--line)] px-3 py-1.5 font-semibold hover:border-[var(--accent)]"
				>
					MilitärNews DE on X
				</a>
				<a
					href="https://x.com/MilitaryNewsEN"
					target="_blank"
					rel="noopener noreferrer"
					class="rounded-full border border-[var(--line)] px-3 py-1.5 font-semibold hover:border-[var(--accent)]"
				>
					MilitaryNewsEN on X
				</a>
			</div>

			<h3 class="mt-6 text-xs font-bold tracking-widest text-[var(--muted)] uppercase">
				{s('aboutTopicsTitle')}
			</h3>
			<ul class="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
				{#each topics as channel (channel.username)}
					<li>
						<a
							href="https://t.me/{channel.username}"
							target="_blank"
							rel="noopener noreferrer"
							class="flex h-full items-center gap-3 rounded-xl border border-[var(--line)] px-3 py-2 transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
						>
							<img
								src="/img/channels/{channel.username}.webp"
								alt=""
								width="32"
								height="32"
								loading="lazy"
								class="size-8 shrink-0 rounded-full ring-2 ring-[var(--accent)]/20"
							/>
							<span class="min-w-0 text-sm font-bold">{channel.language[localeState.value]}</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>

		<section
			class="about-rise mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm sm:p-8"
		>
			<h2 class="flex items-center gap-2 text-xl font-extrabold text-[var(--strong)]">
				<IconBookOpen class="size-5 text-[var(--accent)]" aria-hidden="true" />
				{s('aboutToolsHeading')}
			</h2>
			<p class="mt-2 text-sm text-[var(--muted)]">{s('aboutToolsIntro')}</p>
			<a
				href="/#tools"
				class="mt-4 inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-[var(--accent-ink)] shadow-sm transition hover:brightness-110"
			>
				{s('aboutHomeCta')}
				<IconArrowRight class="size-4" aria-hidden="true" />
			</a>
		</section>

		<SiteFooter />
	</main>
{/key}
