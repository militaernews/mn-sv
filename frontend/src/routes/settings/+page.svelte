<script lang="ts">
	import { onMount } from 'svelte';
	import { snapshot } from '$app/navigation';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconCheck from '~icons/lucide/check';
	import IconKeyboard from '~icons/lucide/keyboard';
	import IconPalette from '~icons/lucide/palette';
	import IconScale from '~icons/lucide/scale';
	import IconUser from '~icons/lucide/user';
	import AccountNav from '#lib/AccountNav.svelte';
	import PageHeader from '#lib/PageHeader.svelte';
	import PageShell from '#lib/PageShell.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import { passStillRuns } from '#lib/account.js';
	import { formatDate } from '#lib/date.js';
	import { changeLocale, contentLang, localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { isLocale, locales, type Locale } from '#lib/paraglide/runtime.js';
	import { revealing } from '#lib/reveal.js';
	import BrowserMemory from '#lib/settings/BrowserMemory.svelte';
	import DeleteAccount from '#lib/settings/DeleteAccount.svelte';
	import ThemeChoice from '#lib/settings/ThemeChoice.svelte';
	import { shortcuts } from '#lib/shortcuts.svelte.js';
	import { toasts } from '#lib/toast.svelte.js';
	import { viewer } from '#lib/viewer.svelte.js';
	import { whatsNew } from '#lib/whatsNew.svelte.js';
	import type { PageProps } from './$types';

	/** Every language in its own words, so nobody has to read the current one. */
	const LANGUAGE_NAMES: Record<Locale, string> = {
		de: 'Deutsch',
		en: 'English',
		uk: 'Українська'
	};

	let { data }: PageProps = $props();
	const lang = $derived(contentLang(localeState.value));

	/* The page loads again in the new language. The way back is offered in the one before. */
	let before: Locale | null = null;
	function speak(locale: Locale) {
		if (locale === localeState.value) return;
		before = localeState.value;
		changeLocale(locale);
	}
	snapshot<string | null>({
		id: 'settings-language',
		capture: () => before,
		restore: (value) => {
			if (!value || !isLocale(value) || value === localeState.value) return;
			toasts.show(m.settingsLanguageNow(), {
				duration: 12_000,
				action: {
					label: m.settingsLanguageBack({}, { locale: value }),
					run: () => changeLocale(value)
				}
			});
		}
	});

	const role = $derived(
		{
			admin: m.profileRoleAdmin,
			editor: m.profileRoleEditor,
			max: m.planMax,
			pro: m.planPro,
			free: m.profileRoleFree
		}[viewer.role]()
	);
	const passUntil = $derived(passStillRuns(viewer.expires) ? formatDate(viewer.expires) : '');

	onMount(() => void viewer.ensure());
</script>

{#key localeState.value}
	<SeoHead title={m.settingsTitle()} description={m.settingsDescription()} path="/settings" />

	<PageShell>
		<PageHeader title={m.settingsTitle()} lead={m.settingsDescription()} />
		<AccountNav />

		<div class="layout">
			<div class="choices">
				<section aria-labelledby="appearance-title">
					<h2 id="appearance-title">{m.settingsAppearance()}</h2>
					<ThemeChoice />
				</section>

				<section aria-labelledby="language-title">
					<h2 id="language-title">{m.settingsLanguage()}</h2>
					<fieldset class="languages">
						<legend class="sr-only">{m.settingsLanguage()}</legend>
						{#each locales as locale (locale)}
							{const chosen = $derived(localeState.value === locale)}
							<label class={['language', chosen && 'is-on']}>
								<input
									type="radio"
									name="language"
									value={locale}
									lang={locale}
									class="sr-only"
									checked={chosen}
									onchange={() => speak(locale)}
								/>
								<span class="code" aria-hidden="true">{locale}</span>
								<span class="min-w-0">
									<strong>{LANGUAGE_NAMES[locale]}</strong>
									<small>{m.settingsLanguageCovers({}, { locale })}</small>
								</span>
								<IconCheck class="tick size-5 shrink-0" aria-hidden="true" />
							</label>
						{/each}
					</fieldset>
				</section>

				<section aria-labelledby="memory-title" {@attach revealing({ y: 14 })}>
					<h2 id="memory-title">{m.settingsMemoryTitle()}</h2>
					<p class="lead">{m.settingsMemoryText()}</p>
					<BrowserMemory guides={data.guides[lang]} papers={data.papers} />
				</section>
			</div>

			<div class="side">
				<section class="box" aria-labelledby="account-title">
					<h2 id="account-title">{m.settingsAccount()}</h2>
					{#if viewer.signedIn}
						<p>
							{m.settingsSignedInAs({ name: viewer.user?.name ?? '' })}
							<span class="role">{role}</span>
						</p>
						{#if passUntil}<p class="muted">{m.settingsPassUntil({ date: passUntil })}</p>{/if}
						<a class="go" href="/profile">
							{m.profileTitle()}
							<IconArrowRight class="size-4" aria-hidden="true" />
						</a>
						<div class="leave">
							<p class="muted">{m.settingsDeleteText()}</p>
							<DeleteAccount
								pass={passUntil &&
									m.settingsDeletePassWarning({
										plan: viewer.role.toUpperCase(),
										date: passUntil
									})}
							/>
						</div>
					{:else}
						<p class="muted">{m.settingsSignedOut()}</p>
						{#if viewer.loaded}
							<a class="go" href="/login?next=%2Fsettings">
								<IconUser class="size-4" aria-hidden="true" />
								{m.navLogin()}
							</a>
						{/if}
					{/if}
				</section>

				<section class="box news">
					<h2>
						{m.settingsChangelog()}
						{#if whatsNew.fresh}<span class="role is-new">{m.homeUpdateSince()}</span>{/if}
					</h2>
					<ul>
						{#each data.recent as release (release.date)}
							<li>
								<time datetime={release.date}>{formatDate(release.date)}</time>
								<span lang="en">{release.text}</span>
							</li>
						{/each}
					</ul>
					<a class="go" href="/changelog">
						{m.homeUpdateCta()}
						<IconArrowRight class="size-4" aria-hidden="true" />
					</a>
				</section>

				<nav class="box more" aria-label={m.settingsRelated()}>
					<button type="button" onclick={() => (shortcuts.open = true)}>
						<IconKeyboard class="size-5" aria-hidden="true" />
						{m.toolsShortcuts()}
						<kbd>?</kbd>
					</button>
					<a href="/legal/privacy">
						<IconScale class="size-5" aria-hidden="true" />
						{m.legalPrivacy()}
					</a>
					<a href="/brand">
						<IconPalette class="size-5" aria-hidden="true" />
						{m.brandTitle()}
					</a>
				</nav>
			</div>
		</div>
	</PageShell>
{/key}

<style>
	h2 {
		font-size: 1.125rem;
		font-weight: 800;
		letter-spacing: -0.01em;
		color: var(--strong);
	}
	.layout {
		display: grid;
		gap: 2.25rem;
		margin-top: 2rem;
	}
	.choices {
		display: grid;
		align-content: start;
		gap: 2.25rem;
		min-width: 0;
	}
	.choices h2 {
		margin-bottom: 0.75rem;
	}
	.lead {
		max-width: 42rem;
		margin: -0.35rem 0 0.9rem;
		font-size: 0.9375rem;
		color: var(--muted);
	}
	.muted {
		color: var(--muted);
	}

	.languages {
		display: grid;
		gap: 0.6rem;
		grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
		min-width: 0;
		margin: 0;
		padding: 0;
		border: 0;
	}
	.languages legend {
		padding: 0;
	}
	.languages label {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.8rem;
		min-height: 4.25rem;
		border: 1px solid var(--line);
		border-radius: var(--card-radius);
		background: var(--card);
		padding: 0.65rem 0.9rem;
		text-align: left;
		cursor: pointer;
		transition:
			border-color 180ms ease,
			box-shadow 180ms ease,
			transform 180ms ease;
	}
	.languages label:hover,
	.languages label.is-on {
		border-color: var(--accent);
	}
	.languages label.is-on {
		box-shadow: 0 0 0 1px var(--accent);
	}
	.languages label:has(:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 3px;
	}
	.languages label:active {
		transform: scale(0.985);
	}
	.languages :global(.tick) {
		margin-left: auto;
		color: var(--accent);
		opacity: 0;
		transition: opacity 180ms ease;
	}
	.languages label.is-on :global(.tick) {
		opacity: 1;
	}
	.code {
		display: grid;
		flex: none;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 0.7rem;
		background: var(--accent-soft);
		font-size: 0.8125rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--accent);
	}
	.languages strong {
		display: block;
		font-size: 0.95rem;
		font-weight: 800;
		color: var(--strong);
	}
	.languages small {
		display: block;
		font-size: 0.8125rem;
		line-height: 1.35;
		color: var(--muted);
	}

	.side {
		display: grid;
		align-content: start;
		gap: 1rem;
		min-width: 0;
	}
	.box {
		display: block;
		border: 1px solid var(--line);
		border-radius: var(--card-radius);
		background: var(--card);
		padding: 1.15rem 1.25rem 1.25rem;
		font-size: 0.9375rem;
		line-height: 1.5;
	}
	.box h2 {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: 0.5rem;
	}
	.role {
		display: inline-block;
		margin-left: 0.35rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0 0.6rem;
		font-size: 0.8125rem;
		font-weight: 700;
		color: var(--strong);
	}
	.role.is-new {
		margin: 0;
		border-color: transparent;
		background: var(--accent-soft);
		letter-spacing: normal;
		color: var(--accent);
	}
	.go {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		min-height: 2.75rem;
		font-weight: 700;
		color: var(--accent);
	}
	.go :global(svg:last-child) {
		transition: translate 180ms ease;
	}
	.go:hover :global(svg:last-child) {
		translate: 3px 0;
	}
	a.go:hover {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.leave {
		display: grid;
		justify-items: start;
		gap: 0.75rem;
		margin-top: 0.6rem;
		border-top: 1px solid var(--line);
		padding-top: 1rem;
		font-size: 0.875rem;
	}
	.news {
		padding-bottom: 0.85rem;
	}
	.news .go {
		margin-top: 0.35rem;
	}
	.news li {
		display: grid;
		padding-block: 0.35rem;
	}
	.news time {
		font-size: 0.8125rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.more {
		padding: 0.4rem;
	}
	.more > * {
		display: flex;
		width: 100%;
		align-items: center;
		gap: 0.75rem;
		min-height: 2.875rem;
		border-radius: 0.9rem;
		padding-inline: 0.85rem;
		font-weight: 600;
		color: var(--strong);
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}
	.more > *:hover {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.more kbd {
		margin-left: auto;
		border: 1px solid var(--line);
		border-radius: 0.45rem;
		padding: 0.05rem 0.5rem;
		font-size: 0.8125rem;
		color: var(--muted);
	}
	@media (hover: none) {
		.more kbd {
			display: none;
		}
	}

	@media (width >= 64rem) {
		.layout {
			grid-template-columns: minmax(0, 1fr) 20rem;
			gap: 2.5rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.languages label:active {
			transform: none;
		}
		.go :global(svg:last-child) {
			transition: none;
		}
	}
</style>
