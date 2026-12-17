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
	import { viewer } from '#lib/viewer.svelte.js';
	import { confirmsDelete, DELETE_PHRASE, passStillRuns } from '#lib/account.js';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';
	/** Language names in their own language, for the language picker. */
	const LANGUAGE_NAMES: Record<string, string> = { de: 'Deutsch', en: 'English', uk: 'Українська' };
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
	// Account deletion: the dialog needs the exact phrase, and a running pass
	// is called out before anything is removed.
	let confirmDialog = $state<HTMLDialogElement | null>(null);
	let typed = $state('');
	let deleteFailed = $state(false);
	const passRuns = $derived(passStillRuns(viewer.expires));
	const allowed = $derived(confirmsDelete(typed));
	const passUntil = $derived(
		viewer.expires
			? new Date(viewer.expires).toLocaleDateString(localeState.value, { dateStyle: 'medium' })
			: ''
	);
	async function deleteAccount() {
		if (!allowed) return;
		deleteFailed = false;
		const response = await fetch('/api/account', { method: 'DELETE' });
		if (response.ok) {
			location.href = '/';
			return;
		}
		deleteFailed = true;
	}
	onMount(() => {
		void viewer.ensure();
	});
</script>

{#key localeState.value}
	<SeoHead {title} {description} path="/settings" />

	<main class="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
		<header class="max-w-2xl" use:reveal={{ y: 18 }}>
			<p class="st-eyebrow">Preferences</p>
			<h1 class="st-title">{title}</h1>
			<p class="mt-2 text-[var(--muted)]">{description}</p>
		</header>

		<div class="mt-8 grid gap-4 lg:grid-cols-2 lg:items-start">
			<section class="st-card" aria-labelledby="appearance-title" use:reveal={{ y: 18, delay: 60 }}>
				<div class="flex items-start gap-3">
					<span class="st-icon"><IconPalette class="size-4" aria-hidden="true" /></span>
					<div class="min-w-0">
						<h2 id="appearance-title" class="st-card-title">{s('settingsAppearance')}</h2>
						<p class="mt-0.5 text-sm text-[var(--muted)]">{s('settingsAppearanceText')}</p>
					</div>
				</div>
				<div class="mt-4 grid gap-2 sm:grid-cols-3" role="group" aria-label={s('appearance')}>
					{#each THEMES as theme (theme)}
						{@const Icon = ICON[theme]}
						{@const chosen = prefs.theme === theme}
						<button
							type="button"
							class="st-option flex-col {chosen ? 'is-on' : ''}"
							aria-pressed={chosen}
							onclick={() => setTheme(theme)}
						>
							<span
								class="flex h-12 w-full overflow-hidden rounded-md border border-[var(--line)]"
								style:background={previewOf(theme)}
								aria-hidden="true"
							>
								<span class="flex flex-1 flex-col gap-1 p-2">
									<span class="h-1 w-6 rounded-full" style:background={SWATCH[theme].accent}></span>
									<span
										class="h-3 w-full rounded border"
										style:background={SWATCH[theme].card}
										style:border-color={SWATCH[theme].line}
									></span>
								</span>
							</span>
							<span class="flex items-center gap-2">
								<span
									class="grid size-7 shrink-0 place-items-center rounded-md {chosen
										? 'bg-[var(--accent)] text-[var(--accent-ink)]'
										: 'bg-[var(--bg-2)] text-[var(--muted)]'}"
								>
									<Icon class="size-3.5" aria-hidden="true" />
								</span>
								<span class="min-w-0 text-left">
									<span class="block text-xs font-bold"
										>{s(`theme${theme[0].toUpperCase()}${theme.slice(1)}`)}</span
									>
									<span class="block truncate text-[0.65rem] text-[var(--muted)]"
										>{s(HINT_KEY[theme])}</span
									>
								</span>
								{#if chosen}
									<IconCheck
										class="ml-auto size-3.5 shrink-0 text-[var(--accent)]"
										aria-hidden="true"
									/>
								{/if}
							</span>
						</button>
					{/each}
				</div>
				{#if prefs.theme === 'system'}
					<p class="mt-3 flex items-center gap-1.5 text-xs text-[var(--muted)]">
						<IconMonitor class="size-3.5" aria-hidden="true" />
						{prefs.systemDark ? s('themeDark') : s('themeLight')}
						{prefs.telegram ? ' · Telegram' : ''}
					</p>
				{/if}
			</section>

			<section class="st-card" aria-labelledby="language-title" use:reveal={{ y: 18, delay: 120 }}>
				<div class="flex items-start gap-3">
					<span class="st-icon"><IconLanguages class="size-4" aria-hidden="true" /></span>
					<div class="min-w-0">
						<h2 id="language-title" class="st-card-title">{s('settingsLanguage')}</h2>
						<p class="mt-0.5 text-sm text-[var(--muted)]">{s('settingsLanguageText')}</p>
					</div>
				</div>
				<div class="mt-4 grid gap-2 sm:grid-cols-2" role="group" aria-label={s('language')}>
					{#each locales as locale (locale)}
						{@const chosen = localeState.value === locale}
						<button
							type="button"
							class="st-option items-center {chosen ? 'is-on' : ''}"
							aria-pressed={chosen}
							onclick={() => changeLocale(locale)}
						>
							<span
								class="rounded-md bg-[var(--bg-2)] px-1.5 py-0.5 text-xs font-bold tracking-wide uppercase"
								>{locale}</span
							>
							<span class="text-sm text-[var(--muted)]">
								{LANGUAGE_NAMES[locale] ?? locale}
							</span>
							{#if chosen}
								<IconCheck
									class="ml-auto size-4 shrink-0 text-[var(--accent)]"
									aria-hidden="true"
								/>
							{/if}
						</button>
					{/each}
				</div>
			</section>
		</div>

		<section class="mt-4" use:reveal={{ y: 18, delay: 180 }}>
			<a href="/changelog" class="st-card st-link-card group">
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

		{#if viewer.signedIn}
			<section class="mt-4" use:reveal={{ y: 18, delay: 210 }}>
				<div class="st-card">
					<h2 class="st-card-title" id="account-title">{s('settingsAccount')}</h2>
					<p class="mt-1 text-sm text-[var(--muted)]">{s('settingsDeleteText')}</p>
					<button
						type="button"
						class="mt-4 inline-flex items-center gap-2 rounded-full border border-[var(--error,#dc2626)] px-4 py-2 text-sm font-bold text-[var(--error,#dc2626)] transition hover:bg-[var(--error,#dc2626)] hover:text-white"
						onclick={() => confirmDialog?.showModal()}
					>
						{s('settingsDeleteAccount')}
					</button>
				</div>
			</section>
		{/if}

		<nav
			class="mt-8 flex flex-wrap gap-2 border-t border-[var(--line)] pt-6"
			aria-label="Related pages"
			use:reveal={{ y: 18, delay: 240 }}
		>
			<a class="st-pill" href="/brand">{s('brandTitle')}</a>
			<a class="st-pill" href="/profile">{m.profileTitle()}</a>
			<a class="st-pill" href="/changelog">{s('settingsChangelog')}</a>
		</nav>
		<SiteFooter />
	</main>

	<dialog
		bind:this={confirmDialog}
		class="m-auto w-[min(28rem,92vw)] rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 text-[var(--ink)] backdrop:bg-black/50"
		aria-labelledby="delete-title"
		onclick={(event) => {
			if (event.target === confirmDialog) confirmDialog?.close();
		}}
	>
		<h2 id="delete-title" class="text-lg font-extrabold text-[var(--strong)]">
			{s('settingsDeleteAccount')}
		</h2>
		{#if passRuns}
			<p
				class="mt-3 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] p-3 text-sm font-semibold"
			>
				{m.settingsDeletePassWarning({ plan: viewer.role.toUpperCase(), date: passUntil })}
			</p>
		{/if}
		<p class="mt-3 text-sm text-[var(--muted)]">{s('settingsDeletePushWarning')}</p>
		<label class="mt-4 block text-sm font-semibold">
			{m.settingsDeleteConfirmLabel({ phrase: DELETE_PHRASE })}
			<input
				class="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 font-mono text-sm"
				bind:value={typed}
				autocomplete="off"
				spellcheck="false"
				placeholder={DELETE_PHRASE}
			/>
		</label>
		{#if deleteFailed}
			<p class="mt-2 text-sm font-semibold text-[var(--error,#dc2626)]">
				{s('settingsDeleteFailed')}
			</p>
		{/if}
		<div class="mt-5 flex flex-wrap justify-end gap-2">
			<button
				type="button"
				class="rounded-full border border-[var(--line)] px-4 py-2 text-sm font-bold"
				onclick={() => confirmDialog?.close()}>{s('settingsDeleteCancel')}</button
			>
			<button
				type="button"
				class="rounded-full bg-[var(--error,#dc2626)] px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
				disabled={!allowed}
				onclick={deleteAccount}>{s('settingsDeleteButton')}</button
			>
		</div>
	</dialog>
{/key}

<style>
	.st-eyebrow {
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--accent);
	}
	.st-title {
		margin-top: 0.25rem;
		font-size: 1.9rem;
		font-weight: 800;
		letter-spacing: -0.02em;
		color: var(--strong);
	}
	.st-card {
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 1.15rem;
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.04);
	}
	.st-icon {
		display: grid;
		width: 2.25rem;
		height: 2.25rem;
		flex-shrink: 0;
		place-items: center;
		border-radius: 0.7rem;
		background: var(--accent-soft);
		color: var(--accent);
	}
	.st-card-title {
		font-size: 1rem;
		font-weight: 800;
		color: var(--strong);
	}
	.st-option {
		display: flex;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		padding: 0.6rem;
		text-align: left;
		transition:
			border-color 150ms ease,
			background-color 150ms ease;
	}
	.st-option:hover {
		border-color: color-mix(in srgb, var(--accent) 60%, var(--line));
	}
	.st-option.is-on {
		border-color: var(--accent);
		background: var(--accent-soft);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 25%, transparent);
	}
	.st-link-card {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		overflow: hidden;
		transition:
			border-color 150ms ease,
			transform 150ms ease,
			box-shadow 150ms ease;
	}
	.st-link-card:hover {
		transform: translateY(-2px);
		border-color: var(--accent);
		box-shadow: 0 10px 24px -18px rgb(0 0 0 / 0.5);
	}
	.st-pill {
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--card);
		padding: 0.4rem 0.9rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--ink);
		transition:
			border-color 150ms ease,
			color 150ms ease;
	}
	.st-pill:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	@media (prefers-reduced-motion: reduce) {
		.st-option,
		.st-link-card,
		.st-pill {
			transition: none;
		}
		.st-link-card:hover {
			transform: none;
		}
	}
</style>
