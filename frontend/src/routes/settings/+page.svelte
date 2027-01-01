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

	const go =
		'inline-flex min-h-11 items-center gap-[0.4rem] font-bold text-accent hover:underline hover:underline-offset-[3px] [&>svg:last-child]:transition-transform [&>svg:last-child]:duration-200 hover:[&>svg:last-child]:translate-x-[3px] motion-reduce:[&>svg:last-child]:transition-none motion-reduce:hover:[&>svg:last-child]:translate-x-0';
	const moreItem =
		'flex min-h-[2.875rem] w-full items-center gap-3 rounded-[0.9rem] px-[0.85rem] font-semibold text-strong transition-colors duration-200 hover:bg-accent-soft hover:text-accent';
</script>

{#key localeState.value}
	<SeoHead title={m.settingsTitle()} description={m.settingsDescription()} path="/settings" />

	<PageShell>
		<PageHeader title={m.settingsTitle()} lead={m.settingsDescription()} />
		<AccountNav />

		<div class="mt-8 grid gap-9 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-10">
			<div class="grid min-w-0 content-start gap-9">
				<section aria-labelledby="appearance-title">
					<h2
						id="appearance-title"
						class="mb-3 text-[1.125rem] font-extrabold tracking-[-0.01em] text-strong"
					>
						{m.settingsAppearance()}
					</h2>
					<ThemeChoice />
				</section>

				<section aria-labelledby="language-title">
					<h2
						id="language-title"
						class="mb-3 text-[1.125rem] font-extrabold tracking-[-0.01em] text-strong"
					>
						{m.settingsLanguage()}
					</h2>
					<fieldset
						class="m-0 grid min-w-0 grid-cols-[repeat(auto-fit,minmax(15rem,1fr))] gap-[0.6rem] border-0 p-0"
					>
						<legend class="sr-only p-0">{m.settingsLanguage()}</legend>
						{#each locales as locale (locale)}
							{const chosen = $derived(localeState.value === locale)}
							<label
								class={[
									'group relative flex min-h-[4.25rem] cursor-pointer items-center gap-[0.8rem] rounded-card border border-line bg-card px-[0.9rem] py-[0.65rem] text-left transition-[border-color,box-shadow,scale] duration-200 hover:border-accent active:scale-[0.985] motion-reduce:active:scale-100 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-[3px] has-[:focus-visible]:outline-accent',
									chosen && 'border-accent shadow-[0_0_0_1px_var(--accent)]'
								]}
							>
								<input
									type="radio"
									name="language"
									value={locale}
									lang={locale}
									class="sr-only"
									checked={chosen}
									onchange={() => speak(locale)}
								/>
								<span
									class="grid size-9 flex-none place-items-center rounded-[0.7rem] bg-accent-soft text-[0.8125rem] font-extrabold tracking-[0.04em] uppercase text-accent"
									aria-hidden="true">{locale}</span
								>
								<span class="min-w-0">
									<strong class="block text-[0.95rem] font-extrabold text-strong"
										>{LANGUAGE_NAMES[locale]}</strong
									>
									<small class="block text-[0.8125rem] leading-[1.35] text-muted"
										>{m.settingsLanguageCovers({}, { locale })}</small
									>
								</span>
								<IconCheck
									class={[
										'ml-auto size-5 shrink-0 text-accent transition-opacity duration-200',
										chosen ? 'opacity-100' : 'opacity-0'
									]}
									aria-hidden="true"
								/>
							</label>
						{/each}
					</fieldset>
				</section>

				<section aria-labelledby="memory-title" {@attach revealing({ y: 14 })}>
					<h2
						id="memory-title"
						class="mb-3 text-[1.125rem] font-extrabold tracking-[-0.01em] text-strong"
					>
						{m.settingsMemoryTitle()}
					</h2>
					<p class="-mt-[0.35rem] mb-[0.9rem] max-w-[42rem] text-[0.9375rem] text-muted">
						{m.settingsMemoryText()}
					</p>
					<BrowserMemory guides={data.guides[lang]} papers={data.papers} />
				</section>
			</div>

			<div class="grid min-w-0 content-start gap-4">
				<section
					class="block rounded-card border border-line bg-card px-5 pt-[1.15rem] pb-5 text-[0.9375rem] leading-normal"
					aria-labelledby="account-title"
				>
					<h2
						id="account-title"
						class="mb-2 flex flex-wrap items-center gap-2 text-[1.125rem] font-extrabold tracking-[-0.01em] text-strong"
					>
						{m.settingsAccount()}
					</h2>
					{#if viewer.signedIn}
						<p>
							{m.settingsSignedInAs({ name: viewer.user?.name ?? '' })}
							<span
								class="ml-[0.35rem] inline-block rounded-full border border-line px-[0.6rem] text-[0.8125rem] font-bold text-strong"
								>{role}</span
							>
						</p>
						{#if passUntil}<p class="text-muted">{m.settingsPassUntil({ date: passUntil })}</p>{/if}
						<a class={go} href="/profile">
							{m.profileTitle()}
							<IconArrowRight class="size-4" aria-hidden="true" />
						</a>
						<div
							class="mt-[0.6rem] grid justify-items-start gap-3 border-t border-line pt-4 text-sm"
						>
							<p class="text-muted">{m.settingsDeleteText()}</p>
							<DeleteAccount
								pass={passUntil &&
									m.settingsDeletePassWarning({
										plan: viewer.role.toUpperCase(),
										date: passUntil
									})}
							/>
						</div>
					{:else}
						<p class="text-muted">{m.settingsSignedOut()}</p>
						{#if viewer.loaded}
							<a class={go} href="/login?next=%2Fsettings">
								<IconUser class="size-4" aria-hidden="true" />
								{m.navLogin()}
							</a>
						{/if}
					{/if}
				</section>

				<section
					class="block rounded-card border border-line bg-card px-5 pt-[1.15rem] pb-[0.85rem] text-[0.9375rem] leading-normal"
				>
					<h2
						class="mb-2 flex flex-wrap items-center gap-2 text-[1.125rem] font-extrabold tracking-[-0.01em] text-strong"
					>
						{m.settingsChangelog()}
						{#if whatsNew.fresh}<span
								class="m-0 inline-block rounded-full border border-transparent bg-accent-soft px-[0.6rem] text-[0.8125rem] font-bold text-accent"
								>{m.homeUpdateSince()}</span
							>{/if}
					</h2>
					<ul>
						{#each data.recent as release (release.date)}
							<li class="grid py-[0.35rem]">
								<time
									class="text-[0.8125rem] font-bold tabular-nums text-muted"
									datetime={release.date}>{formatDate(release.date)}</time
								>
								<span lang="en">{release.text}</span>
							</li>
						{/each}
					</ul>
					<a class={['mt-[0.35rem]', go]} href="/changelog">
						{m.homeUpdateCta()}
						<IconArrowRight class="size-4" aria-hidden="true" />
					</a>
				</section>

				<nav
					class="block rounded-card border border-line bg-card p-[0.4rem] text-[0.9375rem] leading-normal"
					aria-label={m.settingsRelated()}
				>
					<button type="button" class={moreItem} onclick={() => (shortcuts.open = true)}>
						<IconKeyboard class="size-5" aria-hidden="true" />
						{m.toolsShortcuts()}
						<kbd
							class="kbd kbd-sm ml-auto h-auto min-h-0 rounded-[0.45rem] border border-line bg-transparent px-2 py-[0.05rem] font-sans text-[0.8125rem] font-normal text-muted [@media(hover:none)]:hidden"
							>?</kbd
						>
					</button>
					<a class={moreItem} href="/legal/privacy">
						<IconScale class="size-5" aria-hidden="true" />
						{m.legalPrivacy()}
					</a>
					<a class={moreItem} href="/brand">
						<IconPalette class="size-5" aria-hidden="true" />
						{m.brandTitle()}
					</a>
				</nav>
			</div>
		</div>
	</PageShell>
{/key}
