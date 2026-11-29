<script lang="ts">
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconUsers from '~icons/lucide/users';
	import IconBarChart from '~icons/lucide/chart-no-axes-column-increasing';
	import IconBookOpen from '~icons/lucide/book-open';
	import IconTrophy from '~icons/lucide/trophy';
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
</script>

{#key localeState.value}
	<SeoHead title={s('aboutTitle')} description={s('aboutDescription')} path="/about" />

	<main class="mx-auto max-w-3xl px-4 py-12 sm:px-6">
		<a href="/" class="text-sm font-semibold text-[var(--muted)] hover:text-[var(--accent)]">
			← {s('navHome')}
		</a>

		<section
			class="about-rise mt-5 overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--card)] shadow-sm"
		>
			<div class="about-ribbon h-2 w-full" aria-hidden="true"></div>
			<div class="p-6 sm:p-8">
				<div class="flex items-center gap-3">
					<img
						src="/img/channels/MilitaerNews.webp"
						alt=""
						width="48"
						height="48"
						class="size-12 rounded-full ring-2 ring-[var(--accent)]/30"
					/>
					<span class="text-xs font-bold tracking-widest text-[var(--accent)] uppercase">
						MilitärNews
					</span>
				</div>
				<h1 class="mt-5 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
					{story.headline}
				</h1>
				<p class="mt-3 text-lg leading-relaxed text-[var(--muted)]">{story.lead}</p>
				<a
					href="/newsmix/stats"
					class="mt-5 inline-flex items-center gap-2 rounded-full border border-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent)] transition-colors hover:bg-[var(--accent-soft)]"
				>
					<IconTrophy class="size-4" aria-hidden="true" />
					{REACH.rank}
					<IconArrowRight class="size-3.5" aria-hidden="true" />
				</a>
			</div>
		</section>

		<section
			class="about-rise mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm sm:p-8"
		>
			<h2 class="text-xl font-extrabold text-[var(--strong)]">{s('aboutStoryTitle')}</h2>
			{#each story.sections as section (section.title)}
				<h3 class="mt-5 text-sm font-bold tracking-wide text-[var(--accent)] uppercase">
					{section.title}
				</h3>
				{#each section.paragraphs as paragraph}
					<p class="mt-2 text-sm leading-relaxed text-[var(--muted)]">{paragraph}</p>
				{/each}
			{/each}
		</section>

		<section
			class="about-rise mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm sm:p-8"
		>
			<h2 class="text-xl font-extrabold text-[var(--strong)]">{s('aboutWorkTitle')}</h2>
			<p class="mt-2 text-sm text-[var(--muted)]">{s('aboutWorkText')}</p>
			<ol class="mt-5 grid gap-2 sm:grid-cols-4">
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
				{s('aboutChannelsHeading')}
			</h2>
			<p class="mt-2 text-sm text-[var(--muted)]">{s('uiChannelsText')}</p>
			<ul class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
				{#each CHANNELS as channel (channel.username)}
					<li>
						<a
							href="https://t.me/{channel.username}"
							target="_blank"
							rel="noopener noreferrer"
							class="flex items-center gap-3 rounded-xl border border-[var(--line)] px-3 py-2 transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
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
				<IconBarChart class="size-5 text-[var(--accent)]" aria-hidden="true" />
				{s('uiStatsTitle')}
			</h2>
			<p class="mt-2 text-sm text-[var(--muted)]">{s('uiStatsText')}</p>
			<div class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
				<div class="rounded-xl bg-[var(--bg-2)] p-4 text-center">
					<strong class="block text-2xl text-[var(--accent)]">{CHANNELS.length}</strong>
					<span class="text-xs text-[var(--muted)]">{s('aboutReachChannels')}</span>
				</div>
				<div class="rounded-xl bg-[var(--bg-2)] p-4 text-center">
					<strong class="block text-2xl text-[var(--accent)]"
						>{REACH.subscribers.toLocaleString('de-DE')}</strong
					>
					<span class="text-xs text-[var(--muted)]">{s('aboutReachSubscribers')}</span>
				</div>
				<div class="rounded-xl bg-[var(--bg-2)] p-4 text-center">
					<strong class="block text-2xl text-[var(--accent)]">{REACH.err}%</strong>
					<span class="text-xs text-[var(--muted)]">{s('aboutErr')}</span>
				</div>
				<div class="rounded-xl bg-[var(--bg-2)] p-4 text-center">
					<strong class="block text-2xl text-[var(--accent)]">{REACH.err24}%</strong>
					<span class="text-xs text-[var(--muted)]">{s('aboutErr24')}</span>
				</div>
			</div>
			<p class="mt-3 text-xs text-[var(--muted)]">{s('aboutReachNote')}</p>
			<a
				href="/newsmix/stats"
				class="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[var(--accent)] hover:underline"
			>
				{s('aboutStatsCta')}
				<IconArrowRight class="size-4" aria-hidden="true" />
			</a>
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
