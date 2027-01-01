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
</script>

<footer class="site-footer">
	<div class="site-footer-inner">
		<div class="grid grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-[1.25fr_1.4fr_1fr] sm:gap-10">
			<div class="col-span-2 sm:col-span-1">
				<a href="/" class="brand flex items-center gap-2.5 font-extrabold">
					<img
						src="/img/channels/MilitaerNews.webp"
						alt=""
						width="28"
						height="28"
						loading="lazy"
						class="size-7 rounded-full ring-2 ring-[var(--accent)]/30"
					/>
					MilitärNews
				</a>
				<p class="mt-2 max-w-xs text-sm leading-relaxed">{text.tagline}</p>
				<a
					href={CONTACT}
					target="_blank"
					rel="noopener"
					class="contact mt-3 inline-flex w-fit items-center gap-2 rounded-full border border-[var(--line)] px-3 py-1.5 font-semibold"
				>
					<IconSend class="size-3.5" aria-hidden="true" />
					{text.contact}
				</a>
			</div>

			{#each groups as group (group.id)}
				<nav aria-label={group.title}>
					<p class="group-title">{group.title}</p>
					<ul class="group-links">
						{#each group.links as link (link.href)}
							<li><a href={link.href}>{link.label}</a></li>
						{/each}
					</ul>
				</nav>
			{/each}
		</div>

		<div class="footer-bottom">
			<div class="languages" role="group" aria-label={text.language}>
				<span class="language-title" aria-hidden="true">{text.language}</span>
				{#each locales as locale (locale)}
					{const active = $derived(localeState.value === locale)}
					<button
						type="button"
						class="language"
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

<style>
	footer a {
		color: inherit;
		text-decoration: none;
		transition:
			color 150ms ease,
			text-decoration-color 150ms ease;
	}
	footer .group-title {
		margin: 0 0 0.65rem;
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.11em;
		text-transform: uppercase;
		color: var(--strong);
	}
	footer .group-links {
		display: grid;
		gap: 0.45rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	footer .group-links a {
		display: inline-flex;
		min-height: 1.75rem;
		align-items: center;
	}
	@media (any-pointer: coarse) {
		footer .brand {
			min-height: 2.75rem;
		}
		footer .group-links {
			gap: 0.15rem;
		}
		footer .group-links a {
			min-height: 2.75rem;
		}
		footer .contact {
			min-height: 2.75rem;
		}
	}
	footer .group-links a:hover {
		color: var(--accent);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.footer-bottom {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1rem;
		margin-top: 1.5rem;
		border-top: 1px solid var(--line);
		padding-top: 1rem;
	}
	.languages {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem;
		min-width: 0;
	}
	.language-title {
		margin-right: 0.15rem;
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.11em;
		text-transform: uppercase;
		color: var(--strong);
	}
	.language {
		display: inline-flex;
		min-height: 2.75rem;
		flex: none;
		align-items: center;
		justify-content: center;
		border: 1px solid transparent;
		border-radius: 999px;
		padding-inline: 0.75rem;
		font-size: 0.8rem;
		font-weight: 700;
		line-height: 1.2;
		white-space: nowrap;
		color: var(--muted);
		transition:
			border-color 150ms ease,
			background-color 150ms ease,
			color 150ms ease;
	}
	.language:hover {
		border-color: var(--line);
		color: var(--strong);
	}
	.language[aria-pressed='true'] {
		border-color: color-mix(in srgb, var(--accent) 40%, var(--line));
		background: var(--accent-soft);
		color: var(--accent);
	}
	footer .brand {
		color: var(--strong);
	}
	footer .contact {
		color: var(--ink);
	}
	footer .contact:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	@media (prefers-reduced-motion: reduce) {
		footer .language {
			transition: none;
		}
	}
</style>
