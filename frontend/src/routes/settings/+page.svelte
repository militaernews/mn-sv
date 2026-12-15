<script lang="ts">
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { onMount, type Component } from 'svelte';
	import IconMonitor from '~icons/lucide/monitor';
	import IconSun from '~icons/lucide/sun';
	import IconMoon from '~icons/lucide/moon';
	import IconCheck from '~icons/lucide/check';
	import IconSettings from '~icons/lucide/settings';
	import IconPalette from '~icons/lucide/palette';
	import IconLanguages from '~icons/lucide/languages';
	import IconChevronRight from '~icons/lucide/chevron-right';
	import SeoHead from '#lib/SeoHead.svelte';
	import { reveal } from '#lib/reveal.js';
	import { m } from '#lib/paraglide/messages.js';
	import { locales } from '#lib/paraglide/runtime.js';
	import { changeLocale, localeState } from '#lib/locale.svelte.js';
	import { prefs, setTheme, THEMES, type Theme } from '#lib/prefs.svelte.js';
	import type { Release } from '#lib/changelog.js';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
	// The full changelog is ~90 kB: fetch it after the page is interactive, when
	// the two latest entries are actually needed for the card.
	let recent = $state<Release[]>([]);
	onMount(() => {
		void import('#lib/changelog.js').then(({ CHANGELOG }) => (recent = CHANGELOG.slice(0, 2)));
	});
	const title = $derived(s('settingsTitle'));
	const description = $derived(s('settingsDescription'));
	const ICON: Record<Theme, Component> = { system: IconMonitor, light: IconSun, dark: IconMoon };
	/** The literal theme colours from app.css, for the little previews. */
	const SWATCH: Record<Theme, { bg: string; card: string; line: string; accent: string }> = {
		system: { bg: '#eef5fb', card: '#ffffff', line: '#c9d9ea', accent: '#0a7fbf' },
		light: { bg: '#eef5fb', card: '#ffffff', line: '#c9d9ea', accent: '#0a7fbf' },
		dark: { bg: '#06142a', card: '#0d2648', line: '#1c3a63', accent: '#2ec5ff' }
	};
	const previewOf = (theme: Theme) =>
		theme === 'system'
			? `linear-gradient(90deg, ${SWATCH.light.bg} 50%, ${SWATCH.dark.bg} 50%)`
			: SWATCH[theme].bg;
	// Looked up while rendering, so the hints follow a language switch.
	const HINT_KEY: Record<Theme, string> = {
		system: 'themeSystemHint',
		light: 'themeLightHint',
		dark: 'themeDarkHint'
	};
	const option = 'flex gap-3 rounded-xl border px-4 py-3 text-left transition-colors';
	const active =
		'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--strong)] ring-1 ring-[var(--accent)]/25 shadow-sm';
	const idle = 'border-[var(--line)] bg-[var(--card)] hover:border-[var(--accent)]/60';
</script>

