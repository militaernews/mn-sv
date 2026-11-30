<script lang="ts">
	import { onMount } from 'svelte';
	import IconSettings from '~icons/lucide/settings-2';
	import IconScale from '~icons/lucide/scale';
	import IconBook from '~icons/lucide/book-open';
	import IconSend from '~icons/lucide/send';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { CONTACT } from '#lib/projects.js';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	let signedIn = $state(false);

	onMount(() => {
		fetch('/api/me')
			.then((response) => response.json())
			.then((data: { user: unknown }) => (signedIn = Boolean(data.user)))
			.catch(() => (signedIn = false));
	});

	const legal = [
		{ href: '/legal/imprint', label: s('legalImprint') },
		{ href: '/legal/privacy', label: s('legalPrivacy') },
		{ href: '/legal/terms', label: s('legalTerms') },
		{ href: '/legal/withdrawal', label: s('legalWithdrawal') }
	];
	const explore = $derived([
		{ href: '/', label: s('navHome') },
		{ href: '/#tools', label: s('navTools') },
		{ href: '/about', label: s('footerAbout') },
		{ href: '/newsmix/channel/@militaernews', label: s('aboutSource') }
	]);

	const linkClass = 'inline-flex items-center gap-1.5 transition-colors hover:text-[var(--accent)]';
</script>

{#key localeState.value}
	<footer class="mt-12 border-t border-[var(--line)] pt-8 text-sm text-[var(--muted)]">
		<div class="flex flex-col gap-8 sm:flex-row sm:justify-between">
			<div class="max-w-xs">
				<div class="flex items-center gap-2">
					<img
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

			<nav aria-label={s('footerExplore')}>
				<h2 class="text-xs font-bold tracking-wider text-[var(--strong)] uppercase">
					{s('footerExplore')}
				</h2>
				<ul class="mt-3 space-y-2">
					{#each explore as link (link.href)}
						<li><a href={link.href} class={linkClass}>{link.label}</a></li>
					{/each}
					{#if signedIn}
						<li>
							<a href="/docs" class={linkClass}>
								<IconBook class="size-3.5" aria-hidden="true" />
								{s('footerDocs')}
							</a>
						</li>
					{/if}
				</ul>
			</nav>

			<nav aria-label={s('footerLegal')}>
				<h2 class="text-xs font-bold tracking-wider text-[var(--strong)] uppercase">
					{s('footerLegal')}
				</h2>
				<ul class="mt-3 space-y-2">
					<li>
						<a href="/settings" class={linkClass}>
							<IconSettings class="size-3.5" aria-hidden="true" />
							{s('navSettings')}
						</a>
					</li>
					{#each legal as link (link.href)}
						<li>
							<a href={link.href} class={linkClass}>
								<IconScale class="size-3.5" aria-hidden="true" />
								{link.label}
							</a>
						</li>
					{/each}
				</ul>
			</nav>
		</div>
	</footer>
{/key}
