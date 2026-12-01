<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { CONTACT } from '#lib/site.js';

	const year = new Date().getFullYear();
</script>

{#key localeState.value}
	<footer class="mt-14 border-t border-[var(--line)] py-6 text-sm text-[var(--muted)]">
		<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
			<p>
				<strong class="font-extrabold text-[var(--strong)]">MilitärNews</strong>
				<span class="hidden sm:inline">· {m.footerTagline()}</span>
			</p>
			<nav aria-label={m.footerExplore()}>
				<ul class="links">
					<li><a href="/about">{m.navAbout()}</a></li>
					<li><a href="/docs">{m.navDocs()}</a></li>
					<li><a href="/changelog">{m.navChangelog()}</a></li>
					<li><a href={CONTACT} target="_blank" rel="noopener">{m.footerContact()}</a></li>
				</ul>
			</nav>
		</div>
		<nav
			aria-label={m.footerLegal()}
			class="mt-3 flex flex-col gap-2 text-xs sm:flex-row sm:items-center sm:justify-between"
		>
			<span>© {year} MilitärNews</span>
			<ul class="links">
				<li><a href="/legal/imprint">{m.legalImprint()}</a></li>
				<li><a href="/legal/privacy">{m.legalPrivacy()}</a></li>
				<li><a href="/legal/terms">{m.legalTerms()}</a></li>
				<li><a href="/legal/withdrawal">{m.legalWithdrawal()}</a></li>
				<li><a href="/settings">{m.navSettings()}</a></li>
			</ul>
		</nav>
	</footer>
{/key}

<style>
	.links {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1rem;
	}
	.links a {
		transition: color 150ms ease;
	}
	.links a:hover {
		color: var(--accent);
	}
</style>
