<script lang="ts">
	import IconSend from '~icons/lucide/send';
	import { changeLocale, localeState } from './locale.svelte.js';
	import { m } from './paraglide/messages.js';
	import { locales, type Locale } from './paraglide/runtime.js';
	import { CONTACT } from './site.js';

	/** Every language in its own words, so nobody has to read the current one. */
	const LANGUAGE_NAMES: Record<Locale, string> = {
		de: 'Deutsch',
		en: 'English',
		uk: 'Українська'
	};

	const groups = $derived.by(() => {
		void localeState.value;
		return [
			{
				id: 'explore',
				title: m.footerExplore(),
				links: [
					{ href: '/tools', label: m.navTools() },
					{ href: '/newsmix', label: m.navNewsmix() },
					{ href: '/intel', label: m.intelTitle() },
					{ href: '/research', label: m.navResearch() },
					{ href: '/docs', label: m.navDocs() },
					{ href: '/changelog', label: m.navChangelog() },
					{ href: '/about', label: m.navAbout() },
					{ href: '/pricing', label: m.navPricing() }
				]
			},
			{
				id: 'legal',
				title: m.footerLegal(),
				links: [
					{ href: '/legal', label: m.aboutLegal() },
					{ href: '/legal/imprint', label: m.legalImprint() },
					{ href: '/legal/privacy', label: m.legalPrivacy() },
					{ href: '/legal/terms', label: m.legalTerms() },
					{ href: '/legal/withdrawal', label: m.legalWithdrawal() },
					{ href: '/settings', label: m.navSettings() }
				]
			}
		];
	});

	const text = $derived.by(() => {
		void localeState.value;
		return {
			tagline: m.footerTagline(),
			contact: m.footerContact(),
			language: m.settingsLanguage()
		};
	});

	const groupTitle =
		'm-0 mb-[0.65rem] text-[0.68rem] font-extrabold tracking-[0.11em] text-strong uppercase';
	const linkTone =
		'inline-flex min-h-7 items-center text-inherit no-underline transition-[color,text-decoration-color] duration-150 hover:text-accent hover:underline hover:underline-offset-[3px] motion-reduce:transition-none [@media(any-pointer:coarse)]:min-h-11';
</script>

<footer
	class="site-footer mt-[clamp(2.5rem,5vw,4rem)] border-t border-line bg-[color-mix(in_srgb,var(--bg-2)_45%,transparent)] text-sm text-muted"
>
	<div
		class="mx-auto w-full max-w-page px-[var(--page-gutter)] pt-7 pb-[calc(max(1.75rem,env(safe-area-inset-bottom))_+_var(--dock-height,0px))]"
	>
		<div class="grid grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-[1.25fr_1.4fr_1fr] sm:gap-10">
			<div class="col-span-2 sm:col-span-1">
				<a
					href="/"
					class="flex items-center gap-2.5 font-extrabold text-strong no-underline transition-[color,text-decoration-color] duration-150 motion-reduce:transition-none [@media(any-pointer:coarse)]:min-h-11"
				>
					<img
						src="/img/channels/MilitaerNews.webp"
						alt=""
						width="28"
						height="28"
						loading="lazy"
						class="size-7 rounded-full ring-2 ring-accent/30"
					/>
					MilitärNews
				</a>
				<p class="mt-2 max-w-xs text-sm leading-relaxed">{text.tagline}</p>
				<a
					href={CONTACT}
					target="_blank"
					rel="noopener"
					class="contact mt-3 inline-flex w-fit items-center gap-2 rounded-full border border-line px-3 py-1.5 font-semibold text-ink no-underline transition-[color,border-color,text-decoration-color] duration-150 hover:border-accent hover:text-accent motion-reduce:transition-none [@media(any-pointer:coarse)]:min-h-11"
				>
					<IconSend class="size-3.5" aria-hidden="true" />
					{text.contact}
				</a>
			</div>

			{#each groups as group (group.id)}
				<nav aria-label={group.title}>
					<p class={groupTitle}>{group.title}</p>
					<ul
						class="m-0 grid list-none gap-[0.45rem] p-0 [@media(any-pointer:coarse)]:gap-[0.15rem]"
					>
						{#each group.links as link (link.href)}
							<li><a href={link.href} class={linkTone}>{link.label}</a></li>
						{/each}
					</ul>
				</nav>
			{/each}
		</div>

		<div
			class="mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line pt-4"
		>
			<div
				class="flex min-w-0 flex-wrap items-center gap-[0.35rem]"
				role="group"
				aria-label={text.language}
			>
				<span
					class="mr-[0.15rem] text-[0.68rem] font-extrabold tracking-[0.11em] text-strong uppercase"
					aria-hidden="true">{text.language}</span
				>
				{#each locales as locale (locale)}
					{const active = $derived(localeState.value === locale)}
					<button
						type="button"
						class={[
							'btn h-auto min-h-11 flex-none rounded-full border px-[0.75rem] text-[0.8rem] font-bold leading-[1.2] whitespace-nowrap shadow-none transition-colors motion-reduce:transition-none',
							active
								? 'border-[color-mix(in_srgb,var(--accent)_40%,var(--line))] bg-accent-soft text-accent hover:border-[color-mix(in_srgb,var(--accent)_40%,var(--line))] hover:bg-accent-soft hover:text-accent'
								: 'border-transparent bg-transparent text-muted hover:border-line hover:bg-transparent hover:text-strong'
						]}
						lang={locale}
						aria-pressed={active}
						onclick={() => {
							if (!active) changeLocale(locale);
						}}
					>
						{LANGUAGE_NAMES[locale]}
					</button>
				{/each}
			</div>
		</div>
	</div>
</footer>
