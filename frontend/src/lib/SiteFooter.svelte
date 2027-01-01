<script lang="ts">
	import IconSend from '~icons/lucide/send';
	import { m } from './paraglide/messages.js';
	import { localeState } from './locale.svelte.js';
	import { CONTACT } from './site.js';

	const groups = $derived([
		{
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
	]);
</script>

{#key localeState.value}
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
					<p class="mt-2 max-w-xs text-sm leading-relaxed">{m.footerTagline()}</p>
					<a
						href={CONTACT}
						target="_blank"
						rel="noopener"
						class="contact mt-3 inline-flex w-fit items-center gap-2 rounded-full border border-[var(--line)] px-3 py-1.5 font-semibold"
					>
						<IconSend class="size-3.5" aria-hidden="true" />
						{m.footerContact()}
					</a>
				</div>

				{#each groups as group (group.title)}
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
		</div>
	</footer>
{/key}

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
</style>
