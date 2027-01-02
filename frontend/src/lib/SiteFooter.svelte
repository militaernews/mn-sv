<script lang="ts">
	import IconSend from '~icons/lucide/send';
	import { localeState } from './locale.svelte.js';
	import { m } from './paraglide/messages.js';
	import { CONTACT } from './site.js';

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
			contact: m.footerContact()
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
	</div>
</footer>
