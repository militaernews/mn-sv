<script lang="ts">
	import LoadingImage from '#lib/LoadingImage.svelte';
	import IconSettings from '~icons/lucide/settings-2';
	import IconScale from '~icons/lucide/scale';
	import IconBook from '~icons/lucide/book-open';
	import IconSend from '~icons/lucide/send';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { CONTACT } from '#lib/projects.js';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	const apps = [
		{ href: '/newsmix', label: 'Newsmix' },
		{ href: '/viz', label: 'Viz' },
		{ href: '/geo', label: 'Geo' },
		{ href: '/chart', label: 'Chart' },
		{ href: '/socmed', label: s('navSocmed') },
		{ href: '/fwd', label: s('navFwd') }
	];
	const site = $derived([
		{ href: '/', label: s('navHome') },
		{ href: '/about', label: s('navAbout') },
		{ href: '/changelog', label: s('navChangelog') },
		{ href: '/docs', label: s('navDocs') }
	]);
	const legal = [
		{ href: '/settings', label: s('navSettings'), icon: IconSettings },
		{ href: '/legal/imprint', label: s('legalImprint'), icon: IconScale },
		{ href: '/legal/privacy', label: s('legalPrivacy'), icon: IconScale },
		{ href: '/legal/terms', label: s('legalTerms'), icon: IconScale },
		{ href: '/legal/withdrawal', label: s('legalWithdrawal'), icon: IconScale }
	];

	const linkClass = 'inline-flex items-center gap-1.5 transition-colors hover:text-[var(--accent)]';
	const year = new Date().getFullYear();
</script>

{#key localeState.value}
	<footer class="mt-12 border-t border-[var(--line)] pt-8 text-sm text-[var(--muted)]">
		<div class="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
			<div class="max-w-xs">
				<div class="flex items-center gap-2">
					<LoadingImage
						src="/img/channels/MilitaerNews.webp"
						alt=""
						width="32"
						height="32"
						class="size-8 rounded-full ring-2 ring-[var(--accent)]/30"
					/>
					<span class="text-base font-extrabold text-[var(--strong)]">MilitärNews</span>
				</div>
				<p class="mt-3 text-xs leading-relaxed">{s('footerTagline')}</p>
				<a href={CONTACT} class="mt-3 {linkClass}">
					<IconSend class="size-3.5" aria-hidden="true" />
					{s('footerContact')} · @MilitaernewsKontakt
				</a>
			</div>

			<nav aria-label={s('footerApps')}>
				<h2 class="text-xs font-bold tracking-wider text-[var(--strong)] uppercase">
					{s('footerApps')}
				</h2>
				<ul class="mt-3 space-y-2">
					{#each apps as link (link.href)}
						<li><a href={link.href} class={linkClass}>{link.label}</a></li>
					{/each}
				</ul>
			</nav>

			<nav aria-label={s('footerExplore')}>
				<h2 class="text-xs font-bold tracking-wider text-[var(--strong)] uppercase">
					{s('footerExplore')}
				</h2>
				<ul class="mt-3 space-y-2">
					{#each site as link (link.href)}
						<li>
							<a href={link.href} class={linkClass}>
								{#if link.href === '/docs'}
									<IconBook class="size-3.5" aria-hidden="true" />
								{/if}
								{link.label}
							</a>
						</li>
					{/each}
				</ul>
			</nav>

			<nav aria-label={s('footerLegal')}>
				<h2 class="text-xs font-bold tracking-wider text-[var(--strong)] uppercase">
					{s('footerLegal')}
				</h2>
				<ul class="mt-3 space-y-2">
					{#each legal as link (link.href)}
						{@const Icon = link.icon}
						<li>
							<a href={link.href} class={linkClass}>
								<Icon class="size-3.5" aria-hidden="true" />
								{link.label}
							</a>
						</li>
					{/each}
				</ul>
			</nav>
		</div>

		<div
			class="mt-8 flex flex-col gap-2 border-t border-[var(--line)] pt-4 text-xs sm:flex-row sm:items-center sm:justify-between"
		>
			<span>© {year} MilitärNews</span>
			<a href={CONTACT} class={linkClass}>{s('footerContact')}</a>
		</div>
	</footer>
{/key}
