<script lang="ts">
	import IconSettings from '~icons/lucide/settings-2';
	import IconScale from '~icons/lucide/scale';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { CONTACT } from '#lib/projects.js';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	const legal = [
		{ href: '/legal/imprint', label: s('legalImprint') },
		{ href: '/legal/privacy', label: s('legalPrivacy') },
		{ href: '/legal/terms', label: s('legalTerms') },
		{ href: '/legal/withdrawal', label: s('legalWithdrawal') }
	];
</script>

{#key localeState.value}
	<footer class="mt-12 border-t border-[var(--line)] pt-6 text-sm text-[var(--muted)]">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<span class="font-semibold">MilitärNews</span>
			<a href={CONTACT} class="transition-colors hover:text-[var(--accent)]">
				@MilitaernewsKontakt
			</a>
			<nav class="flex flex-wrap items-center gap-x-4 gap-y-2" aria-label={s('footerLegal')}>
				<a
					href="/settings"
					class="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--accent)]"
				>
					<IconSettings class="size-3.5" aria-hidden="true" />
					{s('navSettings')}
				</a>
				{#each legal as link (link.href)}
					<a
						href={link.href}
						class="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--accent)]"
					>
						<IconScale class="size-3.5" aria-hidden="true" />
						{link.label}
					</a>
				{/each}
			</nav>
		</div>
	</footer>
{/key}
