<script lang="ts">
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { onMount, type Component } from 'svelte';
	import IconMonitor from '~icons/lucide/monitor';
	import IconSun from '~icons/lucide/sun';
	import IconMoon from '~icons/lucide/moon';
	import IconCheck from '~icons/lucide/check';
	import IconPalette from '~icons/lucide/palette';
	import IconLanguages from '~icons/lucide/languages';
	import IconChevronRight from '~icons/lucide/chevron-right';
	import IconUser from '~icons/lucide/user';
	import IconTriangleAlert from '~icons/lucide/triangle-alert';
	import SeoHead from '#lib/SeoHead.svelte';
	import { formatDate } from '#lib/date.js';
	import { reveal } from '#lib/reveal.js';
	import { m } from '#lib/paraglide/messages.js';
	import { locales } from '#lib/paraglide/runtime.js';
	import { changeLocale, localeState } from '#lib/locale.svelte.js';
	import { prefs, setTheme, THEMES, type Theme } from '#lib/prefs.svelte.js';
	import { viewer } from '#lib/viewer.svelte.js';
	import { confirmsDelete, DELETE_PHRASE, passStillRuns } from '#lib/account.js';
	import type { PageProps } from './$types';

	/** Language names in their own language, for the language picker. */
	const LANGUAGE_NAMES: Record<string, string> = { de: 'Deutsch', en: 'English', uk: 'Українська' };
	// The two latest entries, sent with the page data (the full changelog is ~90 kB).
	let { data }: PageProps = $props();
	const recent = $derived(data.recent);
	const title = $derived(m.settingsTitle());
	const description = $derived(m.settingsDescription());
	const ICON: Record<Theme, Component> = { system: IconMonitor, light: IconSun, dark: IconMoon };
	/** The literal theme colours from app.css, for the little previews. */
	const SWATCH: Record<Theme, { bg: string; card: string; line: string; accent: string }> = {
		system: { bg: '#eef5fb', card: '#ffffff', line: '#c9d9ea', accent: '#0974ad' },
		light: { bg: '#eef5fb', card: '#ffffff', line: '#c9d9ea', accent: '#0974ad' },
		dark: { bg: '#06142a', card: '#0d2648', line: '#1c3a63', accent: '#2ec5ff' }
	};
	const previewOf = (theme: Theme) =>
		theme === 'system'
			? `linear-gradient(90deg, ${SWATCH.light.bg} 50%, ${SWATCH.dark.bg} 50%)`
			: SWATCH[theme].bg;
	// Looked up while rendering, so the hints follow a language switch.
	const THEME_TEXT: Record<Theme, { label: () => string; hint: () => string }> = {
		system: { label: m.themeSystem, hint: m.themeSystemHint },
		light: { label: m.themeLight, hint: m.themeLightHint },
		dark: { label: m.themeDark, hint: m.themeDarkHint }
	};
	// The role's label where one exists; pass tiers fall back to their name.
	const roleLabel = $derived(
		viewer.role === 'admin'
			? m.profileRoleAdmin()
			: viewer.role === 'editor'
				? m.profileRoleEditor()
				: viewer.role === 'free'
					? m.profileRoleFree()
					: viewer.role.toUpperCase()
	);
	// Epoch numbers arrive in seconds or milliseconds; formatDate tells them apart.
	const passUntil = $derived(formatDate(viewer.expires));
	// Account deletion: the dialog needs the exact phrase, and a running pass
	// is called out before anything is removed.
	let confirmDialog = $state<HTMLDialogElement | null>(null);
	let phraseInput = $state<HTMLInputElement | null>(null);
	let typed = $state('');
	let deleteFailed = $state(false);
	const passRuns = $derived(passStillRuns(viewer.expires));
	const allowed = $derived(confirmsDelete(typed));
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
	function openDeleteDialog() {
		typed = '';
		deleteFailed = false;
		confirmDialog?.showModal();
		phraseInput?.focus();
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
						<h2 id="appearance-title" class="st-card-title">{m.settingsAppearance()}</h2>
						<p class="mt-0.5 text-sm text-[var(--muted)]">{m.settingsAppearanceText()}</p>
					</div>
				</div>
				<div class="mt-4 grid gap-2 sm:grid-cols-3" role="group" aria-label={m.appearance()}>
					{#each THEMES as theme (theme)}
						{const Icon = $derived(ICON[theme])}
						{const chosen = $derived(prefs.theme === theme)}
						<button
							type="button"
							class="st-option flex-col {chosen ? 'is-on' : ''}"
							aria-pressed={chosen}
							onclick={() => setTheme(theme)}
						>
							<span
								class="st-swatch relative flex h-14 w-full overflow-hidden rounded-md border border-[var(--line)]"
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
									<span
										class="h-2 w-2/3 rounded-full opacity-60"
										style:background={SWATCH[theme].line}
									></span>
								</span>
								{#if chosen}
									<span class="st-swatch-check">
										<IconCheck class="size-3" aria-hidden="true" />
									</span>
								{/if}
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
									<span class="block text-xs font-bold">{THEME_TEXT[theme].label()}</span>
									<span class="block truncate text-[0.65rem] text-[var(--muted)]"
										>{THEME_TEXT[theme].hint()}</span
									>
								</span>
							</span>
						</button>
					{/each}
				</div>
				<div class="mt-3 flex flex-wrap items-center justify-between gap-2">
					{#if prefs.theme === 'system'}
						<p class="flex items-center gap-1.5 text-xs text-[var(--muted)]" aria-live="polite">
							<IconMonitor class="size-3.5" aria-hidden="true" />
							{prefs.systemDark ? m.themeDark() : m.themeLight()}
							{prefs.telegram ? ' · Telegram' : ''}
						</p>
					{:else}
						<button type="button" class="st-reset" onclick={() => setTheme('system')}>
							{m.settingsResetTheme()}
						</button>
					{/if}
				</div>
			</section>

			<section class="st-card" aria-labelledby="language-title" use:reveal={{ y: 18, delay: 120 }}>
				<div class="flex items-start gap-3">
					<span class="st-icon"><IconLanguages class="size-4" aria-hidden="true" /></span>
					<div class="min-w-0">
						<h2 id="language-title" class="st-card-title">{m.settingsLanguage()}</h2>
						<p class="mt-0.5 text-sm text-[var(--muted)]">{m.settingsLanguageText()}</p>
					</div>
				</div>
				<div class="mt-4 grid gap-2 sm:grid-cols-2" role="group" aria-label={m.language()}>
					{#each locales as locale (locale)}
						{const chosen = $derived(localeState.value === locale)}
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

		{#if viewer.signedIn}
			<section
				class="st-card mt-4"
				aria-labelledby="account-title"
				use:reveal={{ y: 18, delay: 180 }}
			>
				<div class="flex items-start gap-3">
					<span class="st-icon"><IconUser class="size-4" aria-hidden="true" /></span>
					<div class="min-w-0 flex-1">
						<h2 id="account-title" class="st-card-title">{m.settingsAccount()}</h2>
						<p
							class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--muted)]"
						>
							<span>{m.settingsSignedInAs({ name: viewer.user?.name ?? '' })}</span>
							<span class="st-badge">{roleLabel}</span>
						</p>
						{#if passUntil}
							<p class="mt-1 text-sm text-[var(--muted)]">
								{m.settingsPassUntil({ date: passUntil })}
							</p>
						{/if}
						<a href="/profile" class="st-inline-link">
							{m.profileTitle()}
							<IconChevronRight class="size-3.5" aria-hidden="true" />
						</a>
					</div>
				</div>

				<div class="st-danger">
					<p class="st-danger-title">
						<IconTriangleAlert class="size-3.5" aria-hidden="true" />
						{m.settingsDangerZone()}
					</p>
					<p class="mt-1 text-sm text-[var(--muted)]">{m.settingsDeleteText()}</p>
					<button type="button" class="st-danger-button" onclick={openDeleteDialog}>
						{m.settingsDeleteAccount()}
					</button>
				</div>
			</section>
		{/if}

		<section class="mt-4" use:reveal={{ y: 18, delay: 210 }}>
			<a href="/changelog" class="st-card st-link-card group">
				<span class="min-w-0 flex-1">
					<strong class="block text-lg font-extrabold text-[var(--strong)]"
						>{m.settingsChangelog()}</strong
					>
					<span class="mt-1 block text-sm text-[var(--muted)]">{m.settingsChangelogText()}</span>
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
			class="mt-8 flex flex-wrap gap-2 border-t border-[var(--line)] pt-6"
			aria-label={m.settingsRelated()}
			use:reveal={{ y: 18, delay: 240 }}
		>
			<a class="st-pill" href="/brand">{m.brandTitle()}</a>
			<a class="st-pill" href="/profile">{m.profileTitle()}</a>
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
		<h2
			id="delete-title"
			class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]"
		>
			<span class="st-dialog-icon">
				<IconTriangleAlert class="size-4" aria-hidden="true" />
			</span>
			{m.settingsDeleteAccount()}
		</h2>
		{#if passRuns}
			<p
				class="mt-3 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] p-3 text-sm font-semibold"
			>
				{m.settingsDeletePassWarning({ plan: viewer.role.toUpperCase(), date: passUntil })}
			</p>
		{/if}
		<p class="mt-3 text-sm text-[var(--muted)]">{m.settingsDeletePushWarning()}</p>
		<label class="mt-4 block text-sm font-semibold">
			{m.settingsDeleteConfirmLabel({ phrase: DELETE_PHRASE })}
			<input
				bind:this={phraseInput}
				class="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 font-mono text-sm focus:border-[var(--accent)] focus:outline-none"
				bind:value={typed}
				autocomplete="off"
				spellcheck="false"
				placeholder={DELETE_PHRASE}
			/>
		</label>
		{#if deleteFailed}
			<p class="mt-2 text-sm font-semibold text-[var(--error,#dc2626)]">
				{m.settingsDeleteFailed()}
			</p>
		{/if}
		<div class="mt-5 flex flex-wrap justify-end gap-2">
			<button
				type="button"
				class="rounded-full border border-[var(--line)] px-4 py-2 text-sm font-bold"
				onclick={() => confirmDialog?.close()}>{m.settingsDeleteCancel()}</button
			>
			<button
				type="button"
				class="rounded-full bg-[var(--error,#dc2626)] px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
				disabled={!allowed}
				onclick={deleteAccount}>{m.settingsDeleteButton()}</button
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
	.st-swatch-check {
		position: absolute;
		right: 0.35rem;
		bottom: 0.35rem;
		display: grid;
		place-items: center;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 999px;
		background: var(--accent);
		color: var(--accent-ink);
		box-shadow: 0 1px 4px rgb(0 0 0 / 0.25);
	}
	.st-reset {
		font-size: 0.72rem;
		font-weight: 700;
		color: var(--muted);
		text-decoration: underline;
		text-underline-offset: 0.2em;
		transition: color 150ms ease;
	}
	.st-reset:hover {
		color: var(--strong);
	}
	.st-badge {
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--bg-2);
		padding: 0.05rem 0.5rem;
		font-size: 0.65rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--strong);
	}
	.st-inline-link {
		display: inline-flex;
		align-items: center;
		gap: 0.15rem;
		margin-top: 0.35rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--accent);
	}
	.st-inline-link:hover {
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.st-danger {
		margin-top: 1.1rem;
		border-top: 1px solid var(--line);
		padding-top: 0.9rem;
	}
	.st-danger-title {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--error, #dc2626);
	}
	.st-danger-button {
		margin-top: 0.75rem;
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		border-radius: 999px;
		border: 1px solid var(--error, #dc2626);
		padding: 0.4rem 1rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--error, #dc2626);
		transition:
			background-color 150ms ease,
			color 150ms ease;
	}
	.st-danger-button:hover {
		background: var(--error, #dc2626);
		color: white;
	}
	.st-dialog-icon {
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 999px;
		background: color-mix(in srgb, var(--error, #dc2626) 14%, transparent);
		color: var(--error, #dc2626);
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
		.st-pill,
		.st-danger-button,
		.st-reset {
			transition: none;
		}
		.st-link-card:hover {
			transform: none;
		}
	}
</style>
