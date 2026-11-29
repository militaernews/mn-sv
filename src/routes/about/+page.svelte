<script lang="ts">
	import SiteFooter from '#lib/SiteFooter.svelte';
	import IconSend from '~icons/lucide/send';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconBook from '~icons/lucide/book-open';
	import IconScale from '~icons/lucide/scale';
	import IconGrid from '~icons/lucide/layout-grid';
	import IconTrophy from '~icons/lucide/trophy';
	import IconExternal from '~icons/lucide/external-link';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { CHANNELS, CONTACT } from '#lib/projects.js';
	import { REACH } from '#lib/reach.js';
	import { ABOUT_STORY } from '#lib/aboutStory.js';
	import { formatDate } from '#lib/date.js';
	import { LEGAL_HREF, LEGAL_LABELS, LEGAL_SLUGS } from '#lib/legal.js';
	import { openExternal } from '#lib/telegram.js';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
	const story = $derived(ABOUT_STORY[localeState.value]);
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
				<h1 class="text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
					{story.headline}
				</h1>
				<p class="mt-3 text-lg leading-relaxed text-[var(--muted)]">{story.lead}</p>
				<a
					href={REACH.tgstat}
					target="_blank"
					rel="noopener noreferrer"
					class="mt-5 inline-flex items-center gap-2 rounded-full border border-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent)] transition-colors hover:bg-[var(--accent-soft)]"
				>
					<IconTrophy class="size-4" aria-hidden="true" />
					{REACH.rank}
					<IconExternal class="size-3.5" aria-hidden="true" />
				</a>
			</div>
		</section>

		{#each story.sections as section (section.title)}
			<section
				class="about-rise mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm sm:p-8"
			>
				<h2 class="text-xl font-extrabold text-[var(--strong)]">{section.title}</h2>
				{#each section.paragraphs as paragraph}
					<p class="mt-3 text-sm leading-relaxed text-[var(--muted)]">{paragraph}</p>
				{/each}
			</section>
		{/each}

		<div class="mt-10 grid gap-4">
			<section
				class="about-rise rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm sm:p-8"
			>
				<h2 class="text-xl font-extrabold text-[var(--strong)]">{s('aboutReach')}</h2>
				<p class="mt-2 text-sm text-[var(--muted)]">{s('aboutReachText')}</p>
				<div class="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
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
						<strong class="block text-2xl text-[var(--accent)]">
							{REACH.err === null ? '—' : `${REACH.err}%`}
						</strong>
						<span class="text-xs text-[var(--muted)]">{s('aboutErr')}</span>
					</div>
					<div class="rounded-xl bg-[var(--bg-2)] p-4 text-center">
						<strong class="block text-2xl text-[var(--accent)]">
							{REACH.err24 === null ? '—' : `${REACH.err24}%`}
						</strong>
						<span class="text-xs text-[var(--muted)]">{s('aboutErr24')}</span>
					</div>
				</div>
				<p class="mt-3 text-xs text-[var(--muted)]">
					{s('aboutReachNote')} · {formatDate(REACH.asOf)} ·
					<a
						href={REACH.tgstat}
						target="_blank"
						rel="noopener noreferrer"
						class="text-[var(--accent)] hover:underline"
					>
						{s('aboutTgstat')}
					</a>
				</p>
			</section>

			<section
				class="about-rise rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm sm:p-8"
			>
				<span
					class="grid size-11 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"
				>
					<IconSend class="size-5" aria-hidden="true" />
				</span>
				<h2 class="mt-4 text-xl font-extrabold text-[var(--strong)]">{s('aboutSupport')}</h2>
				<p class="mt-2 text-sm leading-relaxed text-[var(--muted)]">{s('aboutSupportText')}</p>
				<a
					href={CONTACT}
					onclick={(event) => {
						event.preventDefault();
						openExternal(CONTACT);
					}}
					class="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-[var(--accent-ink)] shadow-sm transition hover:brightness-110"
				>
					{s('aboutSupportCta')}
					<IconArrowRight class="size-4" aria-hidden="true" />
				</a>
			</section>

			<section
				class="about-rise rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-sm sm:p-8"
			>
				<span
					class="grid size-11 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"
				>
					<IconScale class="size-5" aria-hidden="true" />
				</span>
				<h2 class="mt-4 text-xl font-extrabold text-[var(--strong)]">{s('aboutLegal')}</h2>
				<p class="mt-2 text-sm leading-relaxed text-[var(--muted)]">{s('aboutLegalText')}</p>
				<ul class="mt-5 grid gap-2 sm:grid-cols-2">
					{#each LEGAL_SLUGS as slug (slug)}
						<li>
							<a
								href={LEGAL_HREF(slug)}
								class="flex items-center justify-between rounded-xl border border-[var(--line)] px-4 py-3 text-sm font-semibold transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
							>
								{LEGAL_LABELS[slug][localeState.value]}
								<IconArrowRight class="size-4" aria-hidden="true" />
							</a>
						</li>
					{/each}
				</ul>
			</section>

			<div class="grid gap-4 sm:grid-cols-2">
				<section class="about-rise rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6">
					<span
						class="grid size-11 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"
					>
						<IconBook class="size-5" aria-hidden="true" />
					</span>
					<h2 class="mt-4 text-lg font-extrabold text-[var(--strong)]">{s('aboutHandbook')}</h2>
					<p class="mt-2 text-sm text-[var(--muted)]">{s('aboutHandbookText')}</p>
					<a
						href="/docs"
						class="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[var(--accent)] hover:underline"
					>
						{s('aboutHandbookCta')}
						<IconArrowRight class="size-4" aria-hidden="true" />
					</a>
				</section>
				<section class="about-rise rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6">
					<span
						class="grid size-11 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"
					>
						<IconGrid class="size-5" aria-hidden="true" />
					</span>
					<h2 class="mt-4 text-lg font-extrabold text-[var(--strong)]">{s('navTools')}</h2>
					<p class="mt-2 text-sm text-[var(--muted)]">{s('aboutToolsText')}</p>
					<a
						href="/#tools"
						class="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[var(--accent)] hover:underline"
					>
						{s('aboutHomeCta')}
						<IconArrowRight class="size-4" aria-hidden="true" />
					</a>
				</section>
			</div>
		</div>

		<SiteFooter />
	</main>
{/key}
