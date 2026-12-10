<script lang="ts">
	import IconSend from '~icons/lucide/send';
	import { reveal } from '#lib/reveal.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { CONTACT } from '#lib/site.js';

	const groups = $derived([
		{
			title: m.footerExplore(),
			links: [
				{ href: '/tools', label: m.navTools() },
				{ href: '/pricing', label: m.navPricing() },
				{ href: '/about', label: m.navAbout() },
				{ href: '/docs', label: m.navDocs() }
			]
		},
		{
			title: m.footerLegal(),
			links: [
				{ href: '/legal/imprint', label: m.legalImprint() },
				{ href: '/legal/privacy', label: m.legalPrivacy() },
				{ href: '/legal/terms', label: m.legalTerms() },
				{ href: '/legal/withdrawal', label: m.legalWithdrawal() }
			]
		}
	]);
</script>

{#key localeState.value}
	<footer
		use:reveal={{ y: 14 }}
		class="mt-10 border-t border-[var(--line)] pt-5 pb-5 text-sm text-[var(--muted)] sm:mt-16 sm:pt-8 sm:pb-8"
	>
		<!-- Phones: the brand row on top, then the two link groups side by side. -->
		<div class="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-[1.4fr_1fr_1fr] sm:gap-8">
			<div
				class="col-span-2 flex flex-wrap items-center justify-between gap-3 sm:col-span-1 sm:max-w-xs sm:flex-col sm:flex-nowrap sm:items-start sm:justify-start"
			>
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
				<p class="hidden leading-relaxed sm:block">{m.footerTagline()}</p>
				<a
					href={CONTACT}
					target="_blank"
					rel="noopener"
					class="contact inline-flex w-fit items-center gap-2 rounded-full border border-[var(--line)] px-3 py-1.5 font-semibold"
				>
					<IconSend class="size-3.5" aria-hidden="true" />
					{m.footerContact()}
				</a>
			</div>

			{#each groups as group (group.title)}
				<nav aria-label={group.title}>
					<h2 class="group-title">
						{group.title}
					</h2>
					<ul class="group-links">
						{#each group.links as link (link.href)}
							<li><a href={link.href}>{link.label}</a></li>
						{/each}
					</ul>
				</nav>
			{/each}
		</div>
	</footer>
{/key}

<style>
	/* Footers sit inside `.doc` pages too; keep their links plain instead of article links. */
	footer a {
		color: inherit;
		text-decoration: none;
		transition:
			color 150ms ease,
			border-color 150ms ease;
	}
	footer .group-title {
		margin: 0 0 0.5rem;
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--strong);
	}
	footer .group-links {
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	footer .group-links a {
		text-decoration: underline;
		text-decoration-color: transparent;
		text-underline-offset: 3px;
		transition:
			color 150ms ease,
			text-decoration-color 150ms ease;
	}
	footer .group-links a:hover {
		text-decoration-color: color-mix(in srgb, var(--accent) 45%, transparent);
	}
	@media (min-width: 40rem) {
		footer .group-title {
			margin-bottom: 0.75rem;
		}
		footer .group-links {
			gap: 0.5rem;
		}
	}
	footer .brand {
		color: var(--strong);
	}
	footer .contact {
		color: var(--ink);
	}
	footer .contact:hover {
		border-color: var(--accent);
	}
	footer a:hover,
	footer .contact:hover {
		color: var(--accent);
	}
</style>
