<script lang="ts">
	import IconSend from '~icons/lucide/send';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { PROJECTS } from '#lib/projects.js';
	import { CONTACT } from '#lib/site.js';

	const year = new Date().getFullYear();

	const tools = $derived(
		PROJECTS.filter((project) => project.kind === 'tool' && project.href.startsWith('/')).map(
			(project) => ({ href: project.href, label: project.text[localeState.value].name })
		)
	);

	const groups = $derived([
		{ title: m.footerApps(), links: tools },
		{
			title: m.footerExplore(),
			links: [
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
	<footer class="mt-16 border-t border-[var(--line)] pt-8 pb-6 text-sm text-[var(--muted)]">
		<div class="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
			<div class="flex max-w-xs flex-col gap-3">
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
				<p class="leading-relaxed">{m.footerTagline()}</p>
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

		<p class="mt-8 border-t border-[var(--line)] pt-4 text-xs">© {year} MilitärNews</p>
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
		margin: 0 0 0.75rem;
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--strong);
	}
	footer .group-links {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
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