{#key localeState.value}
	<SeoHead {title} {description} path="/settings" />

	<main class="mx-auto max-w-5xl px-4 py-12 sm:px-6">
		<div use:reveal={{ y: 18 }}>
			<span
				class="grid size-11 place-items-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]"
			>
				<IconSettings class="size-5" aria-hidden="true" />
			</span>
			<h1 class="mt-4 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
				{title}
			</h1>
			<p class="mt-2 text-[var(--muted)]">{description}</p>
			<span
				class="mt-5 block h-1 w-16 rounded-full bg-gradient-to-r from-[var(--accent)] to-[var(--strong)]"
			></span>
		</div>

		<div class="mt-10 grid gap-8 lg:grid-cols-2 lg:items-start">
			<section aria-labelledby="appearance-title" use:reveal={{ y: 18, delay: 60 }}>
				<h2
					id="appearance-title"
					class="flex items-center gap-2.5 text-xl font-extrabold text-[var(--strong)]"
				>
					<span
						class="grid size-8 place-items-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]"
					>
						<IconPalette class="size-4" aria-hidden="true" />
					</span>
					{s('settingsAppearance')}
				</h2>
				<p class="mt-1 text-sm text-[var(--muted)]">{s('settingsAppearanceText')}</p>
				<div class="mt-4 grid gap-3 sm:grid-cols-3" role="group" aria-label={s('appearance')}>
					{#each THEMES as theme (theme)}
						{@const Icon = ICON[theme]}
						{@const chosen = prefs.theme === theme}
						<button
							type="button"
							class="{option} flex-col {chosen ? active : idle}"
							aria-pressed={chosen}
							onclick={() => setTheme(theme)}
						>
							<span
								class="flex h-14 w-full overflow-hidden rounded-lg border border-[var(--line)]"
								style:background={previewOf(theme)}
								aria-hidden="true"
							>
								<span class="flex flex-1 flex-col gap-1.5 p-2.5">
									<span class="h-1.5 w-8 rounded-full" style:background={SWATCH[theme].accent}
									></span>
									<span
										class="h-4 w-full rounded border"
										style:background={SWATCH[theme].card}
										style:border-color={SWATCH[theme].line}
									></span>
								</span>
							</span>
							<span class="flex items-center gap-3">
								<span
									class="grid size-9 shrink-0 place-items-center rounded-lg {chosen
										? 'bg-[var(--accent)] text-[var(--accent-ink)]'
										: 'bg-[var(--bg-2)] text-[var(--muted)]'}"
								>
									<Icon class="size-4" aria-hidden="true" />
								</span>
								<span class="min-w-0">
									<span class="block text-sm font-bold"
										>{s(`theme${theme[0].toUpperCase()}${theme.slice(1)}`)}</span
									>
									<span class="block text-xs text-[var(--muted)]">{s(HINT_KEY[theme])}</span>
								</span>
								<span class="ml-auto grid w-4 shrink-0 place-items-center">
									{#if chosen}
										<IconCheck class="size-4 text-[var(--accent)]" aria-hidden="true" />
									{/if}
								</span>
							</span>
						</button>
					{/each}
				</div>
				{#if prefs.theme === 'system'}
					<p class="mt-2 flex items-center gap-1.5 text-xs text-[var(--muted)]">
						<IconMonitor class="size-3.5" aria-hidden="true" />
						{prefs.systemDark ? s('themeDark') : s('themeLight')}
						{prefs.telegram ? ' · Telegram' : ''}
					</p>
				{/if}
			</section>

			<section aria-labelledby="language-title" use:reveal={{ y: 18, delay: 120 }}>
				<h2
					id="language-title"
					class="flex items-center gap-2.5 text-xl font-extrabold text-[var(--strong)]"
				>
					<span
						class="grid size-8 place-items-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]"
					>
						<IconLanguages class="size-4" aria-hidden="true" />
					</span>
					{s('settingsLanguage')}
				</h2>
				<p class="mt-1 text-sm text-[var(--muted)]">{s('settingsLanguageText')}</p>
				<div class="mt-4 grid gap-3 sm:grid-cols-2" role="group" aria-label={s('language')}>
					{#each locales as locale (locale)}
						{@const chosen = localeState.value === locale}
						<button
							type="button"
							class="{option} items-center {chosen ? active : idle}"
							aria-pressed={chosen}
							onclick={() => changeLocale(locale)}
						>
							<span
								class="rounded-md bg-[var(--bg-2)] px-1.5 py-0.5 text-xs font-bold tracking-wide uppercase"
								>{locale}</span
							>
							<span class="text-sm text-[var(--muted)]">
								{locale === 'de' ? 'Deutsch' : 'English'}
							</span>
							<span class="ml-auto grid w-4 shrink-0 place-items-center">
								{#if chosen}
									<IconCheck class="size-4 text-[var(--accent)]" aria-hidden="true" />
								{/if}
							</span>
						</button>
					{/each}
				</div>
			</section>
		</div>

		<section class="mt-10" use:reveal={{ y: 18, delay: 180 }}>
			<a
				href="/changelog"
				class="group flex items-center justify-between gap-3 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--accent)] hover:shadow-md"
			>
				<span class="min-w-0 flex-1">
					<strong class="block text-lg font-extrabold text-[var(--strong)]"
						>{s('settingsChangelog')}</strong
					>
					<span class="mt-1 block text-sm text-[var(--muted)]">{s('settingsChangelogText')}</span>
					<span class="mt-3 block min-h-14 space-y-1 border-t border-[var(--line)] pt-3">
						{#each recent as release (release.date)}
							<span class="flex min-w-0 items-baseline gap-2 text-sm">
								<span class="shrink-0 text-xs font-bold tracking-wide text-[var(--muted)] uppercase"
									>{release.date}</span
								>
								<span class="min-w-0 truncate text-[var(--ink)]"
									>{release.title ?? release.changes[0]?.text ?? ''}</span
								>
							</span>
						{/each}
					</span>
				</span>
				<IconChevronRight
					class="size-5 shrink-0 text-[var(--accent)] transition-transform duration-200 group-hover:translate-x-1"
					aria-hidden="true"
				/>
			</a>
		</section>

		<nav
			class="mt-10 flex flex-wrap gap-2 border-t border-[var(--line)] pt-6"
			use:reveal={{ y: 18, delay: 240 }}
		>
			<a
				class="rounded-full border border-[var(--line)] bg-[var(--card)] px-3.5 py-1.5 text-sm font-semibold text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
				href="/brand">{s('brandTitle')}</a
			>
		</nav>
		<SiteFooter />
	</main>
{/key}
